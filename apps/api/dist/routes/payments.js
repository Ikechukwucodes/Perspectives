import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole, } from "../auth/middleware.js";
import { env } from "../config/env.js";
import { Appointment, AuditLog, Payment, Payout, PsychologistProfile, } from "../database/models/index.js";
import { RefundRequest } from "../database/models/payment-operations.js";
import { calculatePaymentAmounts, currencyDecimals, } from "../services/payment-amounts.js";
function paymentView(row) {
    return {
        id: String(row._id),
        appointmentId: String(row.appointmentId),
        currency: row.currency,
        amount: row.amount,
        amountMinor: row.amountMinor,
        platformFeeMinor: row.platformFeeMinor,
        psychologistEarningsMinor: row.psychologistEarningsMinor,
        status: row.status,
        paidAt: row.paidAt,
        createdAt: row.createdAt,
    };
}
export function createPaymentsRouter(store, now) {
    const router = Router();
    router.use(requireAuth(store, now));
    async function quote(patientId, appointmentId) {
        if (!mongoose.isValidObjectId(appointmentId))
            return undefined;
        const appointment = await Appointment.findOne({
            _id: appointmentId,
            patientId,
            status: { $in: ["requested", "confirmed", "rescheduled", "completed"] },
        })
            .select("psychologistId startTime endTime")
            .lean();
        if (!appointment)
            return undefined;
        const profile = await PsychologistProfile.findOne({
            userId: appointment.psychologistId,
        })
            .select("pricing")
            .lean();
        const currency = String(profile?.pricing?.currency ?? "").toUpperCase();
        const price = Number(profile?.pricing?.amount);
        try {
            const scale = 10 ** currencyDecimals(currency);
            const hours = (new Date(appointment.endTime).getTime() -
                new Date(appointment.startTime).getTime()) /
                3600000;
            const amount = profile?.pricing?.interval === "hour"
                ? Math.round(price * hours * scale) / scale
                : price;
            const amounts = calculatePaymentAmounts(amount, currency, env.PLATFORM_FEE_BPS);
            return {
                psychologistId: appointment.psychologistId,
                currency,
                amount,
                ...amounts,
            };
        }
        catch {
            return undefined;
        }
    }
    router.get("/", requireRole("patient"), async (request, response, next) => {
        try {
            const rows = await Payment.find({ patientId: request.auth.userId })
                .sort({ createdAt: -1 })
                .limit(200)
                .lean();
            return response.json({ payments: rows.map(paymentView) });
        }
        catch (error) {
            return next(error);
        }
    });
    router.get("/:id/receipt", requireRole("patient"), async (request, response, next) => {
        try {
            const id = String(request.params.id);
            if (!mongoose.isValidObjectId(id))
                return response.status(404).json({ message: "Receipt not found." });
            const row = await Payment.findOne({
                _id: id,
                patientId: request.auth.userId,
                status: { $in: ["paid", "refunded"] },
            }).lean();
            if (!row)
                return response.status(404).json({ message: "Receipt not found." });
            return response.json({ receipt: paymentView(row) });
        }
        catch (error) {
            return next(error);
        }
    });
    router.get("/checkout/:appointmentId", requireRole("patient"), async (request, response, next) => {
        try {
            const appointmentId = String(request.params.appointmentId);
            const result = await quote(request.auth.userId, appointmentId);
            if (!result)
                return response
                    .status(404)
                    .json({ message: "Appointment not found." });
            const existing = await Payment.findOne({
                appointmentId,
                patientId: request.auth.userId,
                status: { $in: ["paid", "pending", "authorized"] },
            })
                .sort({ createdAt: -1 })
                .lean();
            return response.json({
                quote: {
                    currency: result.currency,
                    amount: result.amount,
                    amountMinor: result.amountMinor,
                },
                payment: existing ? paymentView(existing) : null,
                collectionAvailable: false,
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.post("/checkout/:appointmentId", requireRole("patient"), async (request, response, next) => {
        try {
            const appointmentId = String(request.params.appointmentId);
            const result = await quote(request.auth.userId, appointmentId);
            if (!result)
                return response
                    .status(404)
                    .json({ message: "Appointment not found." });
            const paid = await Payment.exists({
                appointmentId,
                status: { $in: ["paid", "authorized"] },
            });
            if (paid)
                return response
                    .status(409)
                    .json({ message: "This appointment already has a payment." });
            const row = await Payment.findOneAndUpdate({ appointmentId, patientId: request.auth.userId, status: "pending" }, {
                $setOnInsert: {
                    appointmentId,
                    patientId: request.auth.userId,
                    ...result,
                    status: "pending",
                },
            }, {
                upsert: true,
                new: true,
                runValidators: true,
                setDefaultsOnInsert: true,
            }).lean();
            return response
                .status(201)
                .json({
                payment: paymentView(row),
                collectionAvailable: false,
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.get("/psychologist/earnings", requireRole("psychologist"), async (request, response, next) => {
        try {
            const psychologistId = request.auth.userId;
            const [payments, payouts, completedSessions] = await Promise.all([
                Payment.find({ psychologistId })
                    .sort({ createdAt: -1 })
                    .limit(200)
                    .lean(),
                Payout.find({ psychologistId })
                    .select("amount amountMinor currency status paidAt createdAt")
                    .sort({ createdAt: -1 })
                    .limit(200)
                    .lean(),
                Appointment.countDocuments({ psychologistId, status: "completed" }),
            ]);
            const totals = {};
            const completed = await Appointment.find({
                psychologistId,
                status: "completed",
            })
                .select("_id")
                .lean();
            const completedIds = new Set(completed.map((row) => String(row._id)));
            const allPayments = await Payment.find({
                psychologistId,
                status: "paid",
                psychologistEarningsMinor: { $exists: true },
            })
                .select("appointmentId currency psychologistEarningsMinor")
                .lean();
            const allPayouts = await Payout.find({
                psychologistId,
                status: { $in: ["pending", "processing", "paid"] },
                amountMinor: { $exists: true },
            })
                .select("currency amountMinor status")
                .lean();
            for (const row of allPayments) {
                const currency = String(row.currency);
                const total = (totals[currency] ??= {
                    earnedMinor: 0,
                    pendingSessionMinor: 0,
                    paidOutMinor: 0,
                    pendingPayoutMinor: 0,
                });
                if (completedIds.has(String(row.appointmentId)))
                    total.earnedMinor += Number(row.psychologistEarningsMinor ?? 0);
                else
                    total.pendingSessionMinor += Number(row.psychologistEarningsMinor ?? 0);
            }
            for (const row of allPayouts) {
                const currency = String(row.currency);
                const total = (totals[currency] ??= {
                    earnedMinor: 0,
                    pendingSessionMinor: 0,
                    paidOutMinor: 0,
                    pendingPayoutMinor: 0,
                });
                if (row.status === "paid")
                    total.paidOutMinor += Number(row.amountMinor ?? 0);
                else
                    total.pendingPayoutMinor += Number(row.amountMinor ?? 0);
            }
            return response.json({
                completedSessions,
                totals,
                payments: payments.map(paymentView),
                payouts: payouts.map((row) => ({
                    id: String(row._id),
                    amount: row.amount,
                    amountMinor: row.amountMinor,
                    currency: row.currency,
                    status: row.status,
                    paidAt: row.paidAt,
                    createdAt: row.createdAt,
                })),
            });
        }
        catch (error) {
            return next(error);
        }
    });
    return router;
}
export function createAdminPaymentsRouter(store, now) {
    const router = Router();
    const admin = [requireAuth(store, now), requireRole("admin")];
    router.get("/payments", ...admin, async (_request, response, next) => {
        try {
            const [payments, payouts, refunds] = await Promise.all([
                Payment.find().sort({ createdAt: -1 }).limit(200).lean(),
                Payout.find()
                    .select("amount amountMinor currency status paidAt createdAt")
                    .sort({ createdAt: -1 })
                    .limit(200)
                    .lean(),
                RefundRequest.find()
                    .select("paymentId status createdAt")
                    .sort({ createdAt: -1 })
                    .limit(200)
                    .lean(),
            ]);
            return response.json({
                payments: payments.map(paymentView),
                payouts: payouts.map((row) => ({
                    id: String(row._id),
                    amount: row.amount,
                    amountMinor: row.amountMinor,
                    currency: row.currency,
                    status: row.status,
                    createdAt: row.createdAt,
                })),
                refunds: refunds.map((row) => ({
                    id: String(row._id),
                    paymentId: String(row.paymentId),
                    status: row.status,
                    createdAt: row.createdAt,
                })),
            });
        }
        catch (error) {
            return next(error);
        }
    });
    router.post("/payments/:id/refund-request", ...admin, async (request, response, next) => {
        try {
            const id = String(request.params.id);
            const input = z
                .object({ reason: z.string().trim().min(3).max(500) })
                .strict()
                .safeParse(request.body);
            if (!mongoose.isValidObjectId(id) || !input.success)
                return response
                    .status(400)
                    .json({ message: "Provide a valid payment and refund reason." });
            const payment = await Payment.findOne({ _id: id, status: "paid" })
                .select("_id")
                .lean();
            if (!payment)
                return response
                    .status(404)
                    .json({ message: "Paid transaction not found." });
            const existing = await RefundRequest.exists({ paymentId: id });
            if (existing)
                return response
                    .status(409)
                    .json({ message: "A refund request already exists." });
            await RefundRequest.create({
                paymentId: id,
                requestedBy: request.auth.userId,
                reason: input.data.reason,
            });
            await AuditLog.create({
                actorId: request.auth.userId,
                action: "refund_requested",
                entityType: "payment",
                entityId: id,
            });
            return response.status(201).json({ status: "requested" });
        }
        catch (error) {
            return next(error);
        }
    });
    return router;
}
