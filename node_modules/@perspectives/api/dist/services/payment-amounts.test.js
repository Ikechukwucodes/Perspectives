import { describe, expect, it } from "vitest";
import { calculatePaymentAmounts, currencyDecimals, } from "./payment-amounts.js";
describe("payment amounts", () => {
    it("splits a session price in minor units", () => {
        expect(calculatePaymentAmounts(12500, "NGN", 1000)).toEqual({
            amountMinor: 1250000,
            platformFeeMinor: 125000,
            psychologistEarningsMinor: 1125000,
        });
    });
    it("rounds the fee while preserving the total", () => {
        const amounts = calculatePaymentAmounts(1.05, "USD", 1000);
        expect(amounts.platformFeeMinor).toBe(11);
        expect(amounts.platformFeeMinor + amounts.psychologistEarningsMinor).toBe(amounts.amountMinor);
    });
    it("supports currencies with different decimal precision", () => {
        expect(currencyDecimals("JPY")).toBe(0);
        expect(calculatePaymentAmounts(100, "JPY", 0).amountMinor).toBe(100);
    });
    it("rejects invalid amounts and fee rates", () => {
        expect(() => calculatePaymentAmounts(-1, "USD", 100)).toThrow();
        expect(() => calculatePaymentAmounts(1.001, "USD", 100)).toThrow();
        expect(() => calculatePaymentAmounts(1, "USD", 10001)).toThrow();
    });
});
