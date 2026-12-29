import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole, } from "../auth/middleware.js";
import { Appointment, AuditLog, PsychologistApplication, PsychologistAvailability, PsychologistProfile, Report, User, } from "../database/models/index.js";
import { AdminPatientReview, PlatformSettings, } from "../database/models/admin-operations.js";
import { createNotification } from "../services/notifications.js";
const reviewStatus = z.enum(["unreviewed", "reviewed", "follow_up"]);
const settingsInput = z
    .object({
    supportEmail: z.union([z.literal(""), z.string().trim().email().max(254)]),
    platformNotice: z.string().trim().max(1000),
})
    .strict();
const pageNumber = (value) => Math.max(1, Math.min(100000, Number.parseInt(String(value), 10) || 1));
const pageSize = 25;
const settingsKey = "platform";
async function audit(actorId, action, entityType, entityId) {
    await AuditLog.create({ actorId, action, entityType, entityId });
}
export function createPlatformInfoRouter() {
    const router = Router();
    router.get("/", async (_request, response, next) => {
        try {
            const settings = await PlatformSettings.findOne({ key: settingsKey })
                .select("supportEmail platformNotice")
                .lean();
            return response.json({
                supportEmail: settings?.supportEmail ?? "",
                platformNotice: settings?.platformNotice ?? "",
            });
        }
        catch (error) {
            return next(error);
        }
    });
    return router;
}
export function createAdminOperationsRouter(store, now) {
    const router = Router();
    const admin = [requireAuth(store, now), requireRole("admin")];
    router.get("/dashboard/summary", ...admin, async (_request, response, next) => {
        try {
            const [patients, activePatients, psychologists, pendingApplications, verifiedPsychologists, suspendedPsychologists, appointments, reports, recent,] = await Promise.all([
                User.countDocuments({ role: "patient" }),
                User.countDocuments({ role: "patient", accountStatus: "active" }),
                User.countDocuments({ role: "psychologist" }),
                PsychologistApplication.countDocuments({
                    status: {
                        $in: ["pending", "under_review", "more_information_required"],
                    },
                }),
                PsychologistProfile.countDocuments({
                    verificationStatus: "verified",
                }),
                PsychologistApplication.countDocuments({ status: "suspended" }),
                Appointment.countDocuments(),
                Report.countDocuments(),
                AuditLog.find()
                    .select("action entityType createdAt")
                    .sort({ createdAt: -1 })
                    .limit(8)
                    .lean(),
            ]);
            return response.json({
                stats: {
                    patients,
                    activePatients,
                    psychologists,
                    pendingApplications,
                    verifiedPsychologists,
                    suspendedPsychologists,
                    appointments,
                    reports,
                },
                recentActivity: recent.map((entry) => ({
                    id: String(entry._id),
                    action: entry.action,
                    entityType: entry.entityType,
                    createdAt: entry.createdAt,
                })),
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.get("/patients", ...admin, async (request, response, next) => {
        try {
            const page = pageNumber(request.query.page);
            const [rows, total] = await Promise.all([
                User.find({ role: "patient" })
                    .select("firstName lastName accountStatus createdAt")
                    .sort({ createdAt: -1 })
                    .skip((page - 1) * pageSize)
                    .limit(pageSize)
                    .lean(),
                User.countDocuments({ role: "patient" }),
            ]);
            const reviews = await AdminPatientReview.find({
                patientId: { $in: rows.map((row) => row._id) },
            })
                .select("patientId status")
                .lean();
            const byPatient = new Map(reviews.map((review) => [
                String(review.patientId),
                review.status,
            ]));
            return response.json({
                patients: rows.map((row) => ({
                    id: String(row._id),
                    name: `${row.firstName} ${row.lastName}`.trim(),
                    accountStatus: row.accountStatus,
                    createdAt: row.createdAt,
                    reviewStatus: byPatient.get(String(row._id)) ?? "unreviewed",
                })),
                page,
                total,
                pages: Math.ceil(total / pageSize),
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.patch("/patients/:id/review", ...admin, async (request, response, next) => {
        try {
            const patientId = String(request.params.id);
            const parsed = z
                .object({ status: reviewStatus })
                .strict()
                .safeParse(request.body);
            if (!mongoose.isValidObjectId(patientId) || !parsed.success)
                return response
                    .status(400)
                    .json({ message: "Choose a valid patient review status." });
            if (!(await User.exists({ _id: patientId, role: "patient" })))
                return response.status(404).json({ message: "Patient not found." });
            await AdminPatientReview.findOneAndUpdate({ patientId }, {
                $set: {
                    status: parsed.data.status,
                    reviewedBy: request.auth.userId,
                },
            }, { upsert: true, new: true, runValidators: true });
            await audit(request.auth.userId, "patient_review_updated", "patient", patientId);
            return response.json({ status: parsed.data.status });
        }
        catch (error) {
            return next(error);
        }
    });
    router.get("/appointments", ...admin, async (request, response, next) => {
        try {
            const page = pageNumber(request.query.page);
            const [rows, total] = await Promise.all([
                Appointment.find()
                    .select("startTime endTime status sessionType timezone")
                    .sort({ startTime: -1 })
                    .skip((page - 1) * pageSize)
                    .limit(pageSize)
                    .lean(),
                Appointment.countDocuments(),
            ]);
            return response.json({
                appointments: rows.map((row) => ({
                    id: String(row._id),
                    startTime: row.startTime,
                    endTime: row.endTime,
                    status: row.status,
                    sessionType: row.sessionType,
                    timezone: row.timezone,
                })),
                page,
                total,
                pages: Math.ceil(total / pageSize),
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.patch("/appointments/:id/cancel", ...admin, async (request, response, next) => {
        try {
            const appointmentId = String(request.params.id);
            if (!mongoose.isValidObjectId(appointmentId))
                return response
                    .status(404)
                    .json({ message: "Appointment not found." });
            const row = await Appointment.findOneAndUpdate({
                _id: appointmentId,
                status: { $in: ["requested", "confirmed", "rescheduled"] },
            }, {
                $set: { status: "cancelled" },
                $push: {
                    history: {
                        action: "cancelled",
                        actorId: request.auth.userId,
                        at: new Date(),
                    },
                },
            }, { new: true })
                .select("patientId psychologistId availabilityId")
                .lean();
            if (!row)
                return response
                    .status(409)
                    .json({ message: "Appointment cannot be cancelled." });
            if (row.availabilityId)
                await PsychologistAvailability.updateOne({ _id: row.availabilityId, status: "booked" }, { $set: { status: "available" } });
            await audit(request.auth.userId, "appointment_cancelled", "appointment", appointmentId);
            void createNotification(String(row.patientId), "appointment_cancelled").catch(() => undefined);
            void createNotification(String(row.psychologistId), "appointment_cancelled", "psychologist").catch(() => undefined);
            return response.json({ status: "cancelled" });
        }
        catch (error) {
            return next(error);
        }
    });
    router.get("/settings", ...admin, async (_request, response, next) => {
        try {
            const row = await PlatformSettings.findOne({ key: settingsKey })
                .select("supportEmail platformNotice")
                .lean();
            return response.json({
                settings: {
                    supportEmail: row?.supportEmail ?? "",
                    platformNotice: row?.platformNotice ?? "",
                },
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.patch("/settings", ...admin, async (request, response, next) => {
        try {
            const parsed = settingsInput.safeParse(request.body);
            if (!parsed.success)
                return response
                    .status(400)
                    .json({ message: "Check the platform settings and try again." });
            const row = await PlatformSettings.findOneAndUpdate({ key: settingsKey }, { $set: { ...parsed.data, updatedBy: request.auth.userId } }, { upsert: true, new: true, runValidators: true });
            await audit(request.auth.userId, "platform_settings_updated", "platform_settings", row._id);
            return response.json({ settings: parsed.data });
        }
        catch (error) {
            return next(error);
        }
    });
    return router;
}
