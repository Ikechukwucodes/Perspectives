import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from "../auth/middleware.js";
import type { AuthStore } from "../auth/store.js";
import { createNotification } from "../services/notifications.js";
import {
  AuditLog,
  Credential,
  PsychologistApplication,
  PsychologistProfile,
} from "../database/models/index.js";
import type { VerificationDocumentRepository } from "./verification.js";

export type AdminVerificationStatus =
  | "pending"
  | "under_review"
  | "more_information_required"
  | "verified"
  | "rejected"
  | "suspended";
export type AdminApplication = Record<string, unknown> & {
  id: string;
  psychologistId: string;
  status: AdminVerificationStatus;
};

export interface AdminApplicationRepository {
  list(status?: AdminVerificationStatus): Promise<AdminApplication[]>;
  findById(id: string): Promise<AdminApplication | undefined>;
  listCredentialsForPsychologist?(id: string): Promise<AdminCredential[]>;
  decide(
    id: string,
    status: AdminVerificationStatus,
    adminId: string,
    notes?: string,
    displayName?: string,
  ): Promise<AdminApplication | undefined>;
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

export class MongoAdminApplicationRepository implements AdminApplicationRepository {
  async list(status?: AdminVerificationStatus) {
    const records = await PsychologistApplication.find(status ? { status } : {})
      .select("+verificationDocumentIds")
      .sort({ submittedAt: 1, createdAt: 1 })
      .lean();
    return records.map((record) => this.toSafeRecord(record));
  }

  async findById(id: string) {
    if (!mongoose.isValidObjectId(id)) return undefined;
    const record = await PsychologistApplication.findById(id)
      .select("+verificationDocumentIds")
      .lean();
    return record ? this.toSafeRecord(record) : undefined;
  }

  async listCredentialsForPsychologist(id: string): Promise<AdminCredential[]> {
    if (!mongoose.isValidObjectId(id)) return [];
    const records = await Credential.find({
      psychologistId: new mongoose.Types.ObjectId(id),
    }).lean();
    return records.map((credential) => ({
      id: String(credential._id),
      credentialType: credential.credentialType,
      issuingBody: credential.issuingBody,
      registrationNumber: credential.registrationNumber,
      country: credential.country,
      status: credential.status,
    }));
  }

  async decide(
    id: string,
    status: AdminVerificationStatus,
    adminId: string,
    notes?: string,
    displayName?: string,
  ) {
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(adminId))
      return undefined;
    const record = await PsychologistApplication.findByIdAndUpdate(
      id,
      {
        status,
        reviewedBy: adminId,
        reviewedAt: new Date(),
        ...(notes === undefined ? {} : { reviewNotes: notes }),
      },
      { new: true, runValidators: true },
    )
      .select("+verificationDocumentIds")
      .lean();
    if (!record) return undefined;

    const profileStatus = status;
    const profileFields =
      status === "verified"
        ? {
            ...(displayName ? { displayName } : {}),
            professionalTitle: record.professionalTitle,
            bio: record.biography,
            qualifications: record.qualifications,
            specializations: record.specializations,
            yearsOfExperience: record.yearsOfExperience,
            languages: record.languages,
            sessionTypes: record.sessionTypes,
            availability: record.availabilityPreferences,
            country: record.country,
            pricing: record.pricing,
            faithCompatibility: record.faithCompatibility,
            verificationStatus: profileStatus,
          }
        : { verificationStatus: profileStatus };
    await PsychologistProfile.findOneAndUpdate(
      { userId: record.psychologistId },
      { $set: profileFields },
      {
        upsert: status === "verified",
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );
    return this.toSafeRecord(record);
  }

  private toSafeRecord(record: Record<string, unknown>): AdminApplication {
    const fields = { ...record };
    const _id = fields._id;
    delete fields._id;
    delete fields.__v;
    return {
      ...fields,
      id: String(_id),
      psychologistId: String(record.psychologistId),
      status: record.status,
    } as AdminApplication;
  }
}

export class MongoAdminAuditLogRepository implements AdminAuditLogRepository {
  async create(entry: {
    actorId: string;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Record<string, unknown>;
  }) {
    return AuditLog.create({
      ...entry,
      actorId: new mongoose.Types.ObjectId(entry.actorId),
      entityId: new mongoose.Types.ObjectId(entry.entityId),
    });
  }
  async list() {
    const records = await AuditLog.find()
      .select("actorId action entityType entityId createdAt")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return records.map(
      ({ _id, actorId, action, entityType, entityId, createdAt }) => ({
        id: String(_id),
        actorId: String(actorId),
        action,
        entityType,
        entityId: String(entityId),
        createdAt,
      }),
    );
  }
}

const statuses = z.enum([
  "pending",
  "under_review",
  "more_information_required",
  "verified",
  "rejected",
  "suspended",
]);
const actions = z.enum([
  "approve",
  "reject",
  "suspend",
  "request-information",
  "start-review",
]);
const actionStatus: Record<z.infer<typeof actions>, AdminVerificationStatus> = {
  approve: "verified",
  reject: "rejected",
  suspend: "suspended",
  "request-information": "more_information_required",
  "start-review": "under_review",
};
const notesBody = z
  .object({ notes: z.string().trim().max(2000).optional() })
  .strict();

function completeness(application: AdminApplication, documentCount: number) {
  const required: Array<[string, unknown]> = [
    ["Professional title", application.professionalTitle],
    ["Qualifications", application.qualifications],
    ["Specializations", application.specializations],
    ["Experience", application.yearsOfExperience],
    ["Languages", application.languages],
    ["Biography", application.biography],
    ["License number", application.licenseNumber],
    ["Licensing organization", application.licensingOrganization],
    ["Country", application.country],
    ["Session types", application.sessionTypes],
    ["Pricing", application.pricing],
    ["Availability", application.availabilityPreferences],
    ["Faith compatibility", application.faithCompatibility],
    ["Faith integration approach", application.faithIntegrationApproach],
  ];
  const missingFields = required
    .filter(
      ([, value]) =>
        value === undefined ||
        value === null ||
        value === "" ||
        (Array.isArray(value) && !value.length),
    )
    .map(([name]) => name);
  if (!documentCount) missingFields.push("Verification documents");
  return { complete: missingFields.length === 0, missingFields };
}

export function createAdminVerificationManagementRouter(
  store: AuthStore,
  applications: AdminApplicationRepository = new MongoAdminApplicationRepository(),
  audits: AdminAuditLogRepository = new MongoAdminAuditLogRepository(),
  documents?: VerificationDocumentRepository,
  now: () => number = () => Date.now(),
) {
  const router = Router();
  const adminOnly = [requireAuth(store, now), requireRole("admin")];

  router.get("/dashboard", ...adminOnly, async (_request, response, next) => {
    try {
      const all = await applications.list();
      const counts = Object.fromEntries(
        statuses.options.map((status) => [
          status,
          all.filter((app) => app.status === status).length,
        ]),
      );
      return response.json({ counts, totalApplications: all.length });
    } catch (error) {
      return next(error);
    }
  });

  router.get(
    "/psychologists",
    ...adminOnly,
    async (_request, response, next) => {
      try {
        return response.json({ psychologists: await applications.list() });
      } catch (error) {
        return next(error);
      }
    },
  );

  router.get("/verification", ...adminOnly, async (request, response, next) => {
    try {
      const parsed =
        request.query.status === undefined
          ? undefined
          : statuses.safeParse(request.query.status);
      if (parsed && !parsed.success)
        return response
          .status(400)
          .json({ message: "Invalid verification status." });
      const items = await applications.list(
        parsed?.success ? parsed.data : undefined,
      );
      return response.json({ applications: items });
    } catch (error) {
      return next(error);
    }
  });

  router.get(
    "/verification/:applicationId",
    ...adminOnly,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const application = await applications.findById(
          String(request.params.applicationId),
        );
        if (!application)
          return response
            .status(404)
            .json({ message: "Application not found." });
        const submitted = documents
          ? await documents.listForPsychologist(application.psychologistId)
          : [];
        const user = store.findUserById(application.psychologistId);
        const psychologist = user
          ? { id: user.id, name: user.name, email: user.email, role: user.role }
          : undefined;
        const credentials = await applications.listCredentialsForPsychologist?.(
          application.psychologistId,
        );
        await audits.create({
          actorId: request.auth!.userId,
          action: "psychologist_application_viewed",
          entityType: "psychologist_application",
          entityId: application.id,
        });
        return response.json({
          application: {
            ...application,
            completeness: completeness(application, submitted.length),
          },
          psychologist,
          credentials: credentials ?? [],
          documents: submitted.map((document) => {
            const safeDocument = { ...document };
            delete safeDocument.storageKey;
            return safeDocument;
          }),
        });
      } catch (error) {
        return next(error);
      }
    },
  );

  router.patch(
    "/verification/:applicationId/:action",
    ...adminOnly,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const action = actions.safeParse(request.params.action);
        const body = notesBody.safeParse(request.body ?? {});
        if (!action.success || !body.success)
          return response
            .status(400)
            .json({ message: "Invalid verification decision." });
        const id = String(request.params.applicationId);
        if (action.data === "approve") {
          const current = await applications.findById(id);
          if (!current)
            return response
              .status(404)
              .json({ message: "Application not found." });
          const submitted = documents
            ? await documents.listForPsychologist(current.psychologistId)
            : [];
          const check = completeness(current, submitted.length);
          if (!check.complete)
            return response.status(409).json({
              message: "The application is incomplete and cannot be approved.",
              missingFields: check.missingFields,
            });
        }
        const applicant = await applications.findById(id);
        const application = await applications.decide(
          id,
          actionStatus[action.data],
          request.auth!.userId,
          body.data.notes,
          applicant
            ? store.findUserById(applicant.psychologistId)?.name
            : undefined,
        );
        if (!application)
          return response
            .status(404)
            .json({ message: "Application not found." });
        await audits.create({
          actorId: request.auth!.userId,
          action: `psychologist_application_${action.data.replaceAll("-", "_")}`,
          entityType: "psychologist_application",
          entityId: id,
          metadata: { status: application.status },
        });
        if (
          applicant &&
          action.data !== "suspend" &&
          action.data !== "start-review"
        ) {
          const event =
            action.data === "approve"
              ? "psychologist_approved"
              : action.data === "reject"
                ? "psychologist_rejected"
                : "more_information_requested";
          void createNotification(applicant.psychologistId, event).catch(
            () => undefined,
          );
        }
        return response.json({ application });
      } catch (error) {
        return next(error);
      }
    },
  );

  router.get("/audit-logs", ...adminOnly, async (_request, response, next) => {
    try {
      return response.json({ auditLogs: await audits.list() });
    } catch (error) {
      return next(error);
    }
  });
  return router;
}
