import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
const verifiedProfile = {
    id: "profile-1",
    displayName: "Dr. Public Psychologist",
    profileImage: "https://images.example.test/profile.webp",
    professionalTitle: "Clinical Psychologist",
    verificationStatus: "verified",
    specializations: ["Grief"],
    yearsOfExperience: 7,
    languages: ["English"],
    sessionTypes: ["Telehealth"],
    pricing: { currency: "USD", amount: 120, interval: "session" },
    availability: ["Weekday evenings"],
    faithCompatibility: "open-to-discussion",
    country: "US",
    email: "private@example.test",
    phone: "+15550000000",
    adminNotes: "Internal reviewer details",
    verificationDocumentIds: ["private-document-id"],
};
class MemoryDirectory {
    queries = [];
    async search(filters) {
        this.queries.push(filters);
        return {
            profiles: [
                verifiedProfile,
                {
                    ...verifiedProfile,
                    id: "pending-profile",
                    verificationStatus: "pending",
                },
            ],
            total: 23,
        };
    }
    async findPublicById(id) {
        return id === "profile-1" ? verifiedProfile : undefined;
    }
}
class MemoryProfileRepository {
    ownerId = "";
    updates = {};
    async findForOwner(userId) {
        this.ownerId = userId;
        return { displayName: "My public profile", verificationStatus: "verified" };
    }
    async updateForOwner(userId, input) {
        this.ownerId = userId;
        this.updates = input;
        return { displayName: input.displayName, verificationStatus: "verified" };
    }
}
const psychologistRegistration = {
    name: "Alex Psychologist",
    email: "alex-directory@example.test",
    password: "StrongPass!123",
    confirmPassword: "StrongPass!123",
    professionalTitle: "Clinical Psychologist",
    country: "US",
    licenseInformation: "LIC-12345",
    specializations: ["Grief"],
    yearsOfExperience: 7,
    faithCompatibility: "open-to-discussion",
    termsConsent: true,
    privacyConsent: true,
    verificationAgreement: true,
};
describe("verified psychologist directory", () => {
    it("applies discovery filters and pagination and strips all private fields", async () => {
        const directory = new MemoryDirectory();
        const app = createApp({ verifiedPsychologistRepository: directory });
        const response = await request(app)
            .post("/api/psychologists/discovery")
            .send({
            search: "grief",
            specialty: "Grief",
            language: "English",
            country: "US",
            minExperience: 5,
            sessionType: "Telehealth",
            maxPrice: 150,
            availability: "Weekday evenings",
            faithCompatibility: "open-to-discussion",
            sort: "price_asc",
            page: 2,
            limit: 5,
        });
        expect(response.status).toBe(200);
        expect(directory.queries[0]).toMatchObject({
            search: "grief",
            specialty: "Grief",
            language: "English",
            country: "US",
            minExperience: 5,
            sessionType: "Telehealth",
            maxPrice: 150,
            availability: "Weekday evenings",
            faithCompatibility: "open-to-discussion",
            sort: "price_asc",
            page: 2,
            limit: 5,
        });
        expect(response.body.pagination).toMatchObject({
            page: 2,
            limit: 5,
            total: 23,
            pages: 5,
        });
        expect(response.body.psychologists[0]).toMatchObject({
            id: "profile-1",
            name: "Dr. Public Psychologist",
            verificationStatus: "verified",
        });
        expect(response.body.psychologists[0]).not.toHaveProperty("email");
        expect(response.body.psychologists[0]).not.toHaveProperty("phone");
        expect(response.body.psychologists[0]).not.toHaveProperty("adminNotes");
        expect(response.body.psychologists[0]).not.toHaveProperty("verificationDocumentIds");
        expect(response.body.psychologists).toHaveLength(1);
    });
    it("returns only verified profiles from the public detail route", async () => {
        const app = createApp({
            verifiedPsychologistRepository: new MemoryDirectory(),
        });
        const visible = await request(app).get("/api/psychologists/profile-1");
        const hidden = await request(app).get("/api/psychologists/pending-profile");
        expect(visible.status).toBe(200);
        expect(visible.body.psychologist.verificationStatus).toBe("verified");
        expect(visible.body.psychologist.email).toBeUndefined();
        expect(hidden.status).toBe(404);
    });
    it("requires an authenticated psychologist to edit only their own public profile", async () => {
        const profiles = new MemoryProfileRepository();
        const app = createApp({ psychologistProfileRepository: profiles });
        const anonymous = await request(app)
            .patch("/api/psychologist/profile")
            .send({ displayName: "Changed" });
        const patient = request.agent(app);
        await patient.post("/api/auth/register/patient").send({
            firstName: "Pat",
            lastName: "Ient",
            email: "profile-owner-check@example.test",
            password: "StrongPass!123",
            confirmPassword: "StrongPass!123",
            dateOfBirth: "1990-01-01",
            country: "US",
            timezone: "UTC",
            termsConsent: true,
            privacyConsent: true,
        });
        const patientEdit = await patient
            .patch("/api/psychologist/profile")
            .send({ displayName: "Changed" });
        const psychologist = request.agent(app);
        await psychologist
            .post("/api/auth/register/psychologist")
            .send(psychologistRegistration);
        const me = await psychologist.get("/api/auth/me");
        const edit = await psychologist
            .patch("/api/psychologist/profile")
            .send({ displayName: "My updated name" });
        expect(anonymous.status).toBe(401);
        expect(patientEdit.status).toBe(403);
        expect(edit.status).toBe(200);
        expect(profiles.ownerId).toBe(me.body.user.id);
        expect(profiles.updates).toEqual({ displayName: "My updated name" });
    });
    it("does not allow profile edits to change verification status or ownership", async () => {
        const app = createApp({
            psychologistProfileRepository: new MemoryProfileRepository(),
        });
        const psychologist = request.agent(app);
        await psychologist
            .post("/api/auth/register/psychologist")
            .send(psychologistRegistration);
        const response = await psychologist
            .patch("/api/psychologist/profile")
            .send({ verificationStatus: "verified", userId: "someone-else" });
        expect(response.status).toBe(400);
    });
});
