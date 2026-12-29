import { Router } from "express";
import { z } from "zod";
import type { AuthStore, UserRole } from "../auth/store.js";
declare const availabilityInputSchema: z.ZodObject<{
    startTime: z.ZodString;
    endTime: z.ZodString;
    timezone: z.ZodString;
    sessionTypes: z.ZodArray<z.ZodString>;
    status: z.ZodOptional<z.ZodEnum<{
        available: "available";
        blocked: "blocked";
    }>>;
}, z.core.$strip>;
declare const availabilityPatchSchema: z.ZodObject<{
    startTime: z.ZodOptional<z.ZodString>;
    endTime: z.ZodOptional<z.ZodString>;
    timezone: z.ZodOptional<z.ZodString>;
    sessionTypes: z.ZodOptional<z.ZodArray<z.ZodString>>;
    status: z.ZodOptional<z.ZodOptional<z.ZodEnum<{
        available: "available";
        blocked: "blocked";
    }>>>;
}, z.core.$strip>;
export type AvailabilityInput = z.infer<typeof availabilityInputSchema>;
export type AvailabilityUpdate = z.infer<typeof availabilityPatchSchema>;
export interface AppointmentRepository {
    listPublicAvailability(profileId: string, from?: Date, to?: Date): Promise<unknown[]>;
    listAvailability(psychologistId: string): Promise<unknown[]>;
    createAvailability(psychologistId: string, input: AvailabilityInput): Promise<unknown | undefined>;
    updateAvailability(psychologistId: string, slotId: string, input: AvailabilityUpdate): Promise<unknown | undefined>;
    listPatientAppointments(patientId: string): Promise<unknown[]>;
    listPsychologistAppointments(psychologistId: string): Promise<unknown[]>;
    book(patientId: string, profileId: string, slotId: string, sessionType: string): Promise<unknown | undefined>;
    cancel(appointmentId: string, actorId: string, actorRole: UserRole): Promise<unknown | undefined>;
    reschedule(appointmentId: string, actorId: string, actorRole: UserRole, slotId: string): Promise<unknown | undefined>;
    updateStatus(appointmentId: string, psychologistId: string, status: string): Promise<unknown | undefined>;
}
export declare class MongoAppointmentRepository implements AppointmentRepository {
    private withScheduleLock;
    listPublicAvailability(profileId: string, from?: Date, to?: Date): Promise<unknown[]>;
    listAvailability(psychologistId: string): Promise<unknown[]>;
    createAvailability(psychologistId: string, input: AvailabilityInput): Promise<unknown>;
    updateAvailability(psychologistId: string, slotId: string, input: AvailabilityUpdate): Promise<unknown>;
    listPatientAppointments(patientId: string): Promise<unknown[]>;
    listPsychologistAppointments(psychologistId: string): Promise<unknown[]>;
    book(patientId: string, profileId: string, slotId: string, sessionType: string): Promise<unknown>;
    cancel(appointmentId: string, actorId: string, actorRole: UserRole): Promise<unknown>;
    reschedule(appointmentId: string, actorId: string, actorRole: UserRole, slotId: string): Promise<unknown>;
    updateStatus(appointmentId: string, psychologistId: string, status: string): Promise<unknown>;
}
export declare function createPublicAvailabilityRouter(repository?: AppointmentRepository): Router;
export declare function createPsychologistAppointmentsRouter(store: AuthStore, repository?: AppointmentRepository, now?: () => number): Router;
export declare function createPatientAppointmentsRouter(store: AuthStore, repository?: AppointmentRepository, now?: () => number): Router;
export {};
