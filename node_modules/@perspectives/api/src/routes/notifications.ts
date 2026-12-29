import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import type { AuthStore } from "../auth/store.js";
import { requireAuth, type AuthenticatedRequest } from "../auth/middleware.js";
import {
  Notification,
  NotificationPreference,
} from "../database/models/index.js";
import {
  notificationEvents,
  safeNotification,
} from "../services/notifications.js";

const preferenceSchema = z
  .object({
    inAppEnabled: z.boolean(),
    realtimeEnabled: z.boolean(),
    emailEnabled: z.boolean(),
    disabledEvents: z
      .array(z.enum(notificationEvents))
      .max(notificationEvents.length),
  })
  .strict();

export function createNotificationsRouter(
  store: AuthStore,
  now?: () => number,
) {
  const router = Router();
  const authenticated = requireAuth(store, now);
  router.get(
    "/unread-count",
    authenticated,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const unread = await Notification.countDocuments({
          userId: new mongoose.Types.ObjectId(request.auth!.userId),
          readAt: { $exists: false },
        });
        return response.json({ unread });
      } catch (error) {
        return next(error);
      }
    },
  );
  router.get(
    "/",
    authenticated,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const page = Math.max(
          1,
          Math.min(10000, Number(request.query.page) || 1),
        );
        const limit = Math.max(
          1,
          Math.min(50, Number(request.query.limit) || 20),
        );
        const userId = new mongoose.Types.ObjectId(request.auth!.userId);
        const [rows, unread] = await Promise.all([
          Notification.find({ userId })
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
          Notification.countDocuments({ userId, readAt: { $exists: false } }),
        ]);
        return response.json({
          notifications: rows.map((row) =>
            safeNotification(row as Record<string, unknown>),
          ),
          unread,
          page,
          limit,
        });
      } catch (error) {
        return next(error);
      }
    },
  );
  router.post(
    "/read-all",
    authenticated,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const result = await Notification.updateMany(
          {
            userId: new mongoose.Types.ObjectId(request.auth!.userId),
            readAt: { $exists: false },
          },
          { $set: { readAt: new Date() } },
        );
        return response.json({ updated: result.modifiedCount });
      } catch (error) {
        return next(error);
      }
    },
  );
  router.post(
    "/:notificationId/read",
    authenticated,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const id = String(request.params.notificationId);
        if (!mongoose.isValidObjectId(id))
          return response
            .status(404)
            .json({ message: "Notification not found." });
        const row = await Notification.findOneAndUpdate(
          {
            _id: id,
            userId: new mongoose.Types.ObjectId(request.auth!.userId),
          },
          { $set: { readAt: new Date() } },
          { new: true },
        ).lean();
        if (!row)
          return response
            .status(404)
            .json({ message: "Notification not found." });
        return response.json({
          notification: safeNotification(row as Record<string, unknown>),
        });
      } catch (error) {
        return next(error);
      }
    },
  );
  router.get(
    "/preferences",
    authenticated,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const row = await NotificationPreference.findOne({
          userId: request.auth!.userId,
        }).lean();
        return response.json({
          preferences: row
            ? {
                inAppEnabled: row.inAppEnabled,
                realtimeEnabled: row.realtimeEnabled,
                emailEnabled: row.emailEnabled,
                disabledEvents: row.disabledEvents,
              }
            : {
                inAppEnabled: true,
                realtimeEnabled: true,
                emailEnabled: false,
                disabledEvents: [],
              },
        });
      } catch (error) {
        return next(error);
      }
    },
  );
  router.put(
    "/preferences",
    authenticated,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const input = preferenceSchema.parse(request.body);
        const preferences = await NotificationPreference.findOneAndUpdate(
          { userId: request.auth!.userId },
          { $set: input, $setOnInsert: { userId: request.auth!.userId } },
          { upsert: true, new: true, runValidators: true },
        ).lean();
        return response.json({
          preferences: preferences && {
            inAppEnabled: preferences.inAppEnabled,
            realtimeEnabled: preferences.realtimeEnabled,
            emailEnabled: preferences.emailEnabled,
            disabledEvents: preferences.disabledEvents,
          },
        });
      } catch (error) {
        return next(error);
      }
    },
  );
  return router;
}
