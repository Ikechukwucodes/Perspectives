import { useEffect, useState, type FormEvent } from "react";
import { apiBase } from "./api";

type ResourceForm = {
  title: string;
  summary: string;
  content: string;
  country: string;
  emergencyNumber: string;
  serviceType: string;
};
type Resource = ResourceForm & { _id: string; published: boolean };

const empty: ResourceForm = {
  title: "",
  summary: "",
  content: "",
  country: "",
  emergencyNumber: "",
  serviceType: "",
};

async function callAdmin(path: string, method = "GET", body?: unknown) {
  const response = await fetch(`${apiBase}/api/admin/crisis-resources${path}`, {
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
  if (!response.ok)
    throw new Error(
      result.message ?? "The resource action could not be completed.",
    );
  return result as { resources?: Resource[] };
}

export function CrisisResourceAdminPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [form, setForm] = useState<ResourceForm>(empty);
  const [editing, setEditing] = useState("");
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    void callAdmin("")
      .then((result) => {
        if (active) setResources(result.resources ?? []);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Unable to load resources.",
          );
      });
    return () => {
      active = false;
    };
  }, [revision]);

  async function action(
    path: string,
    method: string,
    body: unknown,
    success: string,
  ) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await callAdmin(path, method, body);
      setNotice(success);
      setRevision((value) => value + 1);
      return true;
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "The resource action could not be completed.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await action(
      editing ? `/${encodeURIComponent(editing)}` : "",
      editing ? "PATCH" : "POST",
      form,
      "Resource saved.",
    );
    if (saved) {
      setEditing("");
      setForm(empty);
    }
  }

  function edit(item: Resource) {
    setEditing(item._id);
    setForm({
      title: item.title,
      summary: item.summary,
      content: item.content,
      country: item.country ?? "",
      emergencyNumber: item.emergencyNumber ?? "",
      serviceType: item.serviceType ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <section className="faith-admin-page">
      <header>
        <p className="eyebrow">ADMIN · SAFETY</p>
        <h1>Crisis resources</h1>
        <p>
          Maintain local support listings. Confirm contact details with the
          service before publishing and keep them current.
        </p>
      </header>
      {error && (
        <p role="alert" className="notice notice-coral">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="faith-admin-notice">
          {notice}
        </p>
      )}
      <div className="faith-admin-grid">
        <form className="faith-admin-form" onSubmit={save}>
          <h2>{editing ? "Edit listing" : "Create a listing"}</h2>
          <label>
            Service name
            <input
              required
              minLength={3}
              maxLength={200}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </label>
          <label>
            Summary
            <textarea
              required
              minLength={5}
              maxLength={1000}
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
            />
          </label>
          <label>
            Details and hours
            <textarea
              required
              minLength={5}
              maxLength={20000}
              rows={5}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
            />
          </label>
          <label>
            Country code (leave blank for global)
            <input
              maxLength={2}
              value={form.country}
              onChange={(e) =>
                setForm({ ...form, country: e.target.value.toUpperCase() })
              }
              placeholder="NG"
            />
          </label>
          <label>
            Phone number (optional)
            <input
              maxLength={100}
              value={form.emergencyNumber}
              onChange={(e) =>
                setForm({ ...form, emergencyNumber: e.target.value })
              }
            />
          </label>
          <label>
            Service type
            <input
              maxLength={120}
              value={form.serviceType}
              onChange={(e) =>
                setForm({ ...form, serviceType: e.target.value })
              }
              placeholder="Crisis helpline"
            />
          </label>
          <div className="faith-admin-actions">
            <button className="button" disabled={busy}>
              {editing ? "Save changes" : "Save draft"}
            </button>
            {editing && (
              <button
                className="button button-secondary"
                type="button"
                onClick={() => {
                  setEditing("");
                  setForm(empty);
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
        <section className="faith-admin-list">
          <h2>
            Listings <span>{resources.length}</span>
          </h2>
          {!resources.length && <p>No crisis resources have been created.</p>}
          {resources.map((item) => (
            <article className="faith-admin-resource" key={item._id}>
              <div>
                <small>
                  {item.published ? "Published" : "Draft"} ·{" "}
                  {item.country || "Global"}
                </small>
                <h3>{item.title}</h3>
              </div>
              <div className="faith-admin-actions">
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={busy}
                  onClick={() => edit(item)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={busy}
                  onClick={() =>
                    void action(
                      `/${encodeURIComponent(item._id)}/publish`,
                      "PATCH",
                      { published: !item.published },
                      item.published
                        ? "Listing unpublished."
                        : "Listing published.",
                    )
                  }
                >
                  {item.published ? "Unpublish" : "Publish"}
                </button>
                <button
                  type="button"
                  className="faith-delete-button"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("Delete this listing?"))
                      void action(
                        `/${encodeURIComponent(item._id)}`,
                        "DELETE",
                        undefined,
                        "Listing deleted.",
                      );
                  }}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </section>
      </div>
    </section>
  );
}
