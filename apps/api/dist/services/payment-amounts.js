export function currencyDecimals(currency) {
    if (!/^[A-Z]{3}$/.test(currency))
        throw new Error("Unsupported currency.");
    return new Intl.NumberFormat("en", {
        style: "currency",
        currency,
    }).resolvedOptions().maximumFractionDigits ?? 2;
}
export function calculatePaymentAmounts(amount, currency, feeBps) {
    if (!Number.isFinite(amount) ||
        amount <= 0 ||
        !Number.isInteger(feeBps) ||
        feeBps < 0 ||
        feeBps > 10000)
        throw new Error("Invalid payment amount or fee.");
    const scale = 10 ** currencyDecimals(currency);
    const amountMinor = Math.round(amount * scale);
    if (!Number.isSafeInteger(amountMinor) ||
        amountMinor <= 0 ||
        Math.abs(amount * scale - amountMinor) > 0.000001)
        throw new Error("Invalid currency amount.");
    const platformFeeMinor = Number((BigInt(amountMinor) * BigInt(feeBps) + 5000n) / 10000n);
    return {
        amountMinor,
        platformFeeMinor,
        psychologistEarningsMinor: amountMinor - platformFeeMinor,
    };
}
