import { Router } from "express";
import { requireAuth, requireRole } from "../auth/middleware.js";
import { PsychologistProfile } from "../database/models/index.js";
import mongoose from "mongoose";
import { z } from "zod";
const publicProfileUpdateSchema = z
    .object({
    displayName: z.string().trim().min(2).max(120).optional(),
    profileImage: z
        .string()
        .url()
        .refine((value) => value.startsWith("https://"), "Profile image URL must use HTTPS.")
        .optional(),
    professionalTitle: z.string().trim().min(2).max(120).optional(),
    bio: z.string().trim().max(4000).optional(),
    specializations: z
        .array(z.string().trim().min(1).max(100))
        .max(20)
        .optional(),
    yearsOfExperience: z.number().int().min(0).max(100).optional(),
    languages: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
    sessionTypes: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
    availability: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
    pricing: z
        .object({
        currency: z.string().length(3),
        amount: z.number().min(0).max(100000),
        interval: z.enum(["session", "hour"]),
    })
        .optional(),
    faithCompatibility: z.string().trim().max(1000).optional(),
    country: z.string().trim().length(2).optional(),
})
    .strict()
    .refine((value) => Object.keys(value).length > 0, "Provide at least one profile field to update.");
export class MongoPsychologistProfileRepository {
    async findForOwner(userId) {
        if (!mongoose.isValidObjectId(userId))
            return undefined;
        return PsychologistProfile.findOne({ userId })
            .select("-userId -__v")
            .lean();
    }
    async updateForOwner(userId, input) {
        if (!mongoose.isValidObjectId(userId))
            return undefined;
        return PsychologistProfile.findOneAndUpdate({ userId }, { $set: input }, { new: true, runValidators: true })
            .select("-userId -__v")
            .lean();
    }
}
export function createPsychologistRouter(store, now = () => Date.now(), profiles = new MongoPsychologistProfileRepository()) {
    const router = Router();
    router.get("/me", requireAuth(store, now), requireRole("psychologist"), (request, response) => response.json({
        userId: request.auth.userId,
        role: "psychologist",
    }));
    router.get("/profile", requireAuth(store, now), requireRole("psychologist"), async (request, response, next) => {
        try {
            const profile = await profiles.findForOwner(request.auth.userId);
            if (!profile)
                return response
                    .status(404)
                    .json({ message: "Psychologist profile not found." });
            return response.json({ profile });
        }
        catch (error) {
            return next(error);
        }
    });
    router.patch("/profile", requireAuth(store, now), requireRole("psychologist"), async (request, response, next) => {
        try {
            const input = publicProfileUpdateSchema.parse(request.body);
            const profile = await profiles.updateForOwner(request.auth.userId, input);
            if (!profile)
                return response
                    .status(404)
                    .json({ message: "Psychologist profile not found." });
            return response.json({
                profile,
                message: "Your profile changes were saved.",
            });
        }
        catch (error) {
            return next(error);
        }
    });
    return router;
}
