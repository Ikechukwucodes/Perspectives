import mongoose from "mongoose";
import { MentalHealthIntake, PatientProfile, } from "../database/models/index.js";
async function setupState(userId) {
    if (!mongoose.isValidObjectId(userId))
        return { onboardingComplete: false, intakeComplete: false };
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const [profile, intake] = await Promise.all([
        PatientProfile.findOne({ userId: userObjectId })
            .select("onboardingCompletedAt")
            .lean(),
        MentalHealthIntake.exists({ patientId: userObjectId }),
    ]);
    return {
        onboardingComplete: Boolean(profile?.onboardingCompletedAt),
        intakeComplete: Boolean(intake),
    };
}
export function requirePatientOnboarding() {
    return async (request, response, next) => {
        if (request.auth?.role !== "patient")
            return next();
        try {
            const progress = await setupState(request.auth.userId);
            if (!progress.onboardingComplete)
                return response
                    .status(403)
                    .json({
                    code: "ONBOARDING_REQUIRED",
                    message: "Complete your profile onboarding first.",
                });
            return next();
        }
        catch (error) {
            return next(error);
        }
    };
}
export function requirePatientIntake() {
    return async (request, response, next) => {
        if (request.auth?.role !== "patient")
            return next();
        try {
            const progress = await setupState(request.auth.userId);
            if (!progress.onboardingComplete)
                return response
                    .status(403)
                    .json({
                    code: "ONBOARDING_REQUIRED",
                    message: "Complete your profile onboarding first.",
                });
            if (!progress.intakeComplete)
                return response
                    .status(403)
                    .json({
                    code: "INTAKE_REQUIRED",
                    message: "Complete your non-diagnostic intake first.",
                });
            return next();
        }
        catch (error) {
            return next(error);
        }
    };
}
export async function patientSetupProgress(userId) {
    return setupState(userId);
}
