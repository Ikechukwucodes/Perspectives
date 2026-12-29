import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { apiBase } from "./api";

type Patient = {
  id: string;
  name: string;
  accountStatus: string;
  reviewStatus: string;
  createdAt: string;
};
type Appointment = {
  id: string;
  startTime: string;
  endTime: string;
  status: string;
  sessionType?: string;
  timezone?: string;
};
type Settings = { supportEmail: string; platformNotice: string };
type Page = "patients" | "appointments" | "settings";

async function adminRequest(path: string, method = "GET", body?: unknown) {
  const response = await fetch(`${apiBase}/api/admin${path}`, {
    method,
    credentials: "include",
    ...(body
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const result = await response.json().catch(() => ({}));
  if (response.status === 401 || response.status === 403)
    throw new Error("Administrator sign in is required.");
  if (!response.ok)
    throw new Error(result.message ?? "The operation could not be completed.");
  return result as {
    patients?: Patient[];
    appointments?: Appointment[];
    settings?: Settings;
    pages?: number;
    total?: number;
  };
}

function date(value: string, timezone?: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
      ...(timezone ? { timeZone: timezone } : {}),
    }).format(new Date(value));
  } catch {
    return new Date(value).toLocaleString();
  }
}

export function AdminOperationsPage({ page }: { page: Page }) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [settings, setSettings] = useState<Settings>({
    supportEmail: "",
    platformNotice: "",
  });
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    void adminRequest(
      `/${page}${page === "settings" ? "" : `?page=${currentPage}`}`,
    )
      .then((result) => {
        if (!active) return;
        setPatients(result.patients ?? []);
        setAppointments(result.appointments ?? []);
        if (result.settings) setSettings(result.settings);
        setLoaded(true);
        setPages(result.pages ?? 0);
        setTotal(result.total ?? 0);
        setError("");
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Unable to load this view.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, currentPage, revision]);

  async function update(path: string, body: unknown, success: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await adminRequest(path, "PATCH", body);
      setNotice(success);
      setLoading(true);
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "The operation could not be completed.",
      );
    } finally {
      setBusy(false);
    }
  }

  function changePage(next: number) {
    setLoading(true);
    setCurrentPage(next);
  }
  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void update("/settings", settings, "Platform settings saved.");
  }

  return (
    <section className="admin-content">
      <div className="admin-heading">
        <div>
          <p className="eyebrow">Administrator workspace</p>
          <h2>
            {page === "patients"
              ? "Patients"
              : page === "appointments"
                ? "Appointments"
                : "Platform settings"}
          </h2>
        </div>
      </div>
      {loading && <p role="status">Loading…</p>}
      {error && (
        <p role="alert" className="notice notice-coral">
          {error}{" "}
          {error.includes("sign in") && (
            <Link className="text-link" to="/login">
              Sign in
            </Link>
          )}
        </p>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      {!loading && page === "patients" && (
        <>
          <p>
            Review account records and flag operational follow up. Clinical
            intake and messages are excluded.
          </p>
          <div className="admin-list">
            {patients.map((patient) => (
              <article
                className="content-card admin-application"
                key={patient.id}
              >
                <div>
                  <h3>{patient.name}</h3>
                  <p>
                    {patient.accountStatus} · Joined{" "}
                    {new Date(patient.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <label>
                  Review status{" "}
                  <select
                    disabled={busy}
                    value={patient.reviewStatus}
                    onChange={(event) =>
                      void update(
                        `/patients/${encodeURIComponent(patient.id)}/review`,
                        { status: event.target.value },
                        "Patient review status saved.",
                      )
                    }
                  >
                    <option value="unreviewed">Unreviewed</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="follow_up">Follow up</option>
                  </select>
                </label>
              </article>
            ))}
          </div>
          {!patients.length && !error && <p>No patients found.</p>}
        </>
      )}
      {!loading && page === "appointments" && (
        <>
          <p>
            Review scheduling status and manage cancellations. Clinical notes
            are excluded.
          </p>
          <div className="admin-list">
            {appointments.map((item) => (
              <article className="content-card admin-application" key={item.id}>
                <div>
                  <p className="eyebrow">{item.status.replaceAll("_", " ")}</p>
                  <h3>{date(item.startTime, item.timezone)}</h3>
                  <p>
                    {item.sessionType || "Session"} ·{" "}
                    {item.timezone || "Local time"}
                  </p>
                </div>
                {["requested", "confirmed", "rescheduled"].includes(
                  item.status,
                ) && (
                  <button
                    className="button button-secondary"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Cancel this appointment?"))
                        void update(
                          `/appointments/${encodeURIComponent(item.id)}/cancel`,
                          {},
                          "Appointment cancelled.",
                        );
                    }}
                  >
                    Cancel appointment
                  </button>
                )}
              </article>
            ))}
          </div>
          {!appointments.length && !error && <p>No appointments found.</p>}
        </>
      )}
      {!loading && page === "settings" && loaded && (
        <form className="faith-admin-form" onSubmit={saveSettings}>
          <label>
            Public support email
            <input
              type="email"
              maxLength={254}
              value={settings.supportEmail}
              onChange={(event) =>
                setSettings({ ...settings, supportEmail: event.target.value })
              }
            />
          </label>
          <label>
            Public platform notice
            <textarea
              maxLength={1000}
              rows={4}
              value={settings.platformNotice}
              onChange={(event) =>
                setSettings({ ...settings, platformNotice: event.target.value })
              }
            />
          </label>
          <button className="button" disabled={busy}>
            {busy ? "Saving…" : "Save settings"}
          </button>
        </form>
      )}
      {!loading && page !== "settings" && pages > 0 && (
        <nav className="admin-pagination" aria-label="Pagination">
          <button
            className="button button-secondary"
            disabled={currentPage <= 1}
            onClick={() => changePage(currentPage - 1)}
          >
            Previous
          </button>
          <span>
            Page {currentPage} of {pages} · {total} records
          </span>
          <button
            className="button button-secondary"
            disabled={currentPage >= pages}
            onClick={() => changePage(currentPage + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
