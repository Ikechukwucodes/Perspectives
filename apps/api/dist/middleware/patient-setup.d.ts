import type { NextFunction, Response } from "express";
import type { AuthenticatedRequest } from "../auth/middleware.js";
export declare function requirePatientOnboarding(): (request: AuthenticatedRequest, response: Response, next: NextFunction) => Promise<void | Response<any, Record<string, any>>>;
export declare function requirePatientIntake(): (request: AuthenticatedRequest, response: Response, next: NextFunction) => Promise<void | Response<any, Record<string, any>>>;
export declare function patientSetupProgress(userId: string): Promise<{
    onboardingComplete: boolean;
    intakeComplete: boolean;
}>;
