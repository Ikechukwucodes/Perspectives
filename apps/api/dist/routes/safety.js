import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole, } from "../auth/middleware.js";
import { AuditLog, CrisisResource, Report, UserBlock, } from "../database/models/index.js";
import { createNotification } from "../services/notifications.js";
const reportReasons = [
    "harassment",
    "abuse",
    "threats",
    "professional_misconduct",
    "unsafe_behavior",
    "self_harm_concern",
    "other",
];
const reportInput = z
    .object({
    targetType: z.enum(["user", "message", "profile"]),
    targetId: z.string().refine(mongoose.isValidObjectId),
    reportedUserId: z.string().refine(mongoose.isValidObjectId).optional(),
    reason: z.enum(reportReasons),
    details: z.string().trim().max(4000).optional(),
})
    .strict();
const crisisInput = z
    .object({
    title: z.string().trim().min(3).max(200),
    summary: z.string().trim().min(5).max(1000),
    content: z.string().trim().min(5).max(20000),
    country: z
        .string()
        .trim()
        .max(100)
        .transform((value) => value.toUpperCase())
        .optional(),
    emergencyNumber: z.string().trim().max(100).optional(),
    serviceType: z.string().trim().max(120).optional(),
})
    .strict();
const id = (value) => String(value);
export function createCrisisResourcesRouter() {
    const router = Router();
    router.get("/", async (request, response, next) => {
        try {
            const country = typeof request.query.country === "string"
                ? request.query.country.trim().slice(0, 100)
                : "";
            const rows = await CrisisResource.find({
                published: true,
                ...(country
                    ? {
                        $or: [
                            { country: country.toUpperCase() },
                            { country: { $exists: false } },
                            { country: "" },
                        ],
                    }
                    : {}),
            })
                .select("title summary content country emergencyNumber serviceType publishedAt")
                .sort({ country: 1, title: 1 })
                .limit(100)
                .lean();
            return response.json({
                resources: rows.map((row) => ({
                    id: id(row._id),
                    title: row.title,
                    summary: row.summary,
                    content: row.content,
                    country: row.country,
                    emergencyNumber: row.emergencyNumber,
                    serviceType: row.serviceType,
                })),
            });
        }
        catch (error) {
            return next(error);
        }
    });
    return router;
}
export function createReportRouter(store, now) {
    const router = Router();
    const auth = requireAuth(store, now);
    router.post("/", auth, async (request, response, next) => {
        try {
            const input = reportInput.parse(request.body);
            if (input.reportedUserId === request.auth.userId)
                return response
                    .status(400)
                    .json({ message: "You cannot report yourself." });
            const record = await Report.create({
                reporterId: request.auth.userId,
                ...(input.reportedUserId
                    ? { reportedUserId: input.reportedUserId }
                    : {}),
                targetType: input.targetType,
                targetId: input.targetId,
                reason: input.reason,
                ...(input.details ? { details: input.details } : {}),
            });
            return response.status(201).json({
                report: {
                    id: id(record._id),
                    status: record.status,
                    createdAt: record.createdAt,
                },
                message: "Your report was sent to the moderation team.",
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.get("/", auth, async (request, response, next) => {
        try {
            const reports = await Report.find({ reporterId: request.auth.userId })
                .select("status reason targetType createdAt resolvedAt")
                .sort({ createdAt: -1 })
                .limit(100)
                .lean();
            return response.json({
                reports: reports.map((row) => ({
                    id: id(row._id),
                    status: row.status,
                    reason: row.reason,
                    targetType: row.targetType,
                    createdAt: row.createdAt,
                    resolvedAt: row.resolvedAt,
                })),
            });
        }
        catch (error) {
            return next(error);
        }
    });
    return router;
}
export function createBlocksRouter(store, now) {
    const router = Router();
    const auth = requireAuth(store, now);
    router.get("/", auth, async (request, response, next) => {
        try {
            const blocks = await UserBlock.find({ blockerId: request.auth.userId })
                .select("blockedUserId createdAt")
                .sort({ createdAt: -1 })
                .lean();
            return response.json({
                blocks: blocks.map((row) => ({
                    id: id(row._id),
                    blockedUserId: id(row.blockedUserId),
                    createdAt: row.createdAt,
                })),
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.post("/", auth, async (request, response, next) => {
        try {
            const input = z
                .object({
                blockedUserId: z.string().refine(mongoose.isValidObjectId),
                reason: z.string().trim().max(300).optional(),
            })
                .strict()
                .parse(request.body);
            if (input.blockedUserId === request.auth.userId)
                return response
                    .status(400)
                    .json({ message: "You cannot block your own account." });
            const block = await UserBlock.findOneAndUpdate({
                blockerId: request.auth.userId,
                blockedUserId: input.blockedUserId,
            }, {
                $setOnInsert: {
                    blockerId: request.auth.userId,
                    blockedUserId: input.blockedUserId,
                    ...(input.reason ? { reason: input.reason } : {}),
                },
            }, { upsert: true, new: true, setDefaultsOnInsert: true })
                .select("blockedUserId createdAt")
                .lean();
            return response.status(201).json({
                block: {
                    id: id(block?._id),
                    blockedUserId: id(block?.blockedUserId),
                },
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.delete("/:blockedUserId", auth, async (request, response, next) => {
        try {
            const blockedUserId = String(request.params.blockedUserId);
            if (!mongoose.isValidObjectId(blockedUserId))
                return response.status(404).json({ message: "Block not found." });
            await UserBlock.deleteOne({
                blockerId: request.auth.userId,
                blockedUserId,
            });
            return response.status(204).send();
        }
        catch (error) {
            return next(error);
        }
    });
    return router;
}
export function createAdminSafetyRouter(store, now) {
    const router = Router();
    const admin = [requireAuth(store, now), requireRole("admin")];
    router.get("/moderation/reports", ...admin, async (request, response, next) => {
        try {
            const status = typeof request.query.status === "string"
                ? request.query.status
                : "open";
            const parsed = z
                .enum([
                "open",
                "under_review",
                "action_taken",
                "resolved",
                "dismissed",
            ])
                .safeParse(status);
            if (!parsed.success)
                return response
                    .status(400)
                    .json({ message: "Choose a valid report status." });
            const rows = await Report.find({ status: parsed.data })
                .select("+details +moderatorNotes reporterId reportedUserId targetType targetId reason status resolvedBy resolvedAt createdAt")
                .sort({ createdAt: 1 })
                .limit(200)
                .lean();
            return response.json({
                reports: rows.map((row) => ({
                    id: id(row._id),
                    reporterId: id(row.reporterId),
                    reportedUserId: row.reportedUserId
                        ? id(row.reportedUserId)
                        : undefined,
                    targetType: row.targetType,
                    targetId: id(row.targetId),
                    reason: row.reason,
                    details: row.details,
                    status: row.status,
                    moderatorNotes: row.moderatorNotes,
                    createdAt: row.createdAt,
                })),
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.patch("/moderation/reports/:reportId", ...admin, async (request, response, next) => {
        try {
            const reportId = String(request.params.reportId);
            const input = z
                .object({
                status: z.enum([
                    "under_review",
                    "action_taken",
                    "resolved",
                    "dismissed",
                ]),
                notes: z.string().trim().max(2000).optional(),
            })
                .strict()
                .parse(request.body);
            if (!mongoose.isValidObjectId(reportId))
                return response.status(404).json({ message: "Report not found." });
            const row = await Report.findByIdAndUpdate(reportId, {
                $set: {
                    status: input.status,
                    moderatorNotes: input.notes,
                    ...(input.status === "resolved" || input.status === "dismissed"
                        ? { resolvedBy: request.auth.userId, resolvedAt: new Date() }
                        : {}),
                },
            }, { new: true, runValidators: true })
                .select("reporterId status reason targetType createdAt resolvedAt")
                .lean();
            if (!row)
                return response.status(404).json({ message: "Report not found." });
            await AuditLog.create({
                actorId: request.auth.userId,
                action: `report_${input.status}`,
                entityType: "report",
                entityId: row._id,
            });
            if (row.reporterId)
                void createNotification(String(row.reporterId), "report_update").catch(() => undefined);
            return response.json({
                report: {
                    id: id(row._id),
                    status: row.status,
                    reason: row.reason,
                    targetType: row.targetType,
                    createdAt: row.createdAt,
                    resolvedAt: row.resolvedAt,
                },
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.get("/crisis-resources", ...admin, async (_request, response, next) => {
        try {
            const rows = await CrisisResource.find()
                .sort({ updatedAt: -1 })
                .limit(300)
                .lean();
            return response.json({ resources: rows });
        }
        catch (error) {
            return next(error);
        }
    });
    router.post("/crisis-resources", ...admin, async (request, response, next) => {
        try {
            const input = crisisInput.parse(request.body);
            const row = await CrisisResource.create({
                ...input,
                createdBy: request.auth.userId,
                published: false,
            });
            await AuditLog.create({
                actorId: request.auth.userId,
                action: "crisis_resource_created",
                entityType: "crisis_resource",
                entityId: row._id,
            });
            return response.status(201).json({
                resource: {
                    id: id(row._id),
                    title: row.title,
                    published: row.published,
                },
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.patch("/crisis-resources/:id", ...admin, async (request, response, next) => {
        try {
            const resourceId = String(request.params.id);
            const parsed = crisisInput.partial().safeParse(request.body);
            if (!mongoose.isValidObjectId(resourceId))
                return response
                    .status(404)
                    .json({ message: "Crisis resource not found." });
            if (!parsed.success || !Object.keys(parsed.data).length)
                return response
                    .status(400)
                    .json({ message: "Provide valid resource changes." });
            const row = await CrisisResource.findByIdAndUpdate(resourceId, { $set: parsed.data }, { new: true, runValidators: true })
                .select("title summary content country emergencyNumber serviceType published publishedAt")
                .lean();
            if (!row)
                return response
                    .status(404)
                    .json({ message: "Crisis resource not found." });
            await AuditLog.create({
                actorId: request.auth.userId,
                action: "crisis_resource_updated",
                entityType: "crisis_resource",
                entityId: row._id,
            });
            return response.json({ resource: row });
        }
        catch (error) {
            return next(error);
        }
    });
    router.patch("/crisis-resources/:id/publish", ...admin, async (request, response, next) => {
        try {
            const resourceId = String(request.params.id);
            if (!mongoose.isValidObjectId(resourceId) ||
                typeof request.body?.published !== "boolean")
                return response
                    .status(400)
                    .json({ message: "Provide a valid publish setting." });
            const published = request.body.published;
            const row = await CrisisResource.findByIdAndUpdate(resourceId, {
                $set: {
                    published,
                    publishedAt: published ? new Date() : undefined,
                },
            }, { new: true })
                .select("title published")
                .lean();
            if (!row)
                return response
                    .status(404)
                    .json({ message: "Crisis resource not found." });
            await AuditLog.create({
                actorId: request.auth.userId,
                action: published
                    ? "crisis_resource_published"
                    : "crisis_resource_unpublished",
                entityType: "crisis_resource",
                entityId: row._id,
            });
            return response.json({ resource: row });
        }
        catch (error) {
            return next(error);
        }
    });
    router.delete("/crisis-resources/:id", ...admin, async (request, response, next) => {
        try {
            const resourceId = String(request.params.id);
            if (!mongoose.isValidObjectId(resourceId))
                return response
                    .status(404)
                    .json({ message: "Crisis resource not found." });
            const row = await CrisisResource.findByIdAndDelete(resourceId)
                .select("_id")
                .lean();
            if (!row)
                return response
                    .status(404)
                    .json({ message: "Crisis resource not found." });
            await AuditLog.create({
                actorId: request.auth.userId,
                action: "crisis_resource_deleted",
                entityType: "crisis_resource",
                entityId: row._id,
            });
            return response.status(204).send();
        }
        catch (error) {
            return next(error);
        }
    });
    return router;
}
