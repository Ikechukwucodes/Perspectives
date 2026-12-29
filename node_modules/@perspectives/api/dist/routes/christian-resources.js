import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole, } from "../auth/middleware.js";
import { AuditLog, ChristianResource } from "../database/models/index.js";
export const resourceCategories = [
    "hope",
    "encouragement",
    "grief",
    "anxiety-worry",
    "purpose",
    "relationships",
    "forgiveness",
    "prayer",
    "scripture-reflection",
    "faith",
];
const resourceInput = z
    .object({
    title: z.string().trim().min(3).max(200),
    summary: z.string().trim().min(10).max(1000),
    content: z.string().trim().min(20).max(20000),
    category: z.enum(resourceCategories),
    scriptureReference: z.string().trim().max(200).optional(),
})
    .strict();
const safeFields = "title summary content category scriptureReference published publishedAt createdAt updatedAt";
function serialize(row) {
    return {
        id: String(row._id),
        title: row.title,
        summary: row.summary,
        content: row.content,
        category: row.category,
        scriptureReference: row.scriptureReference,
        published: row.published,
        publishedAt: row.publishedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    };
}
function safeSearch(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
export function createChristianResourcesRouter(store, now) {
    const router = Router();
    router.get("/", async (request, response, next) => {
        try {
            const category = request.query.category
                ? z.enum(resourceCategories).safeParse(request.query.category)
                : undefined;
            if (category && !category.success)
                return response
                    .status(400)
                    .json({ message: "Choose a valid resource category." });
            const search = typeof request.query.search === "string"
                ? request.query.search.trim().slice(0, 100)
                : "";
            const page = Math.max(1, Math.min(10000, Number(request.query.page) || 1));
            const limit = Math.max(1, Math.min(24, Number(request.query.limit) || 12));
            const query = { published: true };
            if (category?.success)
                query.category = category.data;
            if (search) {
                const regex = new RegExp(safeSearch(search), "i");
                query.$or = [{ title: regex }, { summary: regex }, { content: regex }];
            }
            const [rows, total] = await Promise.all([
                ChristianResource.find(query)
                    .select(safeFields)
                    .sort({ publishedAt: -1, _id: 1 })
                    .skip((page - 1) * limit)
                    .limit(limit)
                    .lean(),
                ChristianResource.countDocuments(query),
            ]);
            return response.json({
                resources: rows.map((row) => serialize(row)),
                pagination: { page, limit, total, pages: Math.ceil(total / limit) },
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.get("/:id", async (request, response, next) => {
        try {
            if (!mongoose.isValidObjectId(request.params.id))
                return response.status(404).json({ message: "Resource not found." });
            const row = await ChristianResource.findOne({
                _id: request.params.id,
                published: true,
            })
                .select(safeFields)
                .lean();
            if (!row)
                return response.status(404).json({ message: "Resource not found." });
            return response.json({
                resource: serialize(row),
            });
        }
        catch (error) {
            return next(error);
        }
    });
    const admin = [requireAuth(store, now), requireRole("admin")];
    router.get("/admin/manage", ...admin, async (_request, response, next) => {
        try {
            const rows = await ChristianResource.find()
                .select(safeFields)
                .sort({ updatedAt: -1 })
                .limit(500)
                .lean();
            return response.json({
                resources: rows.map((row) => serialize(row)),
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.post("/admin/manage", ...admin, async (request, response, next) => {
        try {
            const input = resourceInput.parse(request.body);
            const row = await ChristianResource.create({
                ...input,
                createdBy: request.auth.userId,
                published: false,
            });
            await AuditLog.create({
                actorId: request.auth.userId,
                action: "christian_resource_created",
                entityType: "christian_resource",
                entityId: row._id,
            });
            return response
                .status(201)
                .json({ resource: serialize(row.toObject()) });
        }
        catch (error) {
            return next(error);
        }
    });
    router.patch("/admin/manage/:id", ...admin, async (request, response, next) => {
        try {
            if (!mongoose.isValidObjectId(request.params.id))
                return response.status(404).json({ message: "Resource not found." });
            const input = resourceInput.partial().safeParse(request.body);
            if (!input.success || !Object.keys(input.data ?? {}).length)
                return response
                    .status(400)
                    .json({ message: "Provide valid resource changes." });
            const row = await ChristianResource.findByIdAndUpdate(request.params.id, { $set: input.data }, { new: true, runValidators: true })
                .select(safeFields)
                .lean();
            if (!row)
                return response.status(404).json({ message: "Resource not found." });
            await AuditLog.create({
                actorId: request.auth.userId,
                action: "christian_resource_updated",
                entityType: "christian_resource",
                entityId: row._id,
            });
            return response.json({
                resource: serialize(row),
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.patch("/admin/manage/:id/publish", ...admin, async (request, response, next) => {
        try {
            if (!mongoose.isValidObjectId(request.params.id) ||
                typeof request.body?.published !== "boolean")
                return response
                    .status(400)
                    .json({ message: "Provide a valid publish setting." });
            const published = request.body.published;
            const row = await ChristianResource.findByIdAndUpdate(request.params.id, {
                $set: {
                    published,
                    publishedAt: published ? new Date() : undefined,
                },
            }, { new: true, runValidators: true })
                .select(safeFields)
                .lean();
            if (!row)
                return response.status(404).json({ message: "Resource not found." });
            await AuditLog.create({
                actorId: request.auth.userId,
                action: published
                    ? "christian_resource_published"
                    : "christian_resource_unpublished",
                entityType: "christian_resource",
                entityId: row._id,
            });
            return response.json({
                resource: serialize(row),
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.delete("/admin/manage/:id", ...admin, async (request, response, next) => {
        try {
            if (!mongoose.isValidObjectId(request.params.id))
                return response.status(404).json({ message: "Resource not found." });
            const row = await ChristianResource.findByIdAndDelete(request.params.id)
                .select("_id")
                .lean();
            if (!row)
                return response.status(404).json({ message: "Resource not found." });
            await AuditLog.create({
                actorId: request.auth.userId,
                action: "christian_resource_deleted",
                entityType: "christian_resource",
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
