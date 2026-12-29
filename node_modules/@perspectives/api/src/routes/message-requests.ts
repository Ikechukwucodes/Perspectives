import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from "../auth/middleware.js";
import type { AuthStore } from "../auth/store.js";
import {
  Conversation,
  PsychologistMessageRequest,
  PsychologistProfile,
  UserBlock,
} from "../database/models/index.js";
import { requirePatientIntake } from "../middleware/patient-setup.js";
import { createNotification } from "../services/notifications.js";

const objectId = (value: string) => new mongoose.Types.ObjectId(value);
const introductionSchema = z.object({
  introduction: z.string().trim().max(500).optional().default(""),
});
const actionSchema = z.object({ action: z.enum(["accept", "decline"]) });

function safeRequest(
  row: Record<string, unknown>,
  includeIntroduction: boolean,
) {
  const profileValue = row.psychologistProfileId as
    | { _id?: unknown }
    | string
    | undefined;
  const profileId =
    typeof profileValue === "object" && profileValue
      ? profileValue._id
      : profileValue;
  const patient = row.patientId as
    { firstName?: string; lastName?: string; _id?: unknown } | undefined;
  const psychologistProfile = row.psychologistProfileId as
    | {
        displayName?: string;
        professionalTitle?: string;
        profileImage?: string;
        verificationStatus?: string;
      }
    | undefined;
  return {
    id: String(row._id),
    psychologistProfileId: profileId
      ? String(profileId)
      : undefined,
    status: row.status,
    createdAt: row.createdAt,
    respondedAt: row.respondedAt,
    patientName: patient
      ? [patient.firstName, patient.lastName].filter(Boolean).join(" ") ||
        "Patient"
      : undefined,
    ...(psychologistProfile
      ? {
          psychologistName: psychologistProfile.displayName,
          professionalTitle: psychologistProfile.professionalTitle,
          profileImage: psychologistProfile.profileImage,
        }
      : {}),
    ...(includeIntroduction && typeof row.introduction === "string"
      ? { introduction: row.introduction }
      : {}),
    ...(row.conversationId
      ? { conversationId: String(row.conversationId) }
      : {}),
  };
}

async function blockedBetween(first: string, second: string) {
  return Boolean(
    await UserBlock.exists({
      $or: [
        { blockerId: objectId(first), blockedUserId: objectId(second) },
        { blockerId: objectId(second), blockedUserId: objectId(first) },
      ],
    }),
  );
}

export function createMessageRequestsRouter(
  store: AuthStore,
  now: () => number = () => Date.now(),
): Router {
  const router = Router();
  router.use(requireAuth(store, now));

  router.post(
    "/:profileId",
    requireRole("patient"),
    requirePatientIntake(),
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const profileId = String(request.params.profileId);
        if (!mongoose.isValidObjectId(profileId))
          return response.status(404).json({ message: "Profile not found." });
        const body = introductionSchema.safeParse(request.body ?? {});
        if (!body.success)
          return response
            .status(400)
            .json({ message: "Check your introduction and try again." });
        const profile = await PsychologistProfile.findOne({
          _id: objectId(profileId),
          verificationStatus: "verified",
        })
          .select("userId")
          .lean();
        if (!profile)
          return response
            .status(404)
            .json({ message: "Verified profile not found." });
        const patientId = request.auth!.userId;
        const psychologistId = String(profile.userId);
        if (
          patientId === psychologistId ||
          (await blockedBetween(patientId, psychologistId))
        )
          return response.status(403).json({
            message: "A contact request cannot be sent for this profile.",
          });

        const existing = await PsychologistMessageRequest.findOne({
          patientId: objectId(patientId),
          psychologistId: objectId(psychologistId),
          status: { $in: ["pending", "accepted"] },
        }).lean();
        if (existing?.status === "accepted")
          return response.json({
            request: safeRequest(
              existing as Record<string, unknown>,
              false,
            ),
            ...(existing.conversationId
              ? { conversationId: String(existing.conversationId) }
              : {}),
            message: "This psychologist has already accepted your request.",
          });
        if (existing?.status === "pending")
          return response.status(409).json({
            message:
              "You already have a pending request with this psychologist.",
          });

        const created = await PsychologistMessageRequest.create({
          patientId: objectId(patientId),
          psychologistId: objectId(psychologistId),
          psychologistProfileId: objectId(profileId),
          introduction: body.data.introduction,
        });
        void createNotification(
          psychologistId,
          "message_request",
          "psychologist",
        ).catch(() => undefined);
        return response.status(201).json({
          request: safeRequest(
            created.toObject() as Record<string, unknown>,
            false,
          ),
          message:
            "Your request has been sent. The psychologist can review it in their requests inbox.",
        });
      } catch (error) {
        return next(error);
      }
    },
  );

  router.get("/", async (request: AuthenticatedRequest, response, next) => {
    try {
      const isPsychologist = request.auth!.role === "psychologist";
      if (!isPsychologist && request.auth!.role !== "patient")
        return response
          .status(403)
          .json({ message: "This account cannot view message requests." });
      const ownership = isPsychologist
        ? { psychologistId: objectId(request.auth!.userId) }
        : { patientId: objectId(request.auth!.userId) };
      let query = PsychologistMessageRequest.find(ownership)
        .sort({ createdAt: -1 })
        .limit(100);
      if (isPsychologist)
        query = query
          .populate("patientId", "firstName lastName")
          .select("+introduction");
      else
        query = query.populate(
          "psychologistProfileId",
          "displayName professionalTitle profileImage verificationStatus",
        );
      const requests = await query.lean();
      return response.json({
        requests: requests.map((row) =>
          safeRequest(row as Record<string, unknown>, isPsychologist),
        ),
      });
    } catch (error) {
      return next(error);
    }
  });

  router.patch(
    "/:requestId",
    requireRole("psychologist"),
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const requestId = String(request.params.requestId);
        const parsed = actionSchema.safeParse(request.body);
        if (!mongoose.isValidObjectId(requestId) || !parsed.success)
          return response
            .status(400)
            .json({ message: "Choose a valid request action." });
        const psychologistId = request.auth!.userId;
        const record = await PsychologistMessageRequest.findOne({
          _id: objectId(requestId),
          psychologistId: objectId(psychologistId),
          status: "pending",
        }).lean();
        if (!record)
          return response
            .status(404)
            .json({ message: "Pending request not found." });
        const patientId = String(record.patientId);
        if (
          parsed.data.action === "accept" &&
          (await blockedBetween(patientId, psychologistId))
        )
          return response
            .status(403)
            .json({ message: "Messaging is unavailable for this request." });

        let conversationId: unknown;
        if (parsed.data.action === "accept") {
          const conversation = await Conversation.findOneAndUpdate(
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
          conversationId = conversation?._id;
        }
        const updated = await PsychologistMessageRequest.findOneAndUpdate(
          {
            _id: objectId(requestId),
            psychologistId: objectId(psychologistId),
            status: "pending",
          },
          {
            $set: {
              status: parsed.data.action === "accept" ? "accepted" : "declined",
              respondedAt: new Date(now()),
              ...(conversationId ? { conversationId } : {}),
            },
          },
          { new: true },
        )
          .populate("patientId", "firstName lastName")
          .select("+introduction")
          .lean();
        if (!updated)
          return response
            .status(409)
            .json({ message: "This request has already been answered." });
        if (parsed.data.action === "accept") {
          void createNotification(
            patientId,
            "message_request_update",
            "patient",
          ).catch(() => undefined);
        }
        return response.json({
          request: safeRequest(updated as Record<string, unknown>, true),
          ...(conversationId ? { conversationId: String(conversationId) } : {}),
        });
      } catch (error) {
        return next(error);
      }
    },
  );

  return router;
}
