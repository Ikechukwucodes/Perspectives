import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { apiBase } from "./api";

type Payment = {
  id: string;
  appointmentId: string;
  amount: number;
  amountMinor?: number;
  currency: string;
  status: string;
  platformFeeMinor?: number;
  psychologistEarningsMinor?: number;
  paidAt?: string;
  createdAt: string;
};
type Payout = {
  id: string;
  amount: number;
  amountMinor?: number;
  currency: string;
  status: string;
  createdAt: string;
};
type Totals = Record<
  string,
  {
    earnedMinor: number;
    pendingSessionMinor: number;
    paidOutMinor: number;
    pendingPayoutMinor: number;
  }
>;
type Payload = {
  payments?: Payment[];
  payouts?: Payout[];
  refunds?: Array<{ paymentId: string; status: string }>;
  totals?: Totals;
  completedSessions?: number;
  quote?: { amount: number; currency: string; amountMinor: number };
  payment?: Payment | null;
  receipt?: Payment;
  collectionAvailable?: boolean;
  message?: string;
};
type Mode = "patient" | "checkout" | "receipt" | "earnings" | "admin";

function money(amount: number, currency: string, minor = false) {
  try {
    const formatter = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    });
    const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
    return formatter.format(minor ? amount / 10 ** digits : amount);
  } catch {
    return `${currency} ${amount}${minor ? " minor units" : ""}`;
  }
}
function paymentAmount(payment: Payment) {
  return money(
    payment.amountMinor ?? payment.amount,
    payment.currency,
    payment.amountMinor !== undefined,
  );
}
async function request(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<Payload> {
  const response = await fetch(`${apiBase}/api${path}`, {
    method,
    credentials: "include",
    ...(body
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const result = (await response.json().catch(() => ({}))) as Payload;
  if (!response.ok)
    throw new Error(
      result.message ?? "Payment information could not be loaded.",
    );
  return result;
}

export function PaymentsPage({ mode }: { mode: Mode }) {
  const { appointmentId = "", paymentId = "" } = useParams();
  const path =
    mode === "checkout"
      ? `/payments/checkout/${encodeURIComponent(appointmentId)}`
      : mode === "receipt"
        ? `/payments/${encodeURIComponent(paymentId)}/receipt`
        : mode === "earnings"
          ? "/payments/psychologist/earnings"
          : mode === "admin"
            ? "/admin/payments"
            : "/payments";
  const [data, setData] = useState<Payload>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [refundId, setRefundId] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    let active = true;
    void request(path)
      .then((result) => {
        if (active) {
          setData(result);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error ? cause.message : "Unable to load payments.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [path, revision]);

  async function saveCheckout() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request(path, "POST");
      setNotice("Pending checkout saved. No payment has been collected.");
      setRevision((value) => value + 1);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Checkout could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function requestRefund(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request(
        `/admin/payments/${encodeURIComponent(refundId)}/refund-request`,
        "POST",
        { reason },
      );
      setNotice(
        "Refund requested for processing. The payment remains paid until the provider confirms a refund.",
      );
      setRefundId("");
      setReason("");
      setRevision((value) => value + 1);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Refund request could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  const title =
    mode === "patient"
      ? "Payment history"
      : mode === "checkout"
        ? "Appointment checkout"
        : mode === "receipt"
          ? "Payment receipt"
          : mode === "earnings"
            ? "Your earnings"
            : "Transactions and payouts";
  return (
    <section className="payment-workspace admin-content">
      <div className="page-hero">
        <p className="eyebrow">PERSPECTIVES · Payments</p>
        <h1>{title}</h1>
      </div>
      {loading && <p role="status">Loading payment information…</p>}
      {error && (
        <p className="notice notice-coral" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {!loading && !error && mode === "checkout" && (
        <article className="content-card">
          {data.quote ? (
            <>
              <h2>Session price</h2>
              <p>{money(data.quote.amountMinor, data.quote.currency, true)}</p>
              <p>
                Payment collection is currently unavailable. Saving a pending
                checkout does not charge you.
              </p>
              {data.payment ? (
                <p>Status · {data.payment.status}</p>
              ) : (
                <button
                  className="button"
                  disabled={busy}
                  onClick={() => void saveCheckout()}
                >
                  Save pending checkout
                </button>
              )}
            </>
          ) : (
            <p>Price unavailable for this appointment.</p>
          )}
        </article>
      )}
      {!loading && !error && mode === "receipt" && data.receipt && (
        <article className="content-card">
          <h2>Receipt {data.receipt.id}</h2>
          <p>Amount · {paymentAmount(data.receipt)}</p>
          <p>Status · {data.receipt.status}</p>
          <p>
            Paid ·{" "}
            {data.receipt.paidAt
              ? new Date(data.receipt.paidAt).toLocaleString()
              : "Date unavailable"}
          </p>
          <button
            className="button button-secondary"
            onClick={() => window.print()}
          >
            Print receipt
          </button>
        </article>
      )}
      {!loading && !error && mode === "earnings" && (
        <>
          <article className="content-card">
            <h2>Completed sessions</h2>
            <p>{data.completedSessions ?? 0}</p>
          </article>
          {Object.entries(data.totals ?? {}).map(([currency, total]) => (
            <article className="content-card" key={currency}>
              <h2>{currency} earnings</h2>
              <p>Earned · {money(total.earnedMinor, currency, true)}</p>
              <p>
                Awaiting session completion ·{" "}
                {money(total.pendingSessionMinor, currency, true)}
              </p>
              <p>Paid out · {money(total.paidOutMinor, currency, true)}</p>
              <p>
                Pending payout ·{" "}
                {money(total.pendingPayoutMinor, currency, true)}
              </p>
              <p>
                Available balance ·{" "}
                {money(
                  total.earnedMinor -
                    total.paidOutMinor -
                    total.pendingPayoutMinor,
                  currency,
                  true,
                )}
              </p>
            </article>
          ))}
          {!Object.keys(data.totals ?? {}).length && (
            <p>No recorded earnings yet.</p>
          )}
        </>
      )}
      {!loading &&
        !error &&
        ["patient", "earnings", "admin"].includes(mode) && (
          <section className="payment-list">
            <h2>Transactions</h2>
            {!data.payments?.length && <p>No transactions recorded yet.</p>}
            {data.payments?.map((payment) => (
              <article className="content-card" key={payment.id}>
                <p className="eyebrow">{payment.status}</p>
                <h3>{paymentAmount(payment)}</h3>
                <p>{new Date(payment.createdAt).toLocaleDateString()}</p>
                {mode === "patient" &&
                  ["paid", "refunded"].includes(payment.status) && (
                    <Link
                      className="text-link"
                      to={`/patient/payments/${encodeURIComponent(payment.id)}/receipt`}
                    >
                      View receipt
                    </Link>
                  )}
                {mode === "admin" && (
                  <>
                    <p>Transaction {payment.id}</p>
                    <p>
                      Platform fee ·{" "}
                      {payment.platformFeeMinor === undefined
                        ? "Not recorded"
                        : money(
                            payment.platformFeeMinor,
                            payment.currency,
                            true,
                          )}
                    </p>
                    {data.refunds?.some(
                      (refund) => refund.paymentId === payment.id,
                    ) ? (
                      <p>Refund requested</p>
                    ) : (
                      payment.status === "paid" && (
                        <button
                          className="button button-secondary"
                          onClick={() => {
                            setRefundId(payment.id);
                            setReason("");
                          }}
                        >
                          Request refund
                        </button>
                      )
                    )}
                    {refundId === payment.id && (
                      <form
                        className="faith-admin-form"
                        onSubmit={requestRefund}
                      >
                        <label>
                          Refund reason
                          <textarea
                            required
                            minLength={3}
                            maxLength={500}
                            value={reason}
                            onChange={(event) => setReason(event.target.value)}
                          />
                        </label>
                        <button className="button" disabled={busy}>
                          Save refund request
                        </button>
                        <button
                          type="button"
                          className="button button-secondary"
                          onClick={() => setRefundId("")}
                        >
                          Cancel
                        </button>
                      </form>
                    )}
                  </>
                )}
              </article>
            ))}
          </section>
        )}
      {!loading && !error && ["earnings", "admin"].includes(mode) && (
        <section className="payment-list">
          <h2>Payout history</h2>
          {!data.payouts?.length && <p>No payouts recorded yet.</p>}
          {data.payouts?.map((payout) => (
            <article className="content-card" key={payout.id}>
              <h3>
                {money(
                  payout.amountMinor ?? payout.amount,
                  payout.currency,
                  payout.amountMinor !== undefined,
                )}
              </h3>
              <p>
                {payout.status} ·{" "}
                {new Date(payout.createdAt).toLocaleDateString()}
              </p>
            </article>
          ))}
        </section>
      )}
    </section>
  );
}
