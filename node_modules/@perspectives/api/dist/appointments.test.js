import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
class TestAppointments {
    slots = new Map();
    appointments = new Map();
    nextId = 0;
    async listPublicAvailability(profileId) {
        return [...this.slots.values()].filter((slot) => slot.psychologistId === profileId && slot.status === "available");
    }
    async listAvailability(psychologistId) {
        return [...this.slots.values()].filter((slot) => slot.psychologistId === psychologistId);
    }
    async createAvailability(psychologistId, input) {
        const overlaps = [...this.slots.values()].some((slot) => slot.psychologistId === psychologistId &&
            slot.status !== "blocked" &&
            input.startTime < slot.endTime &&
            input.endTime > slot.startTime);
        if (overlaps)
            return undefined;
        const slot = {
            ...input,
            id: `slot-${++this.nextId}`,
            psychologistId,
            status: input.status ?? "available",
        };
        this.slots.set(slot.id, slot);
        return slot;
    }
    async updateAvailability(psychologistId, slotId, input) {
        const slot = this.slots.get(slotId);
        if (!slot ||
            slot.psychologistId !== psychologistId ||
            slot.status === "booked")
            return undefined;
        Object.assign(slot, input);
        return slot;
    }
    async listPatientAppointments(patientId) {
        return [...this.appointments.values()].filter((item) => item.patientId === patientId);
    }
    async listPsychologistAppointments(psychologistId) {
        return [...this.appointments.values()].filter((item) => item.psychologistId === psychologistId);
    }
    async book(patientId, psychologistProfileId, availabilityId, sessionType) {
        const slot = this.slots.get(availabilityId);
        if (!slot ||
            (psychologistProfileId !== "psychologist" &&
                slot.psychologistId !== psychologistProfileId) ||
            slot.status !== "available" ||
            !slot.sessionTypes.includes(sessionType))
            return undefined;
        slot.status = "booked";
        const appointment = {
            id: `appt-${++this.nextId}`,
            patientId,
            psychologistId: slot.psychologistId,
            availabilityId,
            startTime: slot.startTime,
            endTime: slot.endTime,
            timezone: slot.timezone,
            sessionType,
            status: "requested",
        };
        this.appointments.set(appointment.id, appointment);
        return appointment;
    }
    async cancel(appointmentId, actorId, actorRole) {
        const item = this.appointments.get(appointmentId);
        const owns = item &&
            (actorRole === "patient"
                ? item.patientId === actorId
                : item.psychologistId === actorId);
        if (!item ||
            !owns ||
            !["requested", "confirmed", "rescheduled"].includes(item.status))
            return undefined;
        item.status = "cancelled";
        const slot = this.slots.get(item.availabilityId);
        if (slot)
            slot.status = "available";
        return item;
    }
    async reschedule(appointmentId, actorId, actorRole, availabilityId) {
        const item = this.appointments.get(appointmentId);
        const nextSlot = this.slots.get(availabilityId);
        const owns = item &&
            (actorRole === "patient"
                ? item.patientId === actorId
                : item.psychologistId === actorId);
        if (!item ||
            !owns ||
            !nextSlot ||
            nextSlot.status !== "available" ||
            nextSlot.psychologistId !== item.psychologistId)
            return undefined;
        const oldSlot = this.slots.get(item.availabilityId);
        if (oldSlot)
            oldSlot.status = "available";
        nextSlot.status = "booked";
        item.availabilityId = availabilityId;
        item.startTime = nextSlot.startTime;
        item.endTime = nextSlot.endTime;
        item.timezone = nextSlot.timezone;
        item.status = "rescheduled";
        return item;
    }
    async updateStatus(appointmentId, psychologistId, status) {
        const item = this.appointments.get(appointmentId);
        if (!item ||
            item.psychologistId !== psychologistId ||
            !["confirmed", "cancelled", "completed", "no_show"].includes(status))
            return undefined;
        item.status = status;
        if (status === "cancelled") {
            const slot = this.slots.get(item.availabilityId);
            if (slot)
                slot.status = "available";
        }
        return item;
    }
}
let accountSequence = 0;
const APPOINTMENT_TEST_NOW = Date.parse("2026-10-01T00:00:00.000Z");
function createAppointmentTestApp(appointments) {
    return createApp({
        appointmentRepository: appointments,
        now: () => APPOINTMENT_TEST_NOW,
    });
}
const patientRegistration = (email) => ({
    firstName: "Sam",
    lastName: "Patient",
    email,
    password: "StrongPass!123",
    confirmPassword: "StrongPass!123",
    dateOfBirth: "1992-03-14",
    country: "US",
    timezone: "America/Los_Angeles",
    termsConsent: true,
    privacyConsent: true,
});
const psychologistRegistration = (email) => ({
    name: "Dr. Pat Psychologist",
    email,
    password: "StrongPass!123",
    confirmPassword: "StrongPass!123",
    professionalTitle: "Psychologist",
    country: "US",
    licenseInformation: "pending-review",
    specializations: ["Stress"],
    yearsOfExperience: 5,
    faithCompatibility: "open-to-discussion",
    termsConsent: true,
    privacyConsent: true,
    verificationAgreement: true,
});
async function signedIn(app, role) {
    const agent = request.agent(app);
    const registration = role === "patient"
        ? patientRegistration(`${role}-${++accountSequence}@example.com`)
        : psychologistRegistration(`${role}-${++accountSequence}@example.com`);
    await agent.post(`/api/auth/register/${role}`).send(registration);
    return agent;
}
describe("appointment scheduling", () => {
    it("books an available slot using the authenticated patient, not a submitted patientId", async () => {
        const appointments = new TestAppointments();
        const app = createAppointmentTestApp(appointments);
        const therapist = await signedIn(app, "psychologist");
        const patient = await signedIn(app, "patient");
        const slot = await therapist.post("/api/psychologist/availability").send({
            startTime: "2026-11-01T17:00:00Z",
            endTime: "2026-11-01T18:00:00Z",
            timezone: "America/Los_Angeles",
            sessionTypes: ["video"],
            status: "available",
        });
        expect(slot.status).toBe(201);
        const response = await patient.post("/api/patient/appointments").send({
            psychologistProfileId: "psychologist",
            availabilityId: slot.body.availability.id,
            sessionType: "video",
            patientId: "someone-else",
            psychologistId: "someone-else",
        });
        const mine = await patient.get("/api/patient/appointments");
        expect(response.status).toBe(201);
        expect(response.body.appointment.patientId).not.toBe("someone-else");
        expect(mine.body.appointments).toHaveLength(1);
        expect(mine.body.appointments[0].status).toBe("requested");
    });
    it("rejects a second booking of the same slot", async () => {
        const appointments = new TestAppointments();
        const app = createAppointmentTestApp(appointments);
        const therapist = await signedIn(app, "psychologist");
        const patientA = await signedIn(app, "patient");
        const slot = await therapist.post("/api/psychologist/availability").send({
            startTime: "2026-11-01T17:00:00Z",
            endTime: "2026-11-01T18:00:00Z",
            timezone: "America/Los_Angeles",
            sessionTypes: ["video"],
        });
        await patientA.post("/api/patient/appointments").send({
            psychologistProfileId: "psychologist",
            availabilityId: slot.body.availability.id,
            sessionType: "video",
        });
        const patientB = await signedIn(app, "patient");
        const response = await patientB.post("/api/patient/appointments").send({
            psychologistProfileId: "psychologist",
            availabilityId: slot.body.availability.id,
            sessionType: "video",
        });
        expect(response.status).toBe(409);
    });
    it("rejects overlapping availability windows before they can be booked", async () => {
        const app = createAppointmentTestApp(new TestAppointments());
        const therapist = await signedIn(app, "psychologist");
        const first = await therapist.post("/api/psychologist/availability").send({
            startTime: "2026-11-01T17:00:00Z",
            endTime: "2026-11-01T18:00:00Z",
            timezone: "America/Los_Angeles",
            sessionTypes: ["video"],
        });
        const overlapping = await therapist
            .post("/api/psychologist/availability")
            .send({
            startTime: "2026-11-01T17:30:00Z",
            endTime: "2026-11-01T18:30:00Z",
            timezone: "America/Los_Angeles",
            sessionTypes: ["video"],
        });
        expect(first.status).toBe(201);
        expect(overlapping.status).toBe(409);
    });
    it("does not allow a patient to read or cancel another patient's appointment", async () => {
        const appointments = new TestAppointments();
        const app = createAppointmentTestApp(appointments);
        const therapist = await signedIn(app, "psychologist");
        const owner = await signedIn(app, "patient");
        const slot = await therapist.post("/api/psychologist/availability").send({
            startTime: "2026-11-01T17:00:00Z",
            endTime: "2026-11-01T18:00:00Z",
            timezone: "America/Los_Angeles",
            sessionTypes: ["video"],
        });
        const booking = await owner.post("/api/patient/appointments").send({
            psychologistProfileId: "psychologist",
            availabilityId: slot.body.availability.id,
            sessionType: "video",
        });
        const other = await signedIn(app, "patient");
        expect((await other.get("/api/patient/appointments")).body.appointments).toHaveLength(0);
        expect((await other.patch(`/api/patient/appointments/${booking.body.appointment.id}/cancel`)).status).toBe(404);
    });
    it("supports owner cancellation and makes the slot bookable again", async () => {
        const appointments = new TestAppointments();
        const app = createAppointmentTestApp(appointments);
        const therapist = await signedIn(app, "psychologist");
        const patient = await signedIn(app, "patient");
        const slot = await therapist.post("/api/psychologist/availability").send({
            startTime: "2026-11-01T17:00:00Z",
            endTime: "2026-11-01T18:00:00Z",
            timezone: "America/Los_Angeles",
            sessionTypes: ["video"],
        });
        const payload = {
            psychologistProfileId: "psychologist",
            availabilityId: slot.body.availability.id,
            sessionType: "video",
        };
        const booking = await patient
            .post("/api/patient/appointments")
            .send(payload);
        const cancelled = await patient.patch(`/api/patient/appointments/${booking.body.appointment.id}/cancel`);
        const nextBooking = await patient
            .post("/api/patient/appointments")
            .send(payload);
        expect(cancelled.body.appointment.status).toBe("cancelled");
        expect(nextBooking.status).toBe(201);
    });
    it("reschedules only the owner's appointment to another available slot and preserves appointment history status", async () => {
        const appointments = new TestAppointments();
        const app = createAppointmentTestApp(appointments);
        const therapist = await signedIn(app, "psychologist");
        const patient = await signedIn(app, "patient");
        const createSlot = (startTime) => therapist.post("/api/psychologist/availability").send({
            startTime,
            endTime: new Date(Date.parse(startTime) + 3600000).toISOString(),
            timezone: "America/Los_Angeles",
            sessionTypes: ["video"],
        });
        const first = await createSlot("2026-11-01T17:00:00Z");
        const second = await createSlot("2026-11-01T19:00:00Z");
        const booking = await patient.post("/api/patient/appointments").send({
            psychologistProfileId: "psychologist",
            availabilityId: first.body.availability.id,
            sessionType: "video",
        });
        const response = await patient
            .patch(`/api/patient/appointments/${booking.body.appointment.id}/reschedule`)
            .send({ availabilityId: second.body.availability.id });
        expect(response.status).toBe(200);
        expect(response.body.appointment.status).toBe("rescheduled");
        expect(response.body.appointment.availabilityId).toBe(second.body.availability.id);
    });
    it("lets only the assigned psychologist manage and reschedule a patient appointment", async () => {
        const appointments = new TestAppointments();
        const app = createAppointmentTestApp(appointments);
        const therapist = await signedIn(app, "psychologist");
        const patient = await signedIn(app, "patient");
        const first = await therapist.post("/api/psychologist/availability").send({
            startTime: "2026-11-01T17:00:00Z",
            endTime: "2026-11-01T18:00:00Z",
            timezone: "America/Los_Angeles",
            sessionTypes: ["video"],
        });
        const second = await therapist.post("/api/psychologist/availability").send({
            startTime: "2026-11-01T19:00:00Z",
            endTime: "2026-11-01T20:00:00Z",
            timezone: "America/Los_Angeles",
            sessionTypes: ["video"],
        });
        const booking = await patient.post("/api/patient/appointments").send({
            psychologistProfileId: "psychologist",
            availabilityId: first.body.availability.id,
            sessionType: "video",
        });
        const patientCannotEditAvailability = await patient
            .post("/api/psychologist/availability")
            .send({
            startTime: "2026-11-02T17:00:00Z",
            endTime: "2026-11-02T18:00:00Z",
            timezone: "UTC",
            sessionTypes: ["video"],
        });
        const rescheduled = await therapist
            .patch(`/api/psychologist/appointments/${booking.body.appointment.id}/reschedule`)
            .send({
            availabilityId: second.body.availability.id,
        });
        expect(patientCannotEditAvailability.status).toBe(403);
        expect(rescheduled.status).toBe(200);
        expect(rescheduled.body.appointment.status).toBe("rescheduled");
    });
    it("lists appointment history only for the signed-in patient", async () => {
        const appointments = new TestAppointments();
        const app = createAppointmentTestApp(appointments);
        const therapist = await signedIn(app, "psychologist");
        const patient = await signedIn(app, "patient");
        const slot = await therapist.post("/api/psychologist/availability").send({
            startTime: "2026-11-01T17:00:00Z",
            endTime: "2026-11-01T18:00:00Z",
            timezone: "America/Los_Angeles",
            sessionTypes: ["video"],
        });
        const booking = await patient.post("/api/patient/appointments").send({
            psychologistProfileId: "psychologist",
            availabilityId: slot.body.availability.id,
            sessionType: "video",
        });
        await patient.patch(`/api/patient/appointments/${booking.body.appointment.id}/cancel`);
        const history = await patient.get("/api/patient/appointments");
        expect(history.body.appointments).toHaveLength(1);
        expect(history.body.appointments[0].status).toBe("cancelled");
    });
});
