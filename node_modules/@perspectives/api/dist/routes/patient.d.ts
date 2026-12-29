import { Router } from "express";
import { z } from "zod";
import type { AuthStore } from "../auth/store.js";
import { type PrivateDocumentStorage } from "../services/private-document-storage.js";
declare const intakeSchema: z.ZodObject<{
    mainReason: z.ZodString;
    currentConcerns: z.ZodString;
    emotionalChallenges: z.ZodString;
    relationshipChallenges: z.ZodString;
    workSchoolChallenges: z.ZodString;
    griefLoss: z.ZodString;
    faithRelatedConcerns: z.ZodString;
    previousProfessionalSupport: z.ZodString;
    preferredSupportApproach: z.ZodString;
    additionalInformation: z.ZodString;
    consentVersion: z.ZodString;
}, z.core.$strip>;
export type IntakeAnswers = z.infer<typeof intakeSchema>;
export type IntakeRecord = IntakeAnswers & {
    patientId: string;
};
export interface IntakeRepository {
    findByPatientId(patientId: string): Promise<IntakeRecord | undefined>;
    saveForPatient(patientId: string, input: IntakeAnswers): Promise<IntakeRecord>;
}
export type PatientProfileData = {
    preferredName: string;
    country: string;
    language: string;
    timezone: string;
    communicationPreferences: string;
    sessionPreferences: string;
    faithPreference: string;
    onboardingComplete: boolean;
    profileImageUrl?: string;
};
export type PatientProfileInput = Omit<PatientProfileData, "onboardingComplete"> & {
    completeOnboarding?: boolean;
};
export interface PatientProfileRepository {
    findByPatientId(patientId: string): Promise<PatientProfileData | undefined>;
    saveForPatient(patientId: string, input: PatientProfileInput): Promise<PatientProfileData>;
}
export declare class MongoPatientProfileRepository implements PatientProfileRepository {
    findByPatientId(patientId: string): Promise<PatientProfileData | undefined>;
    saveForPatient(patientId: string, input: PatientProfileInput): Promise<PatientProfileData>;
}
export declare class MongoIntakeRepository implements IntakeRepository {
    findByPatientId(patientId: string): Promise<IntakeRecord | undefined>;
    saveForPatient(patientId: string, input: IntakeAnswers): Promise<IntakeRecord>;
}
export declare function createPatientRouter(store: AuthStore, repository?: IntakeRepository, now?: () => number, profileRepository?: PatientProfileRepository, imageStorage?: PrivateDocumentStorage): Router;
export {};
