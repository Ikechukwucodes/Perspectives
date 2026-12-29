import type { AuthStore } from "../auth/store.js";
import type { VerificationDocumentRepository } from "./verification.js";
export type AdminVerificationStatus = "pending" | "under_review" | "more_information_required" | "verified" | "rejected" | "suspended";
export type AdminApplication = Record<string, unknown> & {
    id: string;
    psychologistId: string;
    status: AdminVerificationStatus;
};
export interface AdminApplicationRepository {
    list(status?: AdminVerificationStatus): Promise<AdminApplication[]>;
    findById(id: string): Promise<AdminApplication | undefined>;
    listCredentialsForPsychologist?(id: string): Promise<AdminCredential[]>;
    decide(id: string, status: AdminVerificationStatus, adminId: string, notes?: string, displayName?: string): Promise<AdminApplication | undefined>;
}
export interface AdminAuditLogRepository {
    create(entry: {
        actorId: string;
        action: string;
        entityType: string;
        entityId: string;
        metadata?: Record<string, unknown>;
    }): Promise<unknown>;
    list(): Promise<Array<Record<string, unknown>>>;
}
export type AdminCredential = {
    id: string;
    credentialType: string;
    issuingBody?: string;
    registrationNumber?: string;
    country?: string;
    status: string;
};
export declare class MongoAdminApplicationRepository implements AdminApplicationRepository {
    list(status?: AdminVerificationStatus): Promise<AdminApplication[]>;
    findById(id: string): Promise<AdminApplication | undefined>;
    listCredentialsForPsychologist(id: string): Promise<AdminCredential[]>;
    decide(id: string, status: AdminVerificationStatus, adminId: string, notes?: string, displayName?: string): Promise<AdminApplication | undefined>;
    private toSafeRecord;
}
export declare class MongoAdminAuditLogRepository implements AdminAuditLogRepository {
    create(entry: {
        actorId: string;
        action: string;
        entityType: string;
        entityId: string;
        metadata?: Record<string, unknown>;
    }): Promise<any>;
    list(): Promise<{
        id: string;
        actorId: string;
        action: any;
        entityType: any;
        entityId: string;
        createdAt: any;
    }[]>;
}
export declare function createAdminVerificationManagementRouter(store: AuthStore, applications?: AdminApplicationRepository, audits?: AdminAuditLogRepository, documents?: VerificationDocumentRepository, now?: () => number): import("express-serve-static-core").Router;
