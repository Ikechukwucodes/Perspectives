# Payments and earnings

## Provider recommendation

The registration form offers Nigeria, Ghana, the United States and the United Kingdom. The repository does not specify where the merchant will be registered or where payouts will launch.

For a business registered in Nigeria or Ghana, Paystack is a candidate. Its published coverage includes both countries, and it offers [transfers](https://paystack.com/docs/transfers/) and [split payments](https://paystack.com/docs/payments/split-payments/). Check merchant eligibility and the intended payout countries before selecting a provider. See [Paystack coverage](https://support.paystack.com/en/articles/2130562) and [Stripe availability](https://stripe.com/global) for other markets.

## Current implementation

Patients can view a server calculated appointment quote, save a pending checkout, review transactions and print receipts for recorded paid or refunded transactions. Psychologists can view completed session counts, earnings by currency and payout history. Administrators can review transactions, fees and payout records and record refund requests.

Live payment collection, provider refunds and payouts are unavailable in this version. A pending checkout or refund request does not move money. Receipt and earnings views depend on recorded transactions. Existing records without minor unit snapshots are excluded from earnings totals.

`PLATFORM_FEE_BPS` sets the platform fee in basis points for new pending checkouts. It defaults to `0`. For example, `1000` represents 10%. The fee excludes processor charges and taxes. Session prices come from the psychologist profile. Hourly prices are calculated using the appointment duration.

Run the payment amount tests with `npm --workspace apps/api test -- src/services/payment-amounts.test.ts`.
