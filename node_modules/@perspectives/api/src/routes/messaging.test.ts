import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import { io as createClient, type Socket } from "socket.io-client";
import { afterEach, describe, expect, it } from "vitest";
import { createAccessToken } from "../auth/crypto.js";
import { InMemoryAuthStore, type UserRole } from "../auth/store.js";
import { env } from "../config/env.js";
import { createApp } from "../app.js";
import {
  createMessagingGateway,
  type ConversationRecord,
  type MessageRecord,
  type MessagingRepository,
} from "./messaging.js";

class MemoryMessagingRepository implements MessagingRepository {
  conversations = new Map<string, ConversationRecord>();
  messages: MessageRecord[] = [];
  notifications: string[] = [];

  async findConversation(id: string) {
    return this.conversations.get(id);
  }
  async listConversations(userId: string) {
    return [...this.conversations.values()].filter(
      (conversation) =>
        conversation.patientId === userId ||
        conversation.psychologistId === userId,
    );
  }
  async listMessages(conversationId: string, before?: Date, limit = 30) {
    return this.messages
      .filter(
        (message) =>
          message.conversationId === conversationId &&
          (!before || message.createdAt < before),
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }
  async searchConversations(userId: string, query: string) {
    const allowed = new Set(
      (await this.listConversations(userId)).map((item) => item.id),
    );
    return this.messages.filter(
      (message) =>
        allowed.has(message.conversationId) &&
        message.content.toLowerCase().includes(query.toLowerCase()),
    );
  }
  async saveMessage(message: Omit<MessageRecord, "id" | "createdAt">) {
    const record = {
      ...message,
      id: new mongoose.Types.ObjectId().toString(),
      createdAt: new Date(),
    };
    this.messages.push(record);
    const conversation = this.conversations.get(message.conversationId)!;
    conversation.lastMessage = message.content.slice(0, 160);
    conversation.lastMessageAt = record.createdAt;
    return record;
  }
  async markRead(conversationId: string, receiverId: string, at: Date) {
    const records = this.messages.filter(
      (message) =>
        message.conversationId === conversationId &&
        message.receiverId === receiverId &&
        !message.readAt,
    );
    records.forEach((message) => (message.readAt = at));
    return records;
  }
  async createNotification(userId: string) {
    this.notifications.push(userId);
  }
}

const clients: Socket[] = [];
const servers: ReturnType<typeof createMessagingGateway>[] = [];

afterEach(async () => {
  await Promise.all(
    clients.splice(0).map(
      (client) =>
        new Promise<void>((resolve) => {
          client.disconnect();
          resolve();
        }),
    ),
  );
  await Promise.all(
    servers
      .splice(0)
      .map(
        ({ io }) => new Promise<void>((resolve) => io.close(() => resolve())),
      ),
  );
});

function makeUser(
  store: InMemoryAuthStore,
  role: UserRole,
  name: string,
  now: () => number = () => Date.now(),
) {
  const user = store.createUser({
    email: `${name}@example.test`,
    role,
    name,
    emailVerified: true,
    passwordHash: "unused-test-hash",
    profile: {},
  });
  const token = createAccessToken(
    { sub: user.id, role, jti: `${name}-jti`, exp: now() + 60_000 },
    env.AUTH_ACCESS_SECRET,
  );
  return { user, cookie: `access_token=${token}` };
}

async function startFixture() {
  const clock = { value: Date.now() };
  const store = new InMemoryAuthStore();
  const repository = new MemoryMessagingRepository();
  const patient = makeUser(store, "patient", "patient-a", () => clock.value);
  const psychologist = makeUser(
    store,
    "psychologist",
    "psychologist-a",
    () => clock.value,
  );
  const otherPatient = makeUser(
    store,
    "patient",
    "patient-b",
    () => clock.value,
  );
  const otherPsychologist = makeUser(
    store,
    "psychologist",
    "psychologist-b",
    () => clock.value,
  );
  const admin = makeUser(store, "admin", "admin-a", () => clock.value);
  const conversationId = new mongoose.Types.ObjectId().toString();
  repository.conversations.set(conversationId, {
    id: conversationId,
    patientId: patient.user.id,
    psychologistId: psychologist.user.id,
  });
  const app = createApp({ authStore: store, messagingRepository: repository });
  const server = createServer(app);
  const gateway = createMessagingGateway(
    server,
    store,
    repository,
    () => clock.value,
  );
  servers.push(gateway);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const port = (server.address() as AddressInfo).port;
  const client = (cookie: string) => {
    const socket = createClient(`http://127.0.0.1:${port}`, {
      extraHeaders: { cookie },
      reconnection: false,
      forceNew: true,
    });
    clients.push(socket);
    return socket;
  };
  return {
    repository,
    store,
    patient,
    psychologist,
    otherPatient,
    otherPsychologist,
    admin,
    conversationId,
    setNow: (value: number) => (clock.value = value),
    client,
    port,
  };
}

function connected(socket: Socket) {
  return new Promise<void>((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("connect_error", reject);
  });
}

function ack<T>(socket: Socket, event: string, payload: unknown): Promise<T> {
  return new Promise((resolve) => socket.emit(event, payload, resolve));
}

describe("authorized real-time messaging", () => {
  it("rejects socket connections without an authenticated session", async () => {
    const fixture = await startFixture();
    const socket = fixture.client("");
    const connectionError = new Promise<Error>((resolve) =>
      socket.once("connect_error", resolve),
    );

    await expect(connectionError).resolves.toMatchObject({
      message: "Authentication required.",
    });
  });

  it("authenticates both participants, persists messages, and delivers to the other participant", async () => {
    const fixture = await startFixture();
    const patientSocket = fixture.client(fixture.patient.cookie);
    const psychologistSocket = fixture.client(fixture.psychologist.cookie);
    const received = new Promise<MessageRecord>((resolve) =>
      psychologistSocket.once("message_received", resolve),
    );
    await Promise.all([
      connected(patientSocket),
      connected(psychologistSocket),
    ]);
    expect(
      await ack(patientSocket, "conversation_join", {
        conversationId: fixture.conversationId,
      }),
    ).toMatchObject({ ok: true });
    expect(
      await ack(psychologistSocket, "conversation_join", {
        conversationId: fixture.conversationId,
      }),
    ).toMatchObject({ ok: true });
    const result = await ack<{ ok: boolean; message: MessageRecord }>(
      patientSocket,
      "send_message",
      { conversationId: fixture.conversationId, content: "A private hello" },
    );
    expect(result).toMatchObject({
      ok: true,
      message: { senderId: fixture.patient.user.id },
    });
    expect(await received).toMatchObject({
      content: "A private hello",
      receiverId: fixture.psychologist.user.id,
    });
    expect(fixture.repository.messages).toHaveLength(1);
    expect(fixture.repository.notifications).toEqual([
      fixture.psychologist.user.id,
    ]);
  });

  it("rejects unauthorized rooms and messages without leaking them", async () => {
    const fixture = await startFixture();
    const outsiders = [
      fixture.client(fixture.otherPatient.cookie),
      fixture.client(fixture.otherPsychologist.cookie),
      fixture.client(fixture.admin.cookie),
    ];
    await Promise.all(outsiders.map(connected));
    for (const outsider of outsiders) {
      const joined = await ack<{ ok: boolean; error?: string }>(
        outsider,
        "conversation_join",
        { conversationId: fixture.conversationId },
      );
      expect(joined).toMatchObject({ ok: false });
      const sent = await ack<{ ok: boolean }>(outsider, "send_message", {
        conversationId: fixture.conversationId,
        content: "unauthorized",
      });
      expect(sent.ok).toBe(false);
      expect(
        await ack(outsider, "message_read", {
          conversationId: fixture.conversationId,
        }),
      ).toMatchObject({ ok: false });
    }
    expect(fixture.repository.messages).toHaveLength(0);
    const history = await fetch(
      `http://127.0.0.1:${fixture.port}/api/conversations/${fixture.conversationId}/messages`,
      { headers: { cookie: fixture.otherPatient.cookie } },
    );
    expect(history.status).toBe(404);
    const adminList = await fetch(
      `http://127.0.0.1:${fixture.port}/api/conversations`,
      { headers: { cookie: fixture.admin.cookie } },
    );
    expect(adminList.status).toBe(403);
  });

  it("disconnects sockets when their access token expires", async () => {
    const fixture = await startFixture();
    const socket = fixture.client(fixture.patient.cookie);
    await connected(socket);
    await ack(socket, "conversation_join", {
      conversationId: fixture.conversationId,
    });

    const disconnected = new Promise<string>((resolve) =>
      socket.once("disconnect", resolve),
    );
    fixture.setNow(Date.now() + 61_000);
    socket.emit("send_message", {
      conversationId: fixture.conversationId,
      content: "This session has expired.",
    });

    const reason = await Promise.race([
      disconnected,
      new Promise<"still-connected">((resolve) =>
        setTimeout(() => resolve("still-connected"), 300),
      ),
    ]);
    expect(reason).not.toBe("still-connected");
    expect(fixture.repository.messages).toHaveLength(0);
  });

  it("disconnects sockets when their access token is revoked by logout", async () => {
    const fixture = await startFixture();
    const socket = fixture.client(fixture.patient.cookie);
    await connected(socket);
    await ack(socket, "conversation_join", {
      conversationId: fixture.conversationId,
    });

    const disconnected = new Promise<string>((resolve) =>
      socket.once("disconnect", resolve),
    );
    fixture.store.revokeAccess("patient-a-jti", Date.now());
    socket.emit("send_message", {
      conversationId: fixture.conversationId,
      content: "This session was logged out.",
    });

    const reason = await Promise.race([
      disconnected,
      new Promise<"still-connected">((resolve) =>
        setTimeout(() => resolve("still-connected"), 300),
      ),
    ]);
    expect(reason).not.toBe("still-connected");
    expect(fixture.repository.messages).toHaveLength(0);
  });

  it("delivers psychologist replies and refuses untrusted attachments", async () => {
    const fixture = await startFixture();
    const patientSocket = fixture.client(fixture.patient.cookie);
    const psychologistSocket = fixture.client(fixture.psychologist.cookie);
    const received = new Promise<MessageRecord>((resolve) =>
      patientSocket.once("message_received", resolve),
    );
    await Promise.all([
      connected(patientSocket),
      connected(psychologistSocket),
    ]);
    await Promise.all([
      ack(patientSocket, "conversation_join", {
        conversationId: fixture.conversationId,
      }),
      ack(psychologistSocket, "conversation_join", {
        conversationId: fixture.conversationId,
      }),
    ]);
    const sent = await ack<{ ok: boolean }>(
      psychologistSocket,
      "send_message",
      {
        conversationId: fixture.conversationId,
        content: "I have received your note.",
      },
    );
    expect(sent.ok).toBe(true);
    expect(await received).toMatchObject({
      senderId: fixture.psychologist.user.id,
      receiverId: fixture.patient.user.id,
    });
    const rejected = await ack<{ ok: boolean }>(
      psychologistSocket,
      "send_message",
      {
        conversationId: fixture.conversationId,
        content: "not accepted",
        attachments: [{ filename: "script.svg", url: "javascript:alert(1)" }],
      },
    );
    expect(rejected.ok).toBe(false);
    expect(fixture.repository.messages).toHaveLength(1);
  });

  it("limits message volume to reduce spam", async () => {
    const fixture = await startFixture();
    const socket = fixture.client(fixture.patient.cookie);
    await connected(socket);
    await ack(socket, "conversation_join", {
      conversationId: fixture.conversationId,
    });

    for (let index = 0; index < 20; index += 1) {
      const result = await ack<{ ok: boolean }>(socket, "send_message", {
        conversationId: fixture.conversationId,
        content: `Message ${index + 1}`,
      });
      expect(result.ok).toBe(true);
    }
    const limited = await ack<{ ok: boolean; error?: string }>(
      socket,
      "send_message",
      { conversationId: fixture.conversationId, content: "One too many" },
    );

    expect(limited).toMatchObject({ ok: false });
    expect(fixture.repository.messages).toHaveLength(20);
  });

  it("reports participant online and offline presence", async () => {
    const fixture = await startFixture();
    const patientSocket = fixture.client(fixture.patient.cookie);
    const psychologistSocket = fixture.client(fixture.psychologist.cookie);
    await Promise.all([
      connected(patientSocket),
      connected(psychologistSocket),
    ]);
    await ack(patientSocket, "conversation_join", {
      conversationId: fixture.conversationId,
    });

    const online = new Promise<{ userId: string; online: boolean }>((resolve) =>
      patientSocket.once("presence_update", resolve),
    );
    await ack(psychologistSocket, "conversation_join", {
      conversationId: fixture.conversationId,
    });
    expect(await online).toMatchObject({
      userId: fixture.psychologist.user.id,
      online: true,
    });

    const offline = new Promise<{ userId: string; online: boolean }>(
      (resolve) => patientSocket.once("presence_update", resolve),
    );
    psychologistSocket.disconnect();
    expect(await offline).toMatchObject({
      userId: fixture.psychologist.user.id,
      online: false,
    });
  });

  it("supports read receipts, typing, reconnection, paginated history, and private search", async () => {
    const fixture = await startFixture();
    const patientSocket = fixture.client(fixture.patient.cookie);
    const psychologistSocket = fixture.client(fixture.psychologist.cookie);
    await Promise.all([
      connected(patientSocket),
      connected(psychologistSocket),
    ]);
    await Promise.all([
      ack(patientSocket, "conversation_join", {
        conversationId: fixture.conversationId,
      }),
      ack(psychologistSocket, "conversation_join", {
        conversationId: fixture.conversationId,
      }),
    ]);
    const typing = new Promise<{ userId: string }>((resolve) =>
      psychologistSocket.once("typing_start", resolve),
    );
    patientSocket.emit("typing_start", {
      conversationId: fixture.conversationId,
    });
    expect(await typing).toMatchObject({ userId: fixture.patient.user.id });
    const stoppedTyping = new Promise<{ userId: string }>((resolve) =>
      psychologistSocket.once("typing_stop", resolve),
    );
    patientSocket.emit("typing_stop", {
      conversationId: fixture.conversationId,
    });
    expect(await stoppedTyping).toMatchObject({
      userId: fixture.patient.user.id,
    });

    const read = new Promise<{ readerId: string }>((resolve) =>
      patientSocket.once("message_read", resolve),
    );
    await ack(patientSocket, "send_message", {
      conversationId: fixture.conversationId,
      content: "Please mark read",
    });
    await ack(psychologistSocket, "message_read", {
      conversationId: fixture.conversationId,
    });
    expect(await read).toMatchObject({
      readerId: fixture.psychologist.user.id,
    });
    expect(fixture.repository.messages[0].readAt).toBeInstanceOf(Date);

    patientSocket.disconnect();
    patientSocket.connect();
    await connected(patientSocket);
    expect(
      await ack<{ ok: boolean; messages?: MessageRecord[] }>(
        patientSocket,
        "conversation_join",
        { conversationId: fixture.conversationId },
      ),
    ).toMatchObject({
      ok: true,
      messages: [expect.objectContaining({ content: "Please mark read" })],
    });

    const history = await fetch(
      `http://127.0.0.1:${fixture.port}/api/conversations/${fixture.conversationId}/messages?limit=1`,
      { headers: { cookie: fixture.patient.cookie } },
    );
    expect(history.status).toBe(200);
    expect(
      ((await history.json()) as { messages: MessageRecord[] }).messages,
    ).toHaveLength(1);
    const search = await fetch(
      `http://127.0.0.1:${fixture.port}/api/conversations/search`,
      {
        method: "POST",
        headers: {
          cookie: fixture.patient.cookie,
          "content-type": "application/json",
        },
        body: JSON.stringify({ query: "mark read" }),
      },
    );
    expect(
      ((await search.json()) as { messages: MessageRecord[] }).messages,
    ).toHaveLength(1);
  });
});
