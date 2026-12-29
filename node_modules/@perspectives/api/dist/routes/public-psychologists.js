import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import { PsychologistProfile } from "../database/models/index.js";
export const directoryFiltersSchema = z.object({
    search: z.string().trim().max(100).optional(),
    specialty: z.string().trim().max(100).optional(),
    language: z.string().trim().max(80).optional(),
    country: z.string().trim().length(2).optional(),
    minExperience: z.coerce.number().int().min(0).max(100).optional(),
    sessionType: z.string().trim().max(80).optional(),
    maxPrice: z.coerce.number().min(0).max(100000).optional(),
    availability: z.string().trim().max(100).optional(),
    faithCompatibility: z.string().trim().max(100).optional(),
    sort: z
        .enum(["relevance", "experience_desc", "price_asc", "price_desc", "newest"])
        .default("relevance"),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
});
const publicFields = "displayName profileImage professionalTitle bio qualifications specializations yearsOfExperience languages sessionTypes availability pricing faithCompatibility country verificationStatus createdAt";
export class MongoVerifiedPsychologistRepository {
    async search(filters) {
        const query = { verificationStatus: "verified" };
        if (filters.search)
            query.$text = { $search: filters.search };
        if (filters.specialty)
            query.specializations = filters.specialty;
        if (filters.language)
            query.languages = filters.language;
        if (filters.country)
            query.country = filters.country.toUpperCase();
        if (filters.minExperience !== undefined)
            query.yearsOfExperience = { $gte: filters.minExperience };
        if (filters.sessionType)
            query.sessionTypes = filters.sessionType;
        if (filters.availability)
            query.availability = filters.availability;
        if (filters.faithCompatibility)
            query.faithCompatibility = filters.faithCompatibility;
        if (filters.maxPrice !== undefined)
            query["pricing.amount"] = { $lte: filters.maxPrice };
        const sortBy = filters.sort === "experience_desc"
            ? { yearsOfExperience: -1, _id: 1 }
            : filters.sort === "price_asc"
                ? { "pricing.amount": 1, _id: 1 }
                : filters.sort === "price_desc"
                    ? { "pricing.amount": -1, _id: 1 }
                    : { createdAt: -1, _id: 1 };
        const skip = (filters.page - 1) * filters.limit;
        const profileQuery = PsychologistProfile.find(query).select(publicFields);
        const sortedQuery = filters.sort === "relevance" && filters.search
            ? profileQuery.sort({ score: { $meta: "textScore" } })
            : profileQuery.sort(sortBy);
        const [profiles, total] = await Promise.all([
            sortedQuery.skip(skip).limit(filters.limit).lean(),
            PsychologistProfile.countDocuments(query),
        ]);
        return { profiles, total };
    }
    async findPublicById(id) {
        if (!mongoose.isValidObjectId(id))
            return undefined;
        return PsychologistProfile.findOne({
            _id: id,
            verificationStatus: "verified",
        })
            .select(publicFields)
            .lean();
    }
}
export function toPublicPsychologist(value) {
    if (!value || typeof value !== "object")
        return undefined;
    const profile = value;
    if (profile.verificationStatus !== "verified")
        return undefined;
    const id = profile.id ?? profile._id;
    return {
        id: id === undefined ? undefined : String(id),
        name: typeof profile.displayName === "string"
            ? profile.displayName
            : "Psychologist",
        profileImage: typeof profile.profileImage === "string" &&
            profile.profileImage.startsWith("https://")
            ? profile.profileImage
            : undefined,
        professionalTitle: profile.professionalTitle,
        verificationStatus: "verified",
        specializations: profile.specializations,
        yearsOfExperience: profile.yearsOfExperience,
        languages: profile.languages,
        sessionTypes: profile.sessionTypes,
        pricing: profile.pricing,
        availability: profile.availability,
        faithCompatibility: profile.faithCompatibility,
        country: profile.country,
        bio: profile.bio,
        qualifications: Array.isArray(profile.qualifications)
            ? profile.qualifications.map((item) => {
                const qualification = item;
                return {
                    qualification: qualification.qualification,
                    institution: qualification.institution,
                    degree: qualification.degree,
                };
            })
            : [],
    };
}
export function createPublicPsychologistsRouter(repository = new MongoVerifiedPsychologistRepository()) {
    const router = Router();
    const discover = async (filtersInput, response, next) => {
        try {
            const parsed = directoryFiltersSchema.safeParse(filtersInput);
            if (!parsed.success)
                return response
                    .status(400)
                    .json({ message: "Invalid search or filter value." });
            const { profiles, total } = await repository.search(parsed.data);
            const psychologists = profiles
                .map(toPublicPsychologist)
                .filter((profile) => profile !== undefined);
            return response.json({
                psychologists,
                pagination: {
                    page: parsed.data.page,
                    limit: parsed.data.limit,
                    total,
                    pages: Math.ceil(total / parsed.data.limit),
                },
            });
        }
        catch (error) {
            return next(error);
        }
    };
    router.get("/discovery", (_request, response, next) => discover({}, response, next));
    // POST keeps potentially sensitive support-related search terms out of URLs, browser history and access logs.
    router.post("/discovery", (request, response, next) => discover(request.body, response, next));
    router.get("/:profileId", async (request, response, next) => {
        try {
            const profile = await repository.findPublicById(String(request.params.profileId));
            const psychologist = toPublicPsychologist(profile);
            if (!psychologist)
                return response
                    .status(404)
                    .json({ message: "Psychologist profile not found." });
            return response.json({ psychologist });
        }
        catch (error) {
            return next(error);
        }
    });
    return router;
}
