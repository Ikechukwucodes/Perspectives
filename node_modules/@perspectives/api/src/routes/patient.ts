import mongoose from "mongoose";
import formidable from "formidable";
import { readFile, rm } from "node:fs/promises";
import { Router, type NextFunction, type Response } from "express";
import { z } from "zod";
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from "../auth/middleware.js";
import type { AuthStore } from "../auth/store.js";
import {
  MentalHealthIntake,
  PatientProfile,
} from "../database/models/index.js";
import {
  LocalPrivateDocumentStorage,
  type PrivateDocumentStorage,
} from "../services/private-document-storage.js";
import {
  patientSetupProgress,
  requirePatientIntake,
  requirePatientOnboarding,
} from "../middleware/patient-setup.js";

const text = z.string().trim().max(5000);
const intakeSchema = z.object({
  mainReason: text,
  currentConcerns: text,
  emotionalChallenges: text,
  relationshipChallenges: text,
  workSchoolChallenges: text,
  griefLoss: text,
  faithRelatedConcerns: text,
  previousProfessionalSupport: text,
  preferredSupportApproach: text,
  additionalInformation: text,
  consentVersion: z.string().trim().min(1).max(40),
});

export type IntakeAnswers = z.infer<typeof intakeSchema>;
export type IntakeRecord = IntakeAnswers & { patientId: string };

export interface IntakeRepository {
  findByPatientId(patientId: string): Promise<IntakeRecord | undefined>;
  saveForPatient(
    patientId: string,
    input: IntakeAnswers,
  ): Promise<IntakeRecord>;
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

export type PatientProfileInput = Omit<
  PatientProfileData,
  "onboardingComplete"
> & { completeOnboarding?: boolean };

export interface PatientProfileRepository {
  findByPatientId(patientId: string): Promise<PatientProfileData | undefined>;
  saveForPatient(
    patientId: string,
    input: PatientProfileInput,
  ): Promise<PatientProfileData>;
}

const emptyPatientProfile: PatientProfileData = {
  preferredName: "",
  country: "",
  language: "",
  timezone: "",
  communicationPreferences: "",
  sessionPreferences: "",
  faithPreference: "",
  onboardingComplete: false,
};

const patientProfileUpdateSchema = z
  .object({
    preferredName: z.string().trim().max(80).optional(),
    country: z.string().trim().max(100).optional(),
    language: z.string().trim().max(80).optional(),
    timezone: z.string().trim().max(80).optional(),
    communicationPreferences: z.string().trim().max(500).optional(),
    sessionPreferences: z.string().trim().max(500).optional(),
    faithPreference: z.string().trim().max(500).optional(),
    completeOnboarding: z.boolean().optional(),
  })
  .strict()
  .refine((input) => Object.keys(input).length > 0);

function profileFromDocument(row: Record<string, unknown>): PatientProfileData {
  return {
    preferredName: String(row.preferredName ?? ""),
    country: String(row.country ?? ""),
    language: String(row.language ?? ""),
    timezone: String(row.timezone ?? ""),
    communicationPreferences: String(row.communicationPreferences ?? ""),
    sessionPreferences: String(row.sessionPreferences ?? ""),
    faithPreference: String(row.faithPreference ?? ""),
    onboardingComplete: Boolean(row.onboardingCompletedAt),
    ...(row.profileImageStorageKey
      ? { profileImageUrl: "/api/patient/profile/photo" }
      : {}),
  };
}

export class MongoPatientProfileRepository implements PatientProfileRepository {
  async findByPatientId(
    patientId: string,
  ): Promise<PatientProfileData | undefined> {
    const record = await PatientProfile.findOne({
      userId: patientObjectId(patientId),
    })
      .select(
        "preferredName country language timezone communicationPreferences sessionPreferences faithPreference onboardingCompletedAt +profileImageStorageKey",
      )
      .lean();
    return record
      ? profileFromDocument(record as Record<string, unknown>)
      : undefined;
  }

  async saveForPatient(
    patientId: string,
    input: PatientProfileInput,
  ): Promise<PatientProfileData> {
    const { completeOnboarding, ...fields } = input;
    const update: Record<string, unknown> = { ...fields };
    if (completeOnboarding) update.onboardingCompletedAt = new Date();
    const record = await PatientProfile.findOneAndUpdate(
      { userId: patientObjectId(patientId) },
      {
        $set: update,
        $setOnInsert: { userId: patientObjectId(patientId) },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    )
      .select(
        "preferredName country language timezone communicationPreferences sessionPreferences faithPreference onboardingCompletedAt +profileImageStorageKey",
      )
      .lean();
    if (!record) throw new Error("Unable to save patient profile.");
    return profileFromDocument(record as Record<string, unknown>);
  }
}

function patientObjectId(patientId: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(patientId);
}

export class MongoIntakeRepository implements IntakeRepository {
  async findByPatientId(patientId: string): Promise<IntakeRecord | undefined> {
    const record = await MentalHealthIntake.findOne({
      patientId: patientObjectId(patientId),
    })
      .select("+responses")
      .lean();
    if (!record) return undefined;
    return {
      patientId,
      ...(record.responses as IntakeAnswers),
      consentVersion: record.consentVersion,
    };
  }

  async saveForPatient(
    patientId: string,
    input: IntakeAnswers,
  ): Promise<IntakeRecord> {
    await MentalHealthIntake.findOneAndUpdate(
      { patientId: patientObjectId(patientId) },
      {
        patientId: patientObjectId(patientId),
        responses: input,
        consentVersion: input.consentVersion,
        completedAt: new Date(),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    return { patientId, ...input };
  }
}

export function createPatientRouter(
  store: AuthStore,
  repository: IntakeRepository = new MongoIntakeRepository(),
  now: () => number = () => Date.now(),
  profileRepository: PatientProfileRepository = new MongoPatientProfileRepository(),
  imageStorage: PrivateDocumentStorage = new LocalPrivateDocumentStorage(),
): Router {
  const router = Router();
  const patientOnly = [requireAuth(store, now), requireRole("patient")];

  const readProfile = async (
    request: AuthenticatedRequest,
    response: Response,
    next: NextFunction,
  ) => {
    try {
      const profile = await profileRepository.findByPatientId(
        request.auth!.userId,
      );
      return response.json({ profile: profile ?? emptyPatientProfile });
    } catch (error) {
      return next(error);
    }
  };

  const saveProfile = async (
    request: AuthenticatedRequest,
    response: Response,
    next: NextFunction,
    completeOnboarding = false,
  ) => {
    try {
      const parsed = patientProfileUpdateSchema.parse(request.body);
      const patientId = request.auth!.userId;
      const existing =
        (await profileRepository.findByPatientId(patientId)) ??
        emptyPatientProfile;
      const profile = await profileRepository.saveForPatient(patientId, {
        preferredName: parsed.preferredName ?? existing.preferredName,
        country: parsed.country ?? existing.country,
        language: parsed.language ?? existing.language,
        timezone: parsed.timezone ?? existing.timezone,
        communicationPreferences:
          parsed.communicationPreferences ?? existing.communicationPreferences,
        sessionPreferences:
          parsed.sessionPreferences ?? existing.sessionPreferences,
        faithPreference: parsed.faithPreference ?? existing.faithPreference,
        completeOnboarding:
          completeOnboarding ||
          parsed.completeOnboarding ||
          existing.onboardingComplete,
      });
      return response.json({ profile });
    } catch (error) {
      return next(error);
    }
  };

  router.get("/profile", ...patientOnly, readProfile);
  router.get(
    "/progress",
    ...patientOnly,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        return response.json(await patientSetupProgress(request.auth!.userId));
      } catch (error) {
        return next(error);
      }
    },
  );
  router.get("/settings", ...patientOnly, requirePatientIntake(), readProfile);
  router.put("/profile", ...patientOnly, (request, response, next) =>
    saveProfile(request, response, next),
  );
  router.put(
    "/settings",
    ...patientOnly,
    requirePatientIntake(),
    (request, response, next) => saveProfile(request, response, next),
  );
  router.post(
    "/onboarding/complete",
    ...patientOnly,
    (request, response, next) => saveProfile(request, response, next, true),
  );

  router.post(
    "/profile/photo",
    ...patientOnly,
    async (request: AuthenticatedRequest, response, next) => {
      let tempPath = "";
      try {
        const form = formidable({
          maxFileSize: 5 * 1024 * 1024,
          maxFiles: 1,
          keepExtensions: false,
          uploadDir: process.env.TEMP,
        });
        const photo = await new Promise<
          { filepath: string; mimetype: string | null } | undefined
        >((resolve, reject) => {
          form.parse(request, (error, _fields, files) => {
            if (error) return reject(error);
            const value = (
              files as Record<
                string,
                | { filepath: string; mimetype: string | null }
                | Array<{ filepath: string; mimetype: string | null }>
                | undefined
              >
            ).photo;
            resolve(Array.isArray(value) ? value[0] : value);
          });
        });
        if (!photo)
          return response
            .status(400)
            .json({ message: "Choose a JPEG, PNG or WebP image under 5 MB." });
        tempPath = photo.filepath;
        const buffer = await readFile(tempPath);
        const mimeType =
          buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
            ? "image/jpeg"
            : buffer
                  .subarray(0, 8)
                  .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
              ? "image/png"
              : buffer.subarray(0, 4).toString() === "RIFF" &&
                  buffer.subarray(8, 12).toString() === "WEBP"
                ? "image/webp"
                : "";
        if (!mimeType || photo.mimetype !== mimeType)
          return response
            .status(400)
            .json({
              message: "The file must be a valid JPEG, PNG or WebP image.",
            });
        const extension =
          mimeType === "image/jpeg"
            ? ".jpg"
            : mimeType === "image/png"
              ? ".png"
              : ".webp";
        const stored = await imageStorage.save({ buffer, extension });
        const userId = patientObjectId(request.auth!.userId);
        const previous = await PatientProfile.findOne({ userId })
          .select("+profileImageStorageKey")
          .lean();
        await PatientProfile.findOneAndUpdate(
          { userId },
          {
            $set: {
              profileImageStorageKey: stored.storageKey,
              profileImageMimeType: mimeType,
            },
            $setOnInsert: { userId },
          },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        );
        if (previous?.profileImageStorageKey && imageStorage.delete)
          await imageStorage.delete(String(previous.profileImageStorageKey));
        return response
          .status(201)
          .json({ profileImageUrl: "/api/patient/profile/photo" });
      } catch (error) {
        if (
          error instanceof Error &&
          /maxFileSize|max file size/i.test(error.message)
        )
          return response
            .status(400)
            .json({ message: "Profile photos must be 5 MB or smaller." });
        return next(error);
      } finally {
        if (tempPath)
          await rm(tempPath, { force: true }).catch(() => undefined);
      }
    },
  );

  router.get(
    "/profile/photo",
    ...patientOnly,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const row = await PatientProfile.findOne({
          userId: patientObjectId(request.auth!.userId),
        })
          .select("+profileImageStorageKey +profileImageMimeType")
          .lean();
        if (!row?.profileImageStorageKey || !row.profileImageMimeType)
          return response.status(404).end();
        const image = await imageStorage.read(
          String(row.profileImageStorageKey),
        );
        response.setHeader("Content-Type", String(row.profileImageMimeType));
        response.setHeader("Cache-Control", "private, no-store");
        response.setHeader("X-Content-Type-Options", "nosniff");
        return response.send(image);
      } catch (error) {
        return next(error);
      }
    },
  );

  router.delete(
    "/profile/photo",
    ...patientOnly,
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const userId = patientObjectId(request.auth!.userId);
        const row = await PatientProfile.findOneAndUpdate(
          { userId },
          { $unset: { profileImageStorageKey: 1, profileImageMimeType: 1 } },
          { new: false },
        )
          .select("+profileImageStorageKey")
          .lean();
        if (row?.profileImageStorageKey && imageStorage.delete)
          await imageStorage.delete(String(row.profileImageStorageKey));
        return response.status(204).send();
      } catch (error) {
        return next(error);
      }
    },
  );

  router.get(
    "/intake",
    ...patientOnly,
    requirePatientOnboarding(),
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const intake = await repository.findByPatientId(request.auth!.userId);
        if (!intake)
          return response.status(404).json({ message: "Intake not found." });
        return response.json({ intake });
      } catch (error) {
        return next(error);
      }
    },
  );

  router.post(
    "/intake",
    ...patientOnly,
    requirePatientOnboarding(),
    async (request: AuthenticatedRequest, response, next) => {
      try {
        const intake = await repository.saveForPatient(
          request.auth!.userId,
          intakeSchema.parse(request.body),
        );
        return response.status(201).json({ intake });
      } catch (error) {
        return next(error);
      }
    },
  );

  return router;
}
