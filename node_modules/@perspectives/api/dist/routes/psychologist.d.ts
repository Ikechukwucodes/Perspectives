import { Router } from "express";
import type { AuthStore } from "../auth/store.js";
import { z } from "zod";
declare const publicProfileUpdateSchema: z.ZodObject<{
    displayName: z.ZodOptional<z.ZodString>;
    profileImage: z.ZodOptional<z.ZodString>;
    professionalTitle: z.ZodOptional<z.ZodString>;
    bio: z.ZodOptional<z.ZodString>;
    specializations: z.ZodOptional<z.ZodArray<z.ZodString>>;
    yearsOfExperience: z.ZodOptional<z.ZodNumber>;
    languages: z.ZodOptional<z.ZodArray<z.ZodString>>;
    sessionTypes: z.ZodOptional<z.ZodArray<z.ZodString>>;
    availability: z.ZodOptional<z.ZodArray<z.ZodString>>;
    pricing: z.ZodOptional<z.ZodObject<{
        currency: z.ZodString;
        amount: z.ZodNumber;
        interval: z.ZodEnum<{
            session: "session";
            hour: "hour";
        }>;
    }, z.core.$strip>>;
    faithCompatibility: z.ZodOptional<z.ZodString>;
    country: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
export type PublicProfileUpdate = z.infer<typeof publicProfileUpdateSchema>;
export type PsychologistProfileRepository = {
    findForOwner(userId: string): Promise<unknown | undefined>;
    updateForOwner(userId: string, input: PublicProfileUpdate): Promise<unknown | undefined>;
};
export declare class MongoPsychologistProfileRepository implements PsychologistProfileRepository {
    findForOwner(userId: string): Promise<any>;
    updateForOwner(userId: string, input: PublicProfileUpdate): Promise<any>;
}
export declare function createPsychologistRouter(store: AuthStore, now?: () => number, profiles?: PsychologistProfileRepository): Router;
export {};
