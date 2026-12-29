import { Router } from "express";
import { z } from "zod";
export declare const directoryFiltersSchema: z.ZodObject<{
    search: z.ZodOptional<z.ZodString>;
    specialty: z.ZodOptional<z.ZodString>;
    language: z.ZodOptional<z.ZodString>;
    country: z.ZodOptional<z.ZodString>;
    minExperience: z.ZodOptional<z.ZodCoercedNumber<unknown>>;
    sessionType: z.ZodOptional<z.ZodString>;
    maxPrice: z.ZodOptional<z.ZodCoercedNumber<unknown>>;
    availability: z.ZodOptional<z.ZodString>;
    faithCompatibility: z.ZodOptional<z.ZodString>;
    sort: z.ZodDefault<z.ZodEnum<{
        relevance: "relevance";
        experience_desc: "experience_desc";
        price_asc: "price_asc";
        price_desc: "price_desc";
        newest: "newest";
    }>>;
    page: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
    limit: z.ZodDefault<z.ZodCoercedNumber<unknown>>;
}, z.core.$strip>;
export type DirectoryFilters = z.infer<typeof directoryFiltersSchema>;
export interface VerifiedPsychologistRepository {
    search(filters: DirectoryFilters): Promise<{
        profiles: unknown[];
        total: number;
    }>;
    findPublicById(id: string): Promise<unknown | undefined>;
}
export declare class MongoVerifiedPsychologistRepository implements VerifiedPsychologistRepository {
    search(filters: DirectoryFilters): Promise<{
        profiles: any[];
        total: number;
    }>;
    findPublicById(id: string): Promise<any>;
}
export declare function toPublicPsychologist(value: unknown): {
    id: string | undefined;
    name: string;
    profileImage: string | undefined;
    professionalTitle: unknown;
    verificationStatus: "verified";
    specializations: unknown;
    yearsOfExperience: unknown;
    languages: unknown;
    sessionTypes: unknown;
    pricing: unknown;
    availability: unknown;
    faithCompatibility: unknown;
    country: unknown;
    bio: unknown;
    qualifications: {
        qualification: unknown;
        institution: unknown;
        degree: unknown;
    }[];
} | undefined;
export declare function createPublicPsychologistsRouter(repository?: VerifiedPsychologistRepository): Router;
