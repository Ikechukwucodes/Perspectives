import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
const patient = {
    firstName: "Jordan",
    lastName: "Lee",
    email: "jordan@example.com",
    password: "StrongPass!123",
    confirmPassword: "StrongPass!123",
    dateOfBirth: "1992-03-14",
    country: "US",
    timezone: "America/New_York",
    termsConsent: true,
    privacyConsent: true,
    faithPreference: "optional",
};
class TestIntakeRepository {
    records = new Map();
    async findByPatientId(patientId) {
        return this.records.get(patientId);
    }
    async saveForPatient(patientId, input) {
        const record = { patientId, ...input };
        this.records.set(patientId, record);
        return record;
    }
}
class TestPatientProfileRepository {
    records = new Map();
    async findByPatientId(patientId) {
        return this.records.get(patientId);
    }
    async saveForPatient(patientId, input) {
        const record = {
            preferredName: input.preferredName,
            country: input.country,
            language: input.language,
            timezone: input.timezone,
            communicationPreferences: input.communicationPreferences,
            sessionPreferences: input.sessionPreferences,
            faithPreference: input.faithPreference,
            onboardingComplete: input.completeOnboarding ??
                this.records.get(patientId)?.onboardingComplete ??
                false,
        };
        this.records.set(patientId, record);
        return record;
    }
}
const intake = {
    mainReason: "I want support with a life transition.",
    currentConcerns: "Feeling overwhelmed.",
    emotionalChallenges: "Stress and uncertainty.",
    relationshipChallenges: "None to share.",
    workSchoolChallenges: "Balancing responsibilities.",
    griefLoss: "None to share.",
    faithRelatedConcerns: "Optional to discuss.",
    previousProfessionalSupport: "No.",
    preferredSupportApproach: "Reflective conversation.",
    additionalInformation: "I will share more when ready.",
    consentVersion: "2026-01",
};
describe("patient onboarding API", () => {
    it("saves and loads profile preferences only for the authenticated patient", async () => {
        const profileRepository = new TestPatientProfileRepository();
        const app = createApp({ patientProfileRepository: profileRepository });
        const patientA = request.agent(app);
        const patientB = request.agent(app);
        await patientA.post("/api/auth/register/patient").send(patient);
        await patientB
            .post("/api/auth/register/patient")
            .send({ ...patient, email: "casey@example.com" });
        const saved = await patientA.put("/api/patient/profile").send({
            preferredName: "Jordan",
            country: "NG",
            language: "English",
            timezone: "Africa/Lagos",
            communicationPreferences: "Secure messages",
            sessionPreferences: "Online sessions",
            faithPreference: "Optional to discuss",
        });
        const loaded = await patientA.get("/api/patient/settings");
        const otherPatient = await patientB.get("/api/patient/profile");
        expect(saved.status).toBe(200);
        expect(loaded.body.profile).toMatchObject({
            preferredName: "Jordan",
            faithPreference: "Optional to discuss",
        });
        expect(loaded.body.profile).not.toHaveProperty("userId");
        expect(otherPatient.status).toBe(200);
        expect(otherPatient.body.profile.preferredName).toBe("");
        expect(otherPatient.body.profile.preferredName).not.toBe("Jordan");
    });
    it("rejects profile changes from non-patients and ignores forged ownership", async () => {
        const profileRepository = new TestPatientProfileRepository();
        const app = createApp({ patientProfileRepository: profileRepository });
        const patientAgent = request.agent(app);
        const psychologistAgent = request.agent(app);
        await patientAgent.post("/api/auth/register/patient").send(patient);
        await psychologistAgent.post("/api/auth/register/psychologist").send({
            name: "Dr. Casey Lee",
            email: "casey-psych@example.com",
            password: "StrongPass!123",
            confirmPassword: "StrongPass!123",
            professionalTitle: "Clinical Psychologist",
            country: "US",
            licenseInformation: "LIC-12345",
            specializations: ["Anxiety"],
            yearsOfExperience: 8,
            faithCompatibility: "open-to-discussion",
            termsConsent: true,
            privacyConsent: true,
            verificationAgreement: true,
        });
        const forged = await patientAgent
            .put("/api/patient/profile")
            .send({ preferredName: "Jordan", userId: "another-user" });
        const psychologistWrite = await psychologistAgent
            .put("/api/patient/profile")
            .send({ preferredName: "Not a patient" });
        expect(forged.status).toBe(400);
        expect(psychologistWrite.status).toBe(403);
    });
    it("marks onboarding complete through its patient-only endpoint", async () => {
        const profileRepository = new TestPatientProfileRepository();
        const app = createApp({ patientProfileRepository: profileRepository });
        const agent = request.agent(app);
        await agent.post("/api/auth/register/patient").send(patient);
        const response = await agent
            .post("/api/patient/onboarding/complete")
            .send({ preferredName: "Jordan" });
        expect(response.status).toBe(200);
        expect(response.body.profile).toMatchObject({
            preferredName: "Jordan",
            onboardingComplete: true,
        });
    });
    it("stores and returns intake only for the authenticated patient", async () => {
        const repository = new TestIntakeRepository();
        const app = createApp({ patientRepository: repository });
        const agent = request.agent(app);
        await agent.post("/api/auth/register/patient").send(patient);
        const saved = await agent.post("/api/patient/intake").send(intake);
        const loaded = await agent.get("/api/patient/intake");
        expect(saved.status).toBe(201);
        expect(loaded.status).toBe(200);
        expect(loaded.body.intake).toMatchObject(intake);
        expect(loaded.body.intake.responses).toBeUndefined();
    });
    it("ignores a supplied patient id and cannot read another patient's intake", async () => {
        const repository = new TestIntakeRepository();
        const app = createApp({ patientRepository: repository });
        const patientA = request.agent(app);
        const patientB = request.agent(app);
        await patientA.post("/api/auth/register/patient").send(patient);
        await patientB
            .post("/api/auth/register/patient")
            .send({ ...patient, email: "casey@example.com" });
        await patientA.post("/api/patient/intake").send(intake);
        await patientB
            .post("/api/patient/intake")
            .send({ ...intake, mainReason: "Private patient B information." });
        const response = await patientA.get("/api/patient/intake?patientId=patient-b");
        expect(response.status).toBe(200);
        expect(response.body.intake.mainReason).toBe(intake.mainReason);
        expect(response.body.intake.mainReason).not.toContain("patient B");
    });
});
