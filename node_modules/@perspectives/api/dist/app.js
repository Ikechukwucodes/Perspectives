import express from "express";
import pinoHttp from "pino-http";
import { errorHandler } from "./middleware/error-handler.js";
import { applySecurityMiddleware } from "./middleware/security.js";
import { healthRouter } from "./routes/health.js";
import { createAdminRouter } from "./routes/admin.js";
import { createAdminPaymentsRouter, createPaymentsRouter, } from "./routes/payments.js";
import { createAdminOperationsRouter, createPlatformInfoRouter, } from "./routes/admin-operations.js";
import { createAdminVerificationManagementRouter, } from "./routes/admin-verification.js";
import { createAuthRouter } from "./auth/routes.js";
import { InMemoryAuthStore } from "./auth/store.js";
import { rateLimit } from "./middleware/rate-limit.js";
import { createPsychologistRouter } from "./routes/psychologist.js";
import { createPatientRouter, } from "./routes/patient.js";
import { createPsychologistOnboardingRouter, } from "./routes/psychologist-onboarding.js";
import { createPublicPsychologistsRouter, } from "./routes/public-psychologists.js";
import { createAdminVerificationRouter, createPsychologistVerificationRouter, } from "./routes/verification.js";
import { createPatientAppointmentsRouter, createPsychologistAppointmentsRouter, createPublicAvailabilityRouter, } from "./routes/appointments.js";
import { createMessagingRouter, } from "./routes/messaging.js";
import { createNotificationsRouter } from "./routes/notifications.js";
import { createMessageRequestsRouter } from "./routes/message-requests.js";
import { createChristianResourcesRouter } from "./routes/christian-resources.js";
import { createAdminSafetyRouter, createBlocksRouter, createCrisisResourcesRouter, createReportRouter, } from "./routes/safety.js";
export function createApp(options = {}) {
    const app = express();
    const authStore = options.authStore ?? new InMemoryAuthStore();
    applySecurityMiddleware(app);
    app.use(express.json({ limit: "100kb" }));
    app.use(pinoHttp({
        redact: [
            "req.headers.authorization",
            "req.headers.cookie",
            "res.headers",
        ],
    }));
    app.use("/api/health", healthRouter);
    app.use("/api/notifications", createNotificationsRouter(authStore, options.now));
    app.use("/api/resources", createChristianResourcesRouter(authStore, options.now));
    app.use("/api/crisis-resources", createCrisisResourcesRouter());
    app.use("/api/reports", createReportRouter(authStore, options.now));
    app.use("/api/blocks", createBlocksRouter(authStore, options.now));
    app.use("/api/admin", createAdminSafetyRouter(authStore, options.now));
    app.use("/api/conversations", createMessagingRouter(authStore, options.messagingRepository, options.now));
    app.use("/api/message-requests", createMessageRequestsRouter(authStore, options.now));
    app.use("/api/auth", rateLimit(), createAuthRouter(authStore, options.now));
    app.use("/api/admin", createAdminRouter(authStore, options.now));
    app.use("/api/admin", createAdminOperationsRouter(authStore, options.now));
    app.use("/api/admin", createAdminPaymentsRouter(authStore, options.now));
    app.use("/api/payments", createPaymentsRouter(authStore, options.now));
    app.use("/api/platform-info", createPlatformInfoRouter());
    app.use("/api/admin", createAdminVerificationRouter(authStore, options.verificationDocumentRepository, options.privateDocumentStorage, options.now, options.auditLogRepository));
    app.use("/api/admin", createAdminVerificationManagementRouter(authStore, options.adminApplicationRepository, options.auditLogRepository, options.verificationDocumentRepository, options.now));
    app.use("/api/psychologist", createPsychologistAppointmentsRouter(authStore, options.appointmentRepository, options.now));
    app.use("/api/psychologist", createPsychologistRouter(authStore, options.now, options.psychologistProfileRepository));
    app.use("/api/psychologist", createPsychologistOnboardingRouter(authStore, options.psychologistApplicationRepository, options.now));
    app.use("/api/psychologist", createPsychologistVerificationRouter(authStore, options.verificationDocumentRepository, options.privateDocumentStorage, options.now));
    app.use("/api/psychologists", createPublicPsychologistsRouter(options.verifiedPsychologistRepository));
    app.use("/api/psychologists", createPublicAvailabilityRouter(options.appointmentRepository));
    app.use("/api/patient", createPatientAppointmentsRouter(authStore, options.appointmentRepository, options.now));
    app.use("/api/patient", createPatientRouter(authStore, options.patientRepository, options.now, options.patientProfileRepository, options.privateDocumentStorage));
    app.use(errorHandler);
    return app;
}
