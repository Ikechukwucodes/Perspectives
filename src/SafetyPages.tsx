import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, HeartHandshake, ShieldCheck } from "lucide-react";
import { apiBase } from "./api";

type CrisisResource = {
  id: string;
  title: string;
  summary: string;
  content: string;
  country?: string;
  emergencyNumber?: string;
  serviceType?: string;
};
type ModerationReport = {
  id: string;
  reporterId: string;
  reportedUserId?: string;
  targetType: string;
  targetId: string;
  reason: string;
  details?: string;
  status: string;
  moderatorNotes?: string;
  createdAt: string;
};

type PersonalReport = Pick<
  ModerationReport,
  "id" | "reason" | "status" | "createdAt"
>;
type Block = { id: string; blockedUserId: string; createdAt?: string };

function PlatformNotice() {
  const [info, setInfo] = useState<{
    supportEmail?: string;
    platformNotice?: string;
  }>({});
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`${apiBase}/api/platform-info`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : {}))
      .then((data: { supportEmail?: string; platformNotice?: string }) =>
        setInfo(data),
      )
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  if (!info.supportEmail && !info.platformNotice) return null;
  return (
    <aside className="notice" aria-label="Platform information">
      {info.platformNotice && <p>{info.platformNotice}</p>}
      {info.supportEmail && (
        <p>
          Platform support{" "}
          <a className="text-link" href={`mailto:${info.supportEmail}`}>
            {info.supportEmail}
          </a>
        </p>
      )}
    </aside>
  );
}

export function ProfileReportForm({ profileId }: { profileId: string }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`${apiBase}/api/reports`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "profile",
          targetId: profileId,
          reason: values.get("reason"),
          details: values.get("details"),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          response.status === 401
            ? "Sign in to submit a report."
            : (result.message ?? "Your report could not be submitted."),
        );
      form.reset();
      setMessage("Your report was sent to the moderation team.");
    } catch (reason) {
      setMessage(
        reason instanceof Error
          ? reason.message
          : "Your report could not be submitted.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="profile-report">
      <summary>Report this profile</summary>
      <form className="safety-report-form" onSubmit={submit}>
        <label>
          Reason
          <select name="reason" required>
            <option value="professional_misconduct">
              Professional misconduct
            </option>
            <option value="harassment">Harassment</option>
            <option value="abuse">Abuse</option>
            <option value="threats">Threats</option>
            <option value="unsafe_behavior">Unsafe behavior</option>
            <option value="self_harm_concern">Self-harm concern</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>
          Additional context (optional)
          <textarea name="details" maxLength={4000} rows={3} />
        </label>
        <button className="button" disabled={busy}>
          {busy ? "Sending…" : "Send report"}
        </button>
        {message && <p role="status">{message}</p>}
      </form>
    </details>
  );
}

function SafetyActivity() {
  const [reports, setReports] = useState<PersonalReport[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      fetch(`${apiBase}/api/reports`, {
        credentials: "include",
        signal: controller.signal,
      }),
      fetch(`${apiBase}/api/blocks`, {
        credentials: "include",
        signal: controller.signal,
      }),
    ])
      .then(async ([reportResponse, blockResponse]) => {
        if (reportResponse.status === 401 || blockResponse.status === 401) {
          setSignedIn(false);
          return;
        }
        if (!reportResponse.ok || !blockResponse.ok)
          throw new Error("Your safety activity could not be loaded.");
        const reportData = (await reportResponse.json()) as {
          reports: PersonalReport[];
        };
        const blockData = (await blockResponse.json()) as { blocks: Block[] };
        setReports(reportData.reports ?? []);
        setBlocks(blockData.blocks ?? []);
        setSignedIn(true);
        setError("");
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Your safety activity could not be loaded.");
      });
    return () => controller.abort();
  }, [revision]);

  async function unblock(userId: string) {
    try {
      const response = await fetch(
        `${apiBase}/api/blocks/${encodeURIComponent(userId)}`,
        {
          method: "DELETE",
          credentials: "include",
        },
      );
      if (!response.ok) throw new Error("The account could not be unblocked.");
      setNotice("Account unblocked.");
      setRevision((value) => value + 1);
    } catch {
      setError("The account could not be unblocked.");
    }
  }

  return (
    <section className="safety-activity" aria-label="Your safety activity">
      <p className="eyebrow">YOUR ACCOUNT</p>
      <h2>Reports and blocked accounts</h2>
      {signedIn === false && (
        <p>
          <Link className="text-link" to="/login">
            Sign in
          </Link>{" "}
          to view your safety activity.
        </p>
      )}
      {error && (
        <p role="alert" className="notice notice-coral">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {signedIn && (
        <div className="safety-guidance-grid">
          <article className="content-card">
            <h3>Your reports</h3>
            {reports.length ? (
              <ul>
                {reports.map((report) => (
                  <li key={report.id}>
                    {report.reason.replaceAll("_", " ")} ·{" "}
                    {report.status.replaceAll("_", " ")} ·{" "}
                    {new Date(report.createdAt).toLocaleDateString()}
                  </li>
                ))}
              </ul>
            ) : (
              <p>You have not submitted any reports.</p>
            )}
          </article>
          <article className="content-card">
            <h3>Blocked accounts</h3>
            {blocks.length ? (
              <ul>
                {blocks.map((block) => (
                  <li key={block.id}>
                    <span>
                      Account ending in {block.blockedUserId.slice(-6)}
                    </span>{" "}
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => void unblock(block.blockedUserId)}
                    >
                      Unblock
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No accounts are blocked.</p>
            )}
          </article>
        </div>
      )}
    </section>
  );
}

export function SafetyPage() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const targetType = String(values.targetType);
    const targetId = String(values.targetId).trim();
    const body = {
      targetType,
      targetId,
      reason: values.reason,
      details: String(values.details ?? "").trim(),
      ...(targetType === "user" ? { reportedUserId: targetId } : {}),
    };
    try {
      const response = await fetch(`${apiBase}/api/reports`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          response.status === 401
            ? "Please sign in before submitting a report."
            : (result.message ?? "Your report could not be submitted."),
        );
      form.reset();
      setMessage("Your report was sent to the moderation team.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Your report could not be submitted.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="safety-page">
      <header className="safety-page-hero">
        <p className="eyebrow">
          <ShieldCheck size={15} /> SAFETY AND SUPPORT
        </p>
        <h1>Your safety matters.</h1>
        <div className="safety-emergency-notice">
          <AlertTriangle size={22} />
          <div>
            <strong>PERSPECTIVES is not an emergency service.</strong>
            <p>
              If you or someone else is in immediate danger, contact your local
              emergency service or crisis service now, or reach out to a trusted
              person who can stay with you.
            </p>
          </div>
        </div>
        <Link className="button" to="/crisis-support">
          Find crisis support information
        </Link>
      </header>
      <PlatformNotice />
      <section className="safety-guidance-grid">
        <article className="content-card">
          <ShieldCheck />
          <h2>Professional care with boundaries</h2>
          <p>
            PERSPECTIVES does not diagnose, decide whether someone is suicidal,
            or replace emergency, medical or psychological care.
          </p>
        </article>
        <article className="content-card">
          <HeartHandshake />
          <h2>Faith is your choice</h2>
          <p>
            Prayer and Scripture are optional spiritual resources. You choose
            whether faith belongs in your support experience.
          </p>
        </article>
        <article className="content-card">
          <AlertTriangle />
          <h2>Report unsafe behavior</h2>
          <p>
            Reports are reviewed by the moderation team. The platform cannot
            provide immediate intervention.
          </p>
        </article>
      </section>
      <section className="safety-report-section">
        <div>
          <p className="eyebrow">MODERATION</p>
          <h2>Send a report</h2>
          <p>
            Use this form for harassment, abuse, threats, professional
            misconduct, unsafe behavior, self-harm concerns, or another platform
            safety concern. Share only information needed to review it.
          </p>
        </div>
        <form className="form-card safety-report-form" onSubmit={submit}>
          <label>
            What are you reporting?
            <select name="targetType">
              <option value="user">A person</option>
              <option value="message">A message</option>
              <option value="profile">A profile</option>
            </select>
          </label>
          <label>
            Target ID
            <input
              name="targetId"
              required
              minLength={24}
              maxLength={24}
              placeholder="Copy the relevant user, message or profile ID"
            />
          </label>
          <label>
            Reason
            <select name="reason" required>
              <option value="harassment">Harassment</option>
              <option value="abuse">Abuse</option>
              <option value="threats">Threats</option>
              <option value="professional_misconduct">
                Professional misconduct
              </option>
              <option value="unsafe_behavior">Unsafe behavior</option>
              <option value="self_harm_concern">Self-harm concern</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label>
            Additional context (optional)
            <textarea
              name="details"
              rows={4}
              maxLength={4000}
              placeholder="Avoid including unnecessary health details."
            />
          </label>
          <button className="button" disabled={busy}>
            {busy ? "Sending…" : "Send report"}
          </button>
          {message && (
            <p role="status" className="safety-form-status">
              {message}
            </p>
          )}
        </form>
      </section>
      <SafetyActivity />
    </main>
  );
}

export function CrisisSupportPage() {
  const [resources, setResources] = useState<CrisisResource[]>([]);
  const [country, setCountry] = useState("");
  const [countryInput, setCountryInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void fetch(
      `${apiBase}/api/crisis-resources${country ? `?country=${encodeURIComponent(country)}` : ""}`,
    )
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok)
          throw new Error(
            body.message ?? "Crisis resources could not be loaded.",
          );
        return body as { resources?: CrisisResource[] };
      })
      .then((body) => {
        if (active) {
          setResources(body.resources ?? []);
          setError("");
        }
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Crisis resources could not be loaded.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [country]);
  return (
    <main className="crisis-page">
      <header className="crisis-page-hero">
        <p className="eyebrow">IMMEDIATE SUPPORT</p>
        <h1>You deserve help right now.</h1>
        <div className="safety-emergency-notice">
          <AlertTriangle size={22} />
          <div>
            <strong>PERSPECTIVES is not an emergency service.</strong>
            <p>
              If there is immediate danger or a medical emergency, call your
              local emergency number or go to the nearest emergency department.
              If you can, tell a trusted person and ask them to stay with you
              while you seek help.
            </p>
          </div>
        </div>
        <p>
          Do not wait for an in-app reply in an emergency. If local emergency
          services are not accessible, contact a trusted person, nearby clinic
          or community health service who can help you reach immediate care.
        </p>
      </header>
      <section className="crisis-directory">
        <div className="crisis-directory-heading">
          <div>
            <p className="eyebrow">LOCAL DIRECTORY</p>
            <h2>Support services</h2>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const next = countryInput.trim().toUpperCase();
              if (next !== country) {
                setLoading(true);
                setError("");
                setCountry(next);
              }
            }}
          >
            <label>
              Country code
              <input
                value={countryInput}
                onChange={(event) => setCountryInput(event.target.value)}
                maxLength={2}
                placeholder="For example, NG"
              />
            </label>
            <button className="button button-secondary" type="submit">
              Filter
            </button>
          </form>
        </div>
        <p>
          For a broader directory of local emotional support services, visit{" "}
          <a className="text-link" href="https://findahelpline.com/">
            Find A Helpline
          </a>
          .
        </p>
        {loading && <p role="status">Loading support services…</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && resources.length === 0 && !error && (
          <article className="content-card">
            <h3>No listed local services</h3>
            <p>
              Use your local emergency number, visit the nearest emergency
              department, or contact a trusted person or nearby health service.
              This directory may not include every available service.
            </p>
          </article>
        )}
        <div className="crisis-resource-list">
          {resources.map((item) => (
            <article className="crisis-resource-card" key={item.id}>
              <div>
                <span>
                  {item.serviceType || "Support service"}
                  {item.country ? ` · ${item.country}` : ""}
                </span>
                <h3>{item.title}</h3>
                <p>{item.summary}</p>
                <p>{item.content}</p>
              </div>
              {item.emergencyNumber && (
                <a
                  className="button"
                  href={`tel:${item.emergencyNumber.replace(/[^+\d]/g, "")}`}
                >
                  Call {item.emergencyNumber}
                </a>
              )}
            </article>
          ))}
        </div>
      </section>
      <Link className="text-link" to="/safety">
        Back to safety information
      </Link>
    </main>
  );
}

export function AdminModerationPage() {
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [status, setStatus] = useState("open");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    void fetch(
      `${apiBase}/api/admin/moderation/reports?status=${encodeURIComponent(status)}`,
      { credentials: "include" },
    )
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok)
          throw new Error(body.message ?? "Administrator access is required.");
        return body as { reports?: ModerationReport[] };
      })
      .then((body) => {
        if (active) {
          setReports(body.reports ?? []);
          setError("");
        }
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Reports could not be loaded.",
          );
      });
    return () => {
      active = false;
    };
  }, [status, refresh]);
  async function update(reportId: string, nextStatus: string) {
    const notes = window.prompt("Optional internal moderation note");
    if (notes === null) return;
    setError("");
    try {
      const response = await fetch(
        `${apiBase}/api/admin/moderation/reports/${encodeURIComponent(reportId)}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: nextStatus,
            ...(notes ? { notes } : {}),
          }),
        },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          result.message ?? "Report status could not be updated.",
        );
      setRefresh((value) => value + 1);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Report status could not be updated.",
      );
    }
  }
  return (
    <section className="moderation-page">
      <header>
        <p className="eyebrow">ADMIN · SAFETY</p>
        <h1>Moderation queue</h1>
        <p>
          Review user reports with care. Report details are private and should
          only be accessed when needed for moderation.
        </p>
      </header>
      <label className="moderation-filter">
        Status
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          {[
            ["open", "Open"],
            ["under_review", "Under review"],
            ["action_taken", "Action taken"],
            ["resolved", "Resolved"],
            ["dismissed", "Dismissed"],
          ].map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p role="alert" className="notice notice-coral">
          {error}
        </p>
      )}
      {reports.length === 0 && !error && (
        <p className="content-card">No reports in this queue.</p>
      )}
      <div className="moderation-report-list">
        {reports.map((report) => (
          <article className="moderation-report-card" key={report.id}>
            <div className="moderation-report-heading">
              <span className="status-pill">
                {report.status.replaceAll("_", " ")}
              </span>
              <time>{new Date(report.createdAt).toLocaleString()}</time>
            </div>
            <h2>{report.reason.replaceAll("_", " ")}</h2>
            <p>
              Reported item: {report.targetType} · {report.targetId}
            </p>
            {report.reportedUserId && (
              <p>Reported user ID: {report.reportedUserId}</p>
            )}
            {report.details && <blockquote>{report.details}</blockquote>}
            <div className="moderation-actions">
              {report.status === "open" && (
                <button
                  className="button button-secondary"
                  onClick={() => void update(report.id, "under_review")}
                >
                  Start review
                </button>
              )}
              <button
                className="button button-secondary"
                onClick={() => void update(report.id, "action_taken")}
              >
                Action taken
              </button>
              <button
                className="button"
                onClick={() => void update(report.id, "resolved")}
              >
                Resolve
              </button>
              <button
                className="button button-secondary"
                onClick={() => void update(report.id, "dismissed")}
              >
                Dismiss
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
