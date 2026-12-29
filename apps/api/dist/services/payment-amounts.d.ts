export declare function currencyDecimals(currency: string): number;
export declare function calculatePaymentAmounts(amount: number, currency: string, feeBps: number): {
    amountMinor: number;
    platformFeeMinor: number;
    psychologistEarningsMinor: number;
};
