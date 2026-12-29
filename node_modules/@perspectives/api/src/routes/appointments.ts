import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from "../auth/middleware.js";
import type { AuthStore, UserRole } from "../auth/store.js";
import {
  Appointment,
  PsychologistAvailability,
  PsychologistProfile,
  PsychologistScheduleLock,
} from "../database/models/index.js";
import { createNotification } from "../services/notifications.js";
import { requirePatientIntake } from "../middleware/patient-setup.js";

const isoDate = z
  .string()
  .datetime({ offset: true })
  .refine((value) => Number.isFinite(Date.parse(value)), "Invalid date/time.");
const timezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, "Use a valid IANA timezone.");
const availabilityInputSchema = z.object({
  startTime: isoDate,
  endTime: isoDate,
  timezone: timezoneSchema,
  sessionTypes: z.array(z.string().trim().min(1).max(80)).min(1).max(8),
  status: z.enum(["available", "blocked"]).optional(),
});
const availabilityPatchSchema = availabilityInputSchema.partial();
const bookingSchema = z.object({
  psychologistProfileId: z.string().min(1).max(100),
  availabilityId: z.string().min(1).max(100),
  sessionType: z.string().trim().min(1).max(80),
});
const rescheduleSchema = z.object({
  availabilityId: z.string().min(1).max(100),
});
const statusSchema = z.object({
  status: z.enum(["confirmed", "cancelled", "completed", "no_show"]),
});

export type AvailabilityInput = z.infer<typeof availabilityInputSchema>;
export type AvailabilityUpdate = z.infer<typeof availabilityPatchSchema>;

export interface AppointmentRepository {
  listPublicAvailability(
    profileId: string,
    from?: Date,
    to?: Date,
  ): Promise<unknown[]>;
  listAvailability(psychologistId: string): Promise<unknown[]>;
  createAvailability(
    psychologistId: string,
    input: AvailabilityInput,
  ): Promise<unknown | undefined>;
  updateAvailability(
    psychologistId: string,
    slotId: string,
    input: AvailabilityUpdate,
  ): Promise<unknown | undefined>;
  listPatientAppointments(patientId: string): Promise<unknown[]>;
  listPsychologistAppointments(psychologistId: string): Promise<unknown[]>;
  book(
    patientId: string,
    profileId: string,
    slotId: string,
    sessionType: string,
  ): Promise<unknown | undefined>;
  cancel(
    appointmentId: string,
    actorId: string,
    actorRole: UserRole,
  ): Promise<unknown | undefined>;
  reschedule(
    appointmentId: string,
    actorId: string,
    actorRole: UserRole,
    slotId: string,
  ): Promise<unknown | undefined>;
  updateStatus(
    appointmentId: string,
    psychologistId: string,
    status: string,
  ): Promise<unknown | undefined>;
}

function idString(value: unknown): string {
  return String(
    value && typeof value === "object" && "_id" in value
      ? (value as { _id: unknown })._id
      : value,
  );
}

function safeRecord(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  const result: Record<string, unknown> = { ...record };
  if ("_id" in record) {
    result.id = idString(record._id);
    delete result._id;
  }
  delete result.__v;
  delete result.notes;
  delete result.patientId;
  delete result.psychologistId;
  if (Array.isArray(result.history)) {
    result.history = result.history.map((entry) => {
      if (!entry || typeof entry !== "object") return entry;
      const publicEvent = { ...(entry as Record<string, unknown>) };
      delete publicEvent.actorId;
      return publicEvent;
    });
  }
  return result;
}

function idOrUndefined(value: string): mongoose.Types.ObjectId | undefined {
  return mongoose.isValidObjectId(value)
    ? new mongoose.Types.ObjectId(value)
    : undefined;
}

export class MongoAppointmentRepository implements AppointmentRepository {
  private async withScheduleLock<T>(
    psychologistId: string,
    operation: () => Promise<T>,
  ): Promise<T | undefined> {
    const id = idOrUndefined(psychologistId);
    if (!id) return undefined;
    await PsychologistScheduleLock.init();
    const lockToken = randomUUID();
    const now = new Date();
    try {
      const lock = await PsychologistScheduleLock.findOneAndUpdate(
        { psychologistId: id, lockedUntil: { $lte: now } },
        { $set: { lockToken, lockedUntil: new Date(now.getTime() + 30_000) } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      ).lean();
      if (!lock) return undefined;
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === 11000
      )
        return undefined;
      throw error;
    }
    try {
      return await operation();
    } finally {
      await PsychologistScheduleLock.updateOne(
        { psychologistId: id, lockToken },
        { $set: { lockToken: "", lockedUntil: new Date(0) } },
      );
    }
  }

  async listPublicAvailability(profileId: string, from?: Date, to?: Date) {
    const profileIdObject = idOrUndefined(profileId);
    if (!profileIdObject) return [];
    const profile = await PsychologistProfile.findOne({
      _id: profileIdObject,
      verificationStatus: "verified",
    })
      .select("userId")
      .lean();
    if (!profile) return [];
    const query: Record<string, unknown> = {
      psychologistId: profile.userId,
      status: "available",
    };
    if (from || to) {
      query.startTime = {
        ...(from ? { $gte: from } : {}),
        ...(to ? { $lt: to } : {}),
      };
    }
    const slots = await PsychologistAvailability.find(query)
      .sort({ startTime: 1 })
      .limit(200)
      .lean();
    return slots.map(safeRecord);
  }

  async listAvailability(psychologistId: string) {
    if (!idOrUndefined(psychologistId)) return [];
    const slots = await PsychologistAvailability.find({ psychologistId })
      .sort({ startTime: 1 })
      .limit(500)
      .lean();
    return slots.map(safeRecord);
  }

  async createAvailability(psychologistId: string, input: AvailabilityInput) {
    if (!idOrUndefined(psychologistId)) return undefined;
    return this.withScheduleLock(psychologistId, async () => {
      const start = new Date(input.startTime);
      const end = new Date(input.endTime);
      if (
        start <= new Date() ||
        end.getTime() - start.getTime() < 15 * 60 * 1000 ||
        end.getTime() - start.getTime() > 4 * 60 * 60 * 1000
      )
        return undefined;
      const overlap = await PsychologistAvailability.exists({
        psychologistId,
        startTime: { $lt: end },
        endTime: { $gt: start },
      });
      if (overlap) return undefined;
      const slot = await PsychologistAvailability.create({
        psychologistId,
        startTime: start,
        endTime: end,
        timezone: input.timezone,
        sessionTypes: [...new Set(input.sessionTypes)],
        status: input.status ?? "available",
      });
      return safeRecord(slot.toObject());
    });
  }

  async updateAvailability(
    psychologistId: string,
    slotId: string,
    input: AvailabilityUpdate,
  ) {
    const slotObjectId = idOrUndefined(slotId);
    if (!slotObjectId || !idOrUndefined(psychologistId)) return undefined;
    return this.withScheduleLock(psychologistId, async () => {
      const existing = await PsychologistAvailability.findOne({
        _id: slotObjectId,
        psychologistId,
        status: { $in: ["available", "blocked"] },
      }).lean();
      if (!existing) return undefined;
      const start = input.startTime
        ? new Date(input.startTime)
        : existing.startTime;
      const end = input.endTime ? new Date(input.endTime) : existing.endTime;
      if (
        start <= new Date() ||
        end.getTime() - start.getTime() < 15 * 60 * 1000 ||
        end.getTime() - start.getTime() > 4 * 60 * 60 * 1000
      )
        return undefined;
      if (
        (input.startTime || input.endTime || input.status === "available") &&
        (await PsychologistAvailability.exists({
          _id: { $ne: slotObjectId },
          psychologistId,
          startTime: { $lt: end },
          endTime: { $gt: start },
        }))
      )
        return undefined;
      const updated = await PsychologistAvailability.findOneAndUpdate(
        {
          _id: slotObjectId,
          psychologistId,
          status: { $in: ["available", "blocked"] },
        },
        { $set: { ...input, startTime: start, endTime: end } },
        { new: true, runValidators: true },
      ).lean();
      return updated ? safeRecord(updated) : undefined;
    });
  }

  async listPatientAppointments(patientId: string) {
    if (!idOrUndefined(patientId)) return [];
    const records = await Appointment.find({ patientId })
      .sort({ startTime: -1 })
      .limit(200)
      .lean();
    return records.map(safeRecord);
  }

  async listPsychologistAppointments(psychologistId: string) {
    if (!idOrUndefined(psychologistId)) return [];
    const records = await Appointment.find({ psychologistId })
      .sort({ startTime: 1 })
      .limit(500)
      .lean();
    return records.map(safeRecord);
  }

  async book(
    patientId: string,
    profileId: string,
    slotId: string,
    sessionType: string,
  ) {
    const profileObjectId = idOrUndefined(profileId);
    const slotObjectId = idOrUndefined(slotId);
    if (!profileObjectId || !slotObjectId || !idOrUndefined(patientId))
      return undefined;
    const profile = await PsychologistProfile.findOne({
      _id: profileObjectId,
      verificationStatus: "verified",
    })
      .select("userId sessionTypes")
      .lean();
    if (
      !profile ||
      !(profile.sessionTypes as string[]).some(
        (type: string) => type.toLowerCase() === sessionType.toLowerCase(),
      )
    )
      return undefined;
    return this.withScheduleLock(String(profile.userId), async () => {
      const verifiedProfile = await PsychologistProfile.findOne({
        _id: profileObjectId,
        verificationStatus: "verified",
      })
        .select("userId sessionTypes")
        .lean();
      if (
        !verifiedProfile ||
        !(verifiedProfile.sessionTypes as string[]).some(
          (type: string) => type.toLowerCase() === sessionType.toLowerCase(),
        )
      )
        return undefined;
      const slot = await PsychologistAvailability.findOneAndUpdate(
        {
          _id: slotObjectId,
          psychologistId: verifiedProfile.userId,
          status: "available",
          sessionTypes: sessionType,
          startTime: { $gt: new Date() },
        },
        { $set: { status: "booked" } },
        { new: true },
      ).lean();
      if (!slot) return undefined;
      const conflict = await Appointment.exists({
        psychologistId: verifiedProfile.userId,
        status: { $in: ["requested", "confirmed", "rescheduled"] },
        startTime: { $lt: slot.endTime },
        endTime: { $gt: slot.startTime },
      });
      if (conflict) {
        await PsychologistAvailability.updateOne(
          { _id: slot._id, status: "booked" },
          { $set: { status: "available" } },
        );
        return undefined;
      }
      try {
        const record = await Appointment.create({
          patientId,
          psychologistId: verifiedProfile.userId,
          psychologistProfileId: profileObjectId,
          availabilityId: slot._id,
          startTime: slot.startTime,
          endTime: slot.endTime,
          timezone: slot.timezone,
          sessionType,
          status: "requested",
          history: [
            { action: "requested", actorId: patientId, at: new Date() },
          ],
        });
        void createNotification(
          String(verifiedProfile.userId),
          "appointment_booked",
        ).catch(() => undefined);
        return safeRecord(record.toObject());
      } catch (error) {
        await PsychologistAvailability.updateOne(
          { _id: slot._id, status: "booked" },
          { $set: { status: "available" } },
        );
        throw error;
      }
    });
  }

  async cancel(appointmentId: string, actorId: string, actorRole: UserRole) {
    const objectId = idOrUndefined(appointmentId);
    if (!objectId || !idOrUndefined(actorId)) return undefined;
    const ownership =
      actorRole === "patient"
        ? { patientId: actorId }
        : { psychologistId: actorId };
    const record = await Appointment.findOneAndUpdate(
      {
        _id: objectId,
        ...ownership,
        status: { $in: ["requested", "confirmed", "rescheduled"] },
      },
      {
        $set: { status: "cancelled" },
        $push: { history: { action: "cancelled", actorId, at: new Date() } },
      },
      { new: true },
    ).lean();
    if (!record) return undefined;
    void createNotification(
      String(
        actorRole === "patient" ? record.psychologistId : record.patientId,
      ),
      "appointment_cancelled",
    ).catch(() => undefined);
    if (record.availabilityId)
      await PsychologistAvailability.updateOne(
        { _id: record.availabilityId, status: "booked" },
        { $set: { status: "available" } },
      );
    return safeRecord(record);
  }

  async reschedule(
    appointmentId: string,
    actorId: string,
    actorRole: UserRole,
    slotId: string,
  ) {
    const appointmentObjectId = idOrUndefined(appointmentId);
    const slotObjectId = idOrUndefined(slotId);
    if (!appointmentObjectId || !slotObjectId || !idOrUndefined(actorId))
      return undefined;
    const ownership =
      actorRole === "patient"
        ? { patientId: actorId }
        : { psychologistId: actorId };
    const current = await Appointment.findOne({
      _id: appointmentObjectId,
      ...ownership,
      status: { $in: ["requested", "confirmed", "rescheduled"] },
    }).lean();
    if (!current) return undefined;
    return this.withScheduleLock(String(current.psychologistId), async () => {
      const latest = await Appointment.findOne({
        _id: appointmentObjectId,
        ...ownership,
        status: { $in: ["requested", "confirmed", "rescheduled"] },
      }).lean();
      if (!latest) return undefined;
      const slot = await PsychologistAvailability.findOneAndUpdate(
        {
          _id: slotObjectId,
          psychologistId: latest.psychologistId,
          status: "available",
          sessionTypes: latest.sessionType,
          startTime: { $gt: new Date() },
        },
        { $set: { status: "booked" } },
        { new: true },
      ).lean();
      if (!slot) return undefined;
      const updated = await Appointment.findOneAndUpdate(
        {
          _id: appointmentObjectId,
          ...ownership,
          status: { $in: ["requested", "confirmed", "rescheduled"] },
        },
        {
          $set: {
            availabilityId: slot._id,
            startTime: slot.startTime,
            endTime: slot.endTime,
            timezone: slot.timezone,
            sessionType: latest.sessionType,
            status: "rescheduled",
          },
          $push: {
            history: {
              action: "rescheduled",
              actorId,
              at: new Date(),
              previousStartTime: latest.startTime,
              previousEndTime: latest.endTime,
            },
          },
        },
        { new: true },
      ).lean();
      if (!updated) {
        await PsychologistAvailability.updateOne(
          { _id: slot._id, status: "booked" },
          { $set: { status: "available" } },
        );
        return undefined;
      }
      void createNotification(
        String(
          actorRole === "patient" ? updated.psychologistId : updated.patientId,
        ),
        "appointment_confirmed",
      ).catch(() => undefined);
      if (latest.availabilityId)
        await PsychologistAvailability.updateOne(
          { _id: latest.availabilityId, status: "booked" },
          { $set: { status: "available" } },
        );
      return safeRecord(updated);
    });
  }

  async updateStatus(
    appointmentId: string,
    psychologistId: string,
    status: string,
  ) {
    const objectId = idOrUndefined(appointmentId);
    if (!objectId || !idOrUndefined(psychologistId)) return undefined;
    const allowedFrom =
      status === "confirmed"
        ? ["requested", "rescheduled"]
        : ["requested", "confirmed", "rescheduled"];
    const record = await Appointment.findOneAndUpdate(
      { _id: objectId, psychologistId, status: { $in: allowedFrom } },
      {
        $set: { status },
        $push: {
          history: { action: status, actorId: psychologistId, at: new Date() },
        },
      },
      { new: true },
    ).lean();
    if (!record) return undefined;
    void createNotification(
      String(record.patientId),
      status === "cancelled"
        ? "appointment_cancelled"
        : status === "confirmed"
          ? "appointment_confirmed"
          : "appointment_confirmed",
    ).catch(() => undefined);
    if (status === "cancelled" && record.availabilityId)
      await PsychologistAvailability.updateOne(
        { _id: record.availabilityId, status: "booked" },
        { $set: { status: "available" } },
      );
    return safeRecord(record);
  }
}

function isValidWindow(input: { startTime: string; endTime: string }) {
  const start = Date.parse(input.startTime);
  const end = Date.parse(input.endTime);
  return end - start >= 15 * 60 * 1000 && end - start <= 4 * 60 * 60 * 1000;
}

export function createPublicAvailabilityRouter(
  repository: AppointmentRepository = new MongoAppointmentRepository(),
): Router {
  const router = Router();
  router.get("/:profileId/availability", async (request, response, next) => {
    try {
      const from = request.query.from
        ? new Date(String(request.query.from))
        : undefined;
      const to = request.query.to
        ? new Date(String(request.query.to))
        : undefined;
      if (
        (from && !Number.isFinite(from.getTime())) ||
        (to && !Number.isFinite(to.getTime())) ||
        (from && to && from >= to)
      )
        return response
          .status(400)
          .json({ message: "Choose a valid date range." });
      const availability = await repository.listPublicAvailability(
        String(request.params.profileId),
        from,
        to,
      );
      return response.json({ availability });
    } catch (error) {
      return next(error);
    }
  });
  return router;
}

export function createPsychologistAppointmentsRouter(
  store: AuthStore,
  repository: AppointmentRepository = new MongoAppointmentRepository(),
  now: () => number = () => Date.now(),
): Router {
  const router = Router();
  const guards = [requireAuth(store, now), requireRole("psychologist")];
  router.get(
    "/availability",
    ...guards,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        return response.json({
          availability: await repository.listAvailability(request.auth!.userId),
        });
      } catch (error) {
        return next(error);
      }
    },
  );
  router.post(
    "/availability",
    ...guards,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const input = availabilityInputSchema.parse(request.body);
        if (!isValidWindow(input) || Date.parse(input.startTime) <= now())
          return response.status(400).json({
            message: "Choose a future time window up to four hours long.",
          });
        const availability = await repository.createAvailability(
          request.auth!.userId,
          input,
        );
        if (!availability)
          return response.status(409).json({
            message:
              "That time overlaps existing availability or cannot be scheduled.",
          });
        return response.status(201).json({ availability });
      } catch (error) {
        return next(error);
      }
    },
  );
  router.patch(
    "/availability/:availabilityId",
    ...guards,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const input = availabilityPatchSchema.parse(request.body);
        if (!Object.keys(input).length)
          return response
            .status(400)
            .json({ message: "Provide availability changes." });
        if (
          input.startTime &&
          input.endTime &&
          !isValidWindow({ startTime: input.startTime, endTime: input.endTime })
        )
          return response.status(400).json({
            message: "Choose a valid time window up to four hours long.",
          });
        const availability = await repository.updateAvailability(
          request.auth!.userId,
          String(request.params.availabilityId),
          input,
        );
        if (!availability)
          return response
            .status(404)
            .json({ message: "Availability not found or cannot be changed." });
        return response.json({ availability });
      } catch (error) {
        return next(error);
      }
    },
  );
  router.get(
    "/appointments",
    ...guards,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        return response.json({
          appointments: await repository.listPsychologistAppointments(
            request.auth!.userId,
          ),
        });
      } catch (error) {
        return next(error);
      }
    },
  );
  router.patch(
    "/appointments/:appointmentId",
    ...guards,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const { status } = statusSchema.parse(request.body);
        const appointment =
          status === "cancelled"
            ? await repository.updateStatus(
                String(request.params.appointmentId),
                request.auth!.userId,
                status,
              )
            : await repository.updateStatus(
                String(request.params.appointmentId),
                request.auth!.userId,
                status,
              );
        if (!appointment)
          return response.status(404).json({
            message: "Appointment not found or status cannot be changed.",
          });
        return response.json({ appointment });
      } catch (error) {
        return next(error);
      }
    },
  );
  router.patch(
    "/appointments/:appointmentId/reschedule",
    ...guards,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const input = rescheduleSchema.parse(request.body);
        const appointment = await repository.reschedule(
          String(request.params.appointmentId),
          request.auth!.userId,
          "psychologist",
          input.availabilityId,
        );
        if (!appointment)
          return response.status(409).json({
            message: "The appointment or selected time is no longer available.",
          });
        return response.json({ appointment });
      } catch (error) {
        return next(error);
      }
    },
  );
  return router;
}

export function createPatientAppointmentsRouter(
  store: AuthStore,
  repository: AppointmentRepository = new MongoAppointmentRepository(),
  now: () => number = () => Date.now(),
): Router {
  const router = Router();
  const guards = [
    requireAuth(store, now),
    requireRole("patient"),
    requirePatientIntake(),
  ];
  router.get(
    "/appointments",
    ...guards,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        return response.json({
          appointments: await repository.listPatientAppointments(
            request.auth!.userId,
          ),
        });
      } catch (error) {
        return next(error);
      }
    },
  );
  router.post(
    "/appointments",
    ...guards,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const input = bookingSchema.parse(request.body);
        const appointment = await repository.book(
          request.auth!.userId,
          input.psychologistProfileId,
          input.availabilityId,
          input.sessionType,
        );
        if (!appointment)
          return response.status(409).json({
            message:
              "That appointment time is no longer available. Choose another time.",
          });
        return response.status(201).json({ appointment });
      } catch (error) {
        return next(error);
      }
    },
  );
  router.patch(
    "/appointments/:appointmentId/cancel",
    ...guards,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const appointment = await repository.cancel(
          String(request.params.appointmentId),
          request.auth!.userId,
          "patient",
        );
        if (!appointment)
          return response
            .status(404)
            .json({ message: "Appointment not found or cannot be cancelled." });
        return response.json({ appointment });
      } catch (error) {
        return next(error);
      }
    },
  );
  router.patch(
    "/appointments/:appointmentId/reschedule",
    ...guards,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const input = rescheduleSchema.parse(request.body);
        const appointment = await repository.reschedule(
          String(request.params.appointmentId),
          request.auth!.userId,
          "patient",
          input.availabilityId,
        );
        if (!appointment)
          return response.status(409).json({
            message: "The appointment or selected time is no longer available.",
          });
        return response.json({ appointment });
      } catch (error) {
        return next(error);
      }
    },
  );
  return router;
}
