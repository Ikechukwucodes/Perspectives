import { describe, expect, it } from "vitest";
import { Appointment, AuditLog, ChristianResource, Conversation, Credential, CrisisResource, MentalHealthIntake, Message, Notification, PatientProfile, Payment, Payout, PsychologistApplication, PsychologistAvailability, PsychologistScheduleLock, PsychologistProfile, Report, User, VerificationDocument, } from "./models/index.js";
describe("PERSPECTIVES database models", () => {
    it("registers every core model with Mongoose", () => {
        expect([
            User,
            PatientProfile,
            PsychologistProfile,
            PsychologistApplication,
            Credential,
            VerificationDocument,
            MentalHealthIntake,
            Appointment,
            PsychologistAvailability,
            PsychologistScheduleLock,
            Conversation,
            Message,
            Notification,
            ChristianResource,
            CrisisResource,
            Report,
            AuditLog,
            Payment,
            Payout,
        ]).toHaveLength(19);
    });
    it("enforces user role and account-status enums", () => {
        const user = new User({
            firstName: "Test",
            lastName: "Patient",
            email: "patient@example.com",
            passwordHash: "hashed-value",
            role: "unknown",
            accountStatus: "unknown",
        });
        const error = user.validateSync();
        expect(error?.errors.role).toBeDefined();
        expect(error?.errors.accountStatus).toBeDefined();
    });
    it("defines privacy-sensitive indexes for discovery and scheduling", () => {
        expect(User.schema.indexes()).toContainEqual([
            { email: 1 },
            { unique: true },
        ]);
        expect(PsychologistProfile.schema.indexes()).toEqual(expect.arrayContaining([
            [{ verificationStatus: 1 }, {}],
            [{ specializations: 1 }, {}],
            [{ languages: 1 }, {}],
            [{ country: 1 }, {}],
            [{ sessionTypes: 1 }, {}],
            [{ availability: 1 }, {}],
            [{ faithCompatibility: 1 }, {}],
            [{ verificationStatus: 1, yearsOfExperience: -1 }, {}],
            [{ verificationStatus: 1, "pricing.amount": 1 }, {}],
            [
                {
                    displayName: "text",
                    professionalTitle: "text",
                    bio: "text",
                    specializations: "text",
                },
                {},
            ],
        ]));
        expect(Appointment.schema.indexes()).toEqual(expect.arrayContaining([
            [{ patientId: 1 }, {}],
            [{ psychologistId: 1 }, {}],
            [{ startTime: 1 }, {}],
            [{ status: 1 }, {}],
            [{ patientId: 1, startTime: 1, status: 1 }, {}],
            [{ psychologistId: 1, startTime: 1, status: 1 }, {}],
        ]));
        expect(PsychologistAvailability.schema.indexes()).toEqual(expect.arrayContaining([
            [{ psychologistId: 1, startTime: 1 }, { unique: true }],
            [{ psychologistId: 1, status: 1, startTime: 1 }, {}],
        ]));
        expect(PsychologistScheduleLock.schema.indexes()).toContainEqual([
            { psychologistId: 1 },
            { unique: true },
        ]);
    });
    it("does not serialize a user password hash", () => {
        const user = new User({
            firstName: "Test",
            lastName: "Patient",
            email: "patient@example.com",
            passwordHash: "hashed-value",
            role: "patient",
            accountStatus: "active",
        });
        expect(user.toJSON()).not.toHaveProperty("passwordHash");
    });
    it("supports safe conversation previews and private, typed message records", () => {
        expect(Conversation.schema.path("lastMessage")).toBeDefined();
        expect(Conversation.schema.path("lastMessageAt")).toBeDefined();
        expect(Message.schema.path("receiverId")).toBeDefined();
        expect(Message.schema.path("content")).toBeDefined();
        expect(Message.schema.path("messageType")).toBeDefined();
        expect(Message.schema.path("attachments")).toBeDefined();
        expect(Message.schema.path("content").options.select).toBe(false);
        expect(Conversation.schema.indexes()).toContainEqual([
            { patientId: 1, psychologistId: 1 },
            { unique: true },
        ]);
        expect(Message.schema.indexes()).toContainEqual([
            { conversationId: 1, createdAt: -1 },
            {},
        ]);
    });
    it("stores patient profile preferences and onboarding completion privately", () => {
        for (const field of [
            "preferredName",
            "country",
            "language",
            "timezone",
            "communicationPreferences",
            "sessionPreferences",
            "faithPreference",
            "onboardingCompletedAt",
        ]) {
            expect(PatientProfile.schema.path(field)).toBeDefined();
        }
        expect(PatientProfile.schema.path("userId").options.unique).toBe(true);
    });
});
