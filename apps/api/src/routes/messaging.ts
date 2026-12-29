import type { Server as HttpServer } from "node:http";
import mongoose from "mongoose";
import { Server, type Socket } from "socket.io";
import { z } from "zod";
import { env } from "../config/env.js";
import { verifyAccessToken } from "../auth/crypto.js";
import type { AuthStore, UserRole } from "../auth/store.js";
import { requireAuth, type AuthenticatedRequest } from "../auth/middleware.js";
import {
  Appointment,
  Conversation,
  Message,
  UserBlock,
} from "../database/models/index.js";
import { createNotification } from "../services/notifications.js";
import { requirePatientIntake } from "../middleware/patient-setup.js";
import { patientSetupProgress } from "../middleware/patient-setup.js";
import { Router } from "express";

const messageSchema = z.object({
  conversationId: z.string().refine(mongoose.isValidObjectId),
  content: z.string().trim().min(1).max(4000),
  attachments: z.array(z.unknown()).max(0).optional(),
});
const idSchema = z.string().refine(mongoose.isValidObjectId);
const searchSchema = z.object({ query: z.string().trim().min(2).max(120) });
const roomFor = (id: string) => `conversation:${id}`;
const objectId = (id: string) => new mongoose.Types.ObjectId(id);
async function isBlockedBetween(first: string, second: string) {
  return Boolean(
    await UserBlock.exists({
      $or: [
        { blockerId: objectId(first), blockedUserId: objectId(second) },
        { blockerId: objectId(second), blockedUserId: objectId(first) },
      ],
    }),
  );
}
const allowedOrigins = new Set([
  env.WEB_ORIGIN,
  "http://localhost:5173",
  "http://localhost:5174",
]);

export type ConversationRecord = {
  id: string;
  patientId: string;
  psychologistId: string;
  lastMessage?: string;
  lastMessageAt?: Date;
  updatedAt?: Date;
};
export type MessageRecord = {
  id: string;
  conversationId: string;
  senderId: string;
  receiverId: string;
  content: string;
  messageType: "text";
  attachments: [];
  readAt?: Date;
  createdAt: Date;
};
export interface MessagingRepository {
  findConversation(id: string): Promise<ConversationRecord | undefined>;
  listConversations(userId: string): Promise<ConversationRecord[]>;
  listMessages(
    conversationId: string,
    before?: Date,
    limit?: number,
  ): Promise<MessageRecord[]>;
  searchConversations(userId: string, query: string): Promise<MessageRecord[]>;
  saveMessage(
    input: Omit<MessageRecord, "id" | "createdAt">,
  ): Promise<MessageRecord>;
  markRead(
    conversationId: string,
    receiverId: string,
    at: Date,
  ): Promise<Array<Pick<MessageRecord, "id">>>;
  createNotification(userId: string, role: UserRole): Promise<void>;
}

function idString(value: unknown): string {
  return String(
    value && typeof value === "object" && "_id" in value
      ? (value as { _id: unknown })._id
      : value,
  );
}

function conversationRecord(row: Record<string, unknown>): ConversationRecord {
  return {
    id: idString(row._id),
    patientId: idString(row.patientId),
    psychologistId: idString(row.psychologistId),
    ...(typeof row.lastMessage === "string"
      ? { lastMessage: row.lastMessage }
      : {}),
    ...(row.lastMessageAt instanceof Date
      ? { lastMessageAt: row.lastMessageAt }
      : {}),
    ...(row.updatedAt instanceof Date ? { updatedAt: row.updatedAt } : {}),
  };
}

function messageRecord(row: Record<string, unknown>): MessageRecord {
  return {
    id: idString(row._id),
    conversationId: idString(row.conversationId),
    senderId: idString(row.senderId),
    receiverId: idString(row.receiverId),
    content: String(row.content ?? ""),
    messageType: "text",
    attachments: [],
    ...(row.readAt instanceof Date ? { readAt: row.readAt } : {}),
    createdAt: row.createdAt instanceof Date ? row.createdAt : new Date(),
  };
}

export class MongoMessagingRepository implements MessagingRepository {
  async findConversation(id: string): Promise<ConversationRecord | undefined> {
    const row = await Conversation.findById(objectId(id)).lean();
    return row ? conversationRecord(row as Record<string, unknown>) : undefined;
  }

  async listConversations(userId: string): Promise<ConversationRecord[]> {
    const rows = await Conversation.find({
      $or: [
        { patientId: objectId(userId) },
        { psychologistId: objectId(userId) },
      ],
    })
      .select("+lastMessage")
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .lean();
    return rows.map((row) =>
      conversationRecord(row as Record<string, unknown>),
    );
  }

  async listMessages(
    conversationId: string,
    before?: Date,
    limit = 30,
  ): Promise<MessageRecord[]> {
    const rows = await Message.find({
      conversationId: objectId(conversationId),
      deletedAt: { $exists: false },
      ...(before ? { createdAt: { $lt: before } } : {}),
    })
      .select("+content")
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .lean();
    return rows.map((row) => messageRecord(row as Record<string, unknown>));
  }

  async searchConversations(
    userId: string,
    query: string,
  ): Promise<MessageRecord[]> {
    const conversations = await this.listConversations(userId);
    if (!conversations.length) return [];
    const rows = await Message.find({
      conversationId: { $in: conversations.map((item) => objectId(item.id)) },
      $text: { $search: query },
      deletedAt: { $exists: false },
    })
      .select("+content")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return rows.map((row) => messageRecord(row as Record<string, unknown>));
  }

  async saveMessage(
    input: Omit<MessageRecord, "id" | "createdAt">,
  ): Promise<MessageRecord> {
    const created = await Message.create({
      conversationId: objectId(input.conversationId),
      senderId: objectId(input.senderId),
      receiverId: objectId(input.receiverId),
      content: input.content,
      messageType: "text",
      attachments: [],
    });
    const timestamp = created.createdAt as Date;
    await Conversation.updateOne(
      { _id: objectId(input.conversationId) },
      {
        $set: {
          lastMessage: input.content.slice(0, 160),
          lastMessageAt: timestamp,
        },
      },
    );
    return messageRecord(
      created.toObject() as unknown as Record<string, unknown>,
    );
  }

  async markRead(
    conversationId: string,
    receiverId: string,
    at: Date,
  ): Promise<Array<Pick<MessageRecord, "id">>> {
    const rows = await Message.find({
      conversationId: objectId(conversationId),
      receiverId: objectId(receiverId),
      readAt: { $exists: false },
      deletedAt: { $exists: false },
    })
      .select("_id")
      .lean();
    if (!rows.length) return [];
    await Message.updateMany(
      { _id: { $in: rows.map((row) => row._id) } },
      { $set: { readAt: at } },
    );
    return rows.map((row) => ({ id: idString(row._id) }));
  }

  async createNotification(userId: string, role: UserRole): Promise<void> {
    await createNotification(userId, "new_message", role);
  }
}

function isParticipant(
  conversation: ConversationRecord,
  userId: string,
): boolean {
  return (
    conversation.patientId === userId || conversation.psychologistId === userId
  );
}

function counterpart(conversation: ConversationRecord, userId: string): string {
  return conversation.patientId === userId
    ? conversation.psychologistId
    : conversation.patientId;
}

function removeControlCharacters(value: string): string {
  return Array.from(value)
    .filter((character) => {
      const code = character.codePointAt(0) ?? 0;
      return !(
        code <= 8 ||
        code === 11 ||
        code === 12 ||
        (code >= 14 && code <= 31) ||
        code === 127
      );
    })
    .join("");
}

function cookieFromHeader(header?: string): string | undefined {
  return header
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("access_token="))
    ?.slice("access_token=".length);
}

type Ack<T extends Record<string, unknown> = Record<string, unknown>> = (
  result: { ok: boolean; error?: string } & T,
) => void;
type MessagingSocket = Socket & {
  data: {
    userId?: string;
    role?: UserRole;
    jti?: string;
    expiresAt?: number;
    joined?: Set<string>;
  };
};

export function createMessagingGateway(
  httpServer: HttpServer,
  authStore: AuthStore,
  repository: MessagingRepository = new MongoMessagingRepository(),
  now: () => number = () => Date.now(),
) {
  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) =>
        callback(null, !origin || allowedOrigins.has(origin)),
      credentials: true,
    },
    maxHttpBufferSize: 64 * 1024,
    allowRequest: (request, callback) => {
      const origin = request.headers.origin;
      callback(null, !origin || allowedOrigins.has(origin));
    },
  });
  const connectedByUser = new Map<string, Set<string>>();
  const messageWindows = new Map<string, number[]>();
  const typingWindows = new Map<string, number[]>();

  io.use((socket, next) => {
    const token = cookieFromHeader(socket.handshake.headers.cookie);
    const payload =
      token && verifyAccessToken(token, env.AUTH_ACCESS_SECRET, now());
    const user = payload && authStore.findUserById(payload.sub);
    if (
      !payload ||
      !user ||
      user.role !== payload.role ||
      authStore.isAccessRevoked(payload.jti)
    ) {
      next(new Error("Authentication required."));
      return;
    }
    (socket as MessagingSocket).data.userId = user.id;
    (socket as MessagingSocket).data.role = user.role;
    (socket as MessagingSocket).data.jti = payload.jti;
    (socket as MessagingSocket).data.expiresAt = payload.exp;
    next();
  });

  io.on("connection", (rawSocket) => {
    const socket = rawSocket as MessagingSocket;
    const userId = socket.data.userId!;
    const role = socket.data.role!;
    const jti = socket.data.jti!;
    const expiresAt = socket.data.expiresAt!;
    void socket.join(`user:${userId}`);
    socket.data.joined = new Set();
    socket.use((_packet, next) => {
      const currentUser = authStore.findUserById(userId);
      if (
        expiresAt <= now() ||
        authStore.isAccessRevoked(jti) ||
        !currentUser ||
        currentUser.role !== role
      ) {
        socket.disconnect(true);
        next(new Error("Authentication required."));
        return;
      }
      next();
    });
    const sockets = connectedByUser.get(userId) ?? new Set<string>();
    sockets.add(socket.id);
    connectedByUser.set(userId, sockets);

    socket.on(
      "conversation_join",
      async (
        payload: { conversationId?: unknown },
        ack?: Ack<{ messages?: MessageRecord[]; nextBefore?: string | null }>,
      ) => {
        try {
          const parsed = idSchema.safeParse(payload?.conversationId);
          const conversation = parsed.success
            ? await repository.findConversation(parsed.data)
            : undefined;
          if (!conversation || !isParticipant(conversation, userId)) {
            ack?.({ ok: false, error: "Conversation not found." });
            return;
          }
          if (
            await isBlockedBetween(
              conversation.patientId,
              conversation.psychologistId,
            )
          ) {
            ack?.({
              ok: false,
              error: "Messaging is unavailable for this conversation.",
            });
            return;
          }
          if (role === "patient") {
            const setup = await patientSetupProgress(userId);
            if (!setup.onboardingComplete || !setup.intakeComplete) {
              ack?.({
                ok: false,
                error:
                  "Complete patient onboarding and intake to use messaging.",
              });
              return;
            }
          }
          const roleExpected: UserRole =
            conversation.patientId === userId ? "patient" : "psychologist";
          if (role !== roleExpected) {
            ack?.({ ok: false, error: "Conversation not found." });
            return;
          }
          const room = roomFor(conversation.id);
          await socket.join(room);
          socket.data.joined!.add(conversation.id);
          const counterpartId = counterpart(conversation, userId);
          socket.emit("presence_update", {
            userId: counterpartId,
            online: (connectedByUser.get(counterpartId)?.size ?? 0) > 0,
          });
          socket.to(room).emit("presence_update", {
            userId,
            online: true,
          });
          const messages = await repository.listMessages(
            conversation.id,
            undefined,
            30,
          );
          messages.reverse();
          ack?.({
            ok: true,
            messages,
            nextBefore:
              messages.length === 30
                ? messages[0]?.createdAt.toISOString()
                : null,
          });
        } catch {
          ack?.({ ok: false, error: "Unable to join conversation." });
        }
      },
    );

    socket.on(
      "conversation_leave",
      (payload: { conversationId?: unknown }, ack?: Ack) => {
        const parsed = idSchema.safeParse(payload?.conversationId);
        if (parsed.success && socket.data.joined!.delete(parsed.data))
          void socket.leave(roomFor(parsed.data));
        ack?.({ ok: true });
      },
    );

    socket.on(
      "send_message",
      async (payload: unknown, ack?: Ack<{ message?: MessageRecord }>) => {
        try {
          const parsed = messageSchema.safeParse(payload);
          if (
            !parsed.success ||
            (payload as { attachments?: unknown[] })?.attachments?.length
          ) {
            ack?.({
              ok: false,
              error: "Message is invalid or attachments are not enabled.",
            });
            return;
          }
          const timestamps = (messageWindows.get(userId) ?? []).filter(
            (timestamp) => timestamp > now() - 60_000,
          );
          if (timestamps.length >= 20) {
            ack?.({
              ok: false,
              error: "Please wait before sending another message.",
            });
            return;
          }
          const conversation = await repository.findConversation(
            parsed.data.conversationId,
          );
          if (
            !conversation ||
            !isParticipant(conversation, userId) ||
            !socket.data.joined!.has(conversation.id)
          ) {
            ack?.({ ok: false, error: "Conversation not found." });
            return;
          }
          if (
            await isBlockedBetween(
              conversation.patientId,
              conversation.psychologistId,
            )
          ) {
            ack?.({
              ok: false,
              error: "Messaging is unavailable for this conversation.",
            });
            return;
          }
          const content = removeControlCharacters(parsed.data.content).trim();
          if (!content) {
            ack?.({ ok: false, error: "Message must include readable text." });
            return;
          }
          timestamps.push(now());
          messageWindows.set(userId, timestamps);
          const recipientId = counterpart(conversation, userId);
          const stored = await repository.saveMessage({
            conversationId: conversation.id,
            senderId: userId,
            receiverId: recipientId,
            content,
            messageType: "text",
            attachments: [],
          });
          await repository
            .createNotification(
              recipientId,
              conversation.patientId === recipientId
                ? "patient"
                : "psychologist",
            )
            .catch(() => undefined);
          io.to(roomFor(conversation.id)).emit("message_received", stored);
          ack?.({ ok: true, message: stored });
        } catch {
          ack?.({ ok: false, error: "Unable to send message." });
        }
      },
    );

    for (const event of ["typing_start", "typing_stop"] as const) {
      socket.on(event, async (payload: { conversationId?: unknown }) => {
        const parsed = idSchema.safeParse(payload?.conversationId);
        if (!parsed.success || !socket.data.joined!.has(parsed.data)) return;
        if (event === "typing_start") {
          const recent = (typingWindows.get(socket.id) ?? []).filter(
            (timestamp) => timestamp > now() - 5_000,
          );
          if (recent.length >= 8) return;
          recent.push(now());
          typingWindows.set(socket.id, recent);
        }
        const conversation = await repository.findConversation(parsed.data);
        if (!conversation || !isParticipant(conversation, userId)) return;
        if (
          await isBlockedBetween(
            conversation.patientId,
            conversation.psychologistId,
          )
        )
          return;
        socket
          .to(roomFor(conversation.id))
          .emit(event, { conversationId: conversation.id, userId });
      });
    }

    socket.on(
      "message_read",
      async (payload: { conversationId?: unknown }, ack?: Ack) => {
        try {
          const parsed = idSchema.safeParse(payload?.conversationId);
          const conversation = parsed.success
            ? await repository.findConversation(parsed.data)
            : undefined;
          if (
            !conversation ||
            !isParticipant(conversation, userId) ||
            !socket.data.joined!.has(conversation.id)
          ) {
            ack?.({ ok: false, error: "Conversation not found." });
            return;
          }
          const records = await repository.markRead(
            conversation.id,
            userId,
            new Date(now()),
          );
          if (records.length)
            io.to(roomFor(conversation.id)).emit("message_read", {
              conversationId: conversation.id,
              readerId: userId,
              messageIds: records.map((record) => record.id),
              readAt: new Date(now()),
            });
          ack?.({ ok: true });
        } catch {
          ack?.({ ok: false, error: "Unable to update read status." });
        }
      },
    );

    socket.on("disconnect", () => {
      const userSockets = connectedByUser.get(userId);
      userSockets?.delete(socket.id);
      if (userSockets?.size === 0) connectedByUser.delete(userId);
      for (const conversationId of socket.data.joined ?? []) {
        void repository
          .findConversation(conversationId)
          .then((conversation) => {
            if (conversation)
              socket.to(roomFor(conversationId)).emit("presence_update", {
                userId,
                online: (connectedByUser.get(userId)?.size ?? 0) > 0,
              });
          });
      }
    });
  });

  return { io };
}

export function createMessagingRouter(
  authStore: AuthStore,
  repository: MessagingRepository = new MongoMessagingRepository(),
  now: () => number = () => Date.now(),
): Router {
  const router = Router();
  router.use(requireAuth(authStore, now));
  router.use((request: AuthenticatedRequest, response, next) => {
    if (
      !request.auth ||
      !["patient", "psychologist"].includes(request.auth.role)
    )
      return response.status(403).json({
        message: "You do not have permission to access this resource.",
      });
    return next();
  });
  router.use(requirePatientIntake());
  const currentUser = (request: AuthenticatedRequest) => request.auth!;
  const allowed = (userId: string, conversation: ConversationRecord) =>
    isParticipant(conversation, userId);

  router.get("/", async (request: AuthenticatedRequest, response) => {
    const conversations = await repository.listConversations(
      currentUser(request).userId,
    );
    return response.json({ conversations });
  });

  router.post("/", async (request: AuthenticatedRequest, response) => {
    const appointmentId = idSchema.safeParse(request.body?.appointmentId);
    if (!appointmentId.success)
      return response
        .status(400)
        .json({ message: "Please choose a valid appointment." });
    const actor = currentUser(request);
    const appointment = await Appointment.findOne({
      _id: objectId(appointmentId.data),
      status: { $in: ["requested", "confirmed", "rescheduled", "completed"] },
      ...(actor.role === "patient"
        ? { patientId: objectId(actor.userId) }
        : { psychologistId: objectId(actor.userId) }),
    })
      .select("patientId psychologistId")
      .lean();
    if (!appointment)
      return response.status(404).json({ message: "Conversation not found." });
    const patientId = idString(appointment.patientId);
    const psychologistId = idString(appointment.psychologistId);
    if (await isBlockedBetween(patientId, psychologistId))
      return response
        .status(403)
        .json({ message: "Messaging is unavailable for this conversation." });
    const record = await Conversation.findOneAndUpdate(
      {
        patientId: objectId(patientId),
        psychologistId: objectId(psychologistId),
      },
      {
        $setOnInsert: {
          patientId: objectId(patientId),
          psychologistId: objectId(psychologistId),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();
    return response.status(200).json({
      conversation: conversationRecord(record as Record<string, unknown>),
    });
  });

  router.post("/search", async (request: AuthenticatedRequest, response) => {
    const parsed = searchSchema.safeParse(request.body);
    if (!parsed.success)
      return response
        .status(400)
        .json({ message: "Please provide a valid search." });
    const messages = await repository.searchConversations(
      currentUser(request).userId,
      parsed.data.query,
    );
    return response.json({ messages });
  });

  router.get(
    "/:id/messages",
    async (request: AuthenticatedRequest, response) => {
      const id = idSchema.safeParse(request.params.id);
      const conversation = id.success
        ? await repository.findConversation(id.data)
        : undefined;
      if (!conversation || !allowed(currentUser(request).userId, conversation))
        return response
          .status(404)
          .json({ message: "Conversation not found." });
      const limit = Math.max(
        1,
        Math.min(100, Number(request.query.limit) || 30),
      );
      const beforeRaw = request.query.before;
      const before =
        typeof beforeRaw === "string" && Number.isFinite(Date.parse(beforeRaw))
          ? new Date(beforeRaw)
          : undefined;
      const messages = await repository.listMessages(
        conversation.id,
        before,
        limit,
      );
      return response.json({
        messages: messages.reverse(),
        nextBefore:
          messages.length === limit
            ? messages[0]?.createdAt.toISOString()
            : null,
      });
    },
  );

  router.post("/:id/read", async (request: AuthenticatedRequest, response) => {
    const id = idSchema.safeParse(request.params.id);
    const conversation = id.success
      ? await repository.findConversation(id.data)
      : undefined;
    if (!conversation || !allowed(currentUser(request).userId, conversation))
      return response.status(404).json({ message: "Conversation not found." });
    const records = await repository.markRead(
      conversation.id,
      currentUser(request).userId,
      new Date(now()),
    );
    return response.json({ updated: records.length });
  });

  return router;
}
