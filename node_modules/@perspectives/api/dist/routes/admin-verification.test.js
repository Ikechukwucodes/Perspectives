import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
const application = {
    id: "application-1",
    psychologistId: "psychologist-1",
    professionalTitle: "Clinical Psychologist",
    qualifications: [
        {
            qualification: "PhD",
            institution: "Example University",
            degree: "Psychology",
        },
    ],
    specializations: ["Anxiety"],
    yearsOfExperience: 8,
    languages: ["English"],
    biography: "Evidence informed care.",
    licenseNumber: "LIC-123",
    licensingOrganization: "State Board",
    country: "US",
    sessionTypes: ["Telehealth"],
    pricing: { currency: "USD", amount: 120, interval: "session" },
    availabilityPreferences: ["Weekday evenings"],
    faithCompatibility: "open-to-discussion",
    faithIntegrationApproach: "Optional and patient led.",
    verificationDocumentIds: ["document-1"],
    status: "pending",
    reviewNotes: undefined,
};
class MemoryApplications {
    record = { ...application };
    async list() {
        return [this.record];
    }
    async findById(id) {
        return id === this.record.id ? this.record : undefined;
    }
    async decide(id, status, _adminId, notes) {
        if (id !== this.record.id)
            return undefined;
        this.record = { ...this.record, status, reviewNotes: notes };
        return this.record;
    }
}
class MemoryAuditLogs {
    entries = [];
    async create(entry) {
        this.entries.push(entry);
        return entry;
    }
    async list() {
        return this.entries;
    }
}
class EmptyDocuments {
    async listForPsychologist() {
        return [
            { id: "document-1", originalFilename: "license.pdf", status: "uploaded" },
        ];
    }
    async findById() {
        return undefined;
    }
}
async function makeAdmin(app) {
    const agent = request.agent(app);
    await agent
        .post("/api/auth/admin/bootstrap")
        .set("x-admin-bootstrap-key", "development-bootstrap-key-change-me")
        .send({
        name: "Review Admin",
        email: "review-admin@example.com",
        password: "StrongPass!123",
    });
    return agent;
}
function makeApp(applications = new MemoryApplications(), audit = new MemoryAuditLogs()) {
    return createApp({
        adminApplicationRepository: applications,
        auditLogRepository: audit,
        verificationDocumentRepository: new EmptyDocuments(),
    });
}
describe("administrator psychologist verification", () => {
    it("rejects unauthenticated access to review routes", async () => {
        const response = await request(makeApp()).get("/api/admin/verification");
        expect(response.status).toBe(401);
    });
    it("lists pending applications and returns completeness and document metadata", async () => {
        const app = makeApp();
        const admin = await makeAdmin(app);
        const listing = await admin.get("/api/admin/verification");
        const detail = await admin.get("/api/admin/verification/application-1");
        expect(listing.status).toBe(200);
        expect(listing.body.applications[0].status).toBe("pending");
        expect(detail.status).toBe(200);
        expect(detail.body.application.completeness.complete).toBe(true);
        expect(detail.body.documents[0].originalFilename).toBe("license.pdf");
    });
    it.each([
        ["approve", "verified"],
        ["reject", "rejected"],
        ["suspend", "suspended"],
        ["request-information", "more_information_required"],
    ])("records the %s decision and writes an audit log", async (action, status) => {
        const audit = new MemoryAuditLogs();
        const app = makeApp(new MemoryApplications(), audit);
        const admin = await makeAdmin(app);
        const response = await admin
            .patch(`/api/admin/verification/application-1/${action}`)
            .send({ notes: "Reviewed by administrator." });
        expect(response.status).toBe(200);
        expect(response.body.application.status).toBe(status);
        expect(audit.entries).toHaveLength(1);
        expect(audit.entries[0].action).toBe(`psychologist_application_${action.replaceAll("-", "_")}`);
    });
    it("blocks approval while required application information is missing", async () => {
        const applications = new MemoryApplications();
        applications.record.biography = "";
        const audit = new MemoryAuditLogs();
        const app = makeApp(applications, audit);
        const admin = await makeAdmin(app);
        const response = await admin
            .patch("/api/admin/verification/application-1/approve")
            .send({ notes: "Please complete the biography." });
        expect(response.status).toBe(409);
        expect(response.body.missingFields).toContain("Biography");
        expect(audit.entries).toHaveLength(0);
    });
    it("does not grant a patient access to the admin dashboard", async () => {
        const app = makeApp();
        const patient = request.agent(app);
        await patient.post("/api/auth/register/patient").send({
            firstName: "Casey",
            lastName: "Patient",
            email: "casey-admin-test@example.com",
            password: "StrongPass!123",
            confirmPassword: "StrongPass!123",
            dateOfBirth: "1990-01-01",
            country: "US",
            timezone: "UTC",
            termsConsent: true,
            privacyConsent: true,
        });
        const response = await patient.get("/api/admin/dashboard");
        expect(response.status).toBe(403);
    });
});
