import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { apiBase } from "./api";
import {
  resourceCategoryName,
  resourceCategoryOptions,
  type ResourceCategory,
} from "./resourceCategories";
type Resource = {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: ResourceCategory;
  scriptureReference?: string;
  published: boolean;
  publishedAt?: string;
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBase}/api${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(body.message ?? "This request could not be completed.");
  return body as T;
}

function FaithDisclaimer() {
  return (
    <aside className="faith-resource-disclaimer">
      <ShieldCheck size={19} />
      <p>
        These resources are optional spiritual support. Scripture and prayer do
        not replace professional psychological or medical care. You choose
        whether faith is part of your support.
      </p>
    </aside>
  );
}

export function ChristianResourcesPage() {
  const { id } = useParams();
  const [resources, setResources] = useState<Resource[]>([]);
  const [resource, setResource] = useState<Resource | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError("");
      const path = id
        ? `/resources/${encodeURIComponent(id)}`
        : `/resources?${new URLSearchParams({ ...(search.trim() ? { search: search.trim() } : {}), ...(category ? { category } : {}) })}`;
      void api<{ resources?: Resource[]; resource?: Resource }>(path)
        .then((result) => {
          if (!active) return;
          if (id) setResource(result.resource ?? null);
          else setResources(result.resources ?? []);
        })
        .catch((reason: unknown) => {
          if (active)
            setError(
              reason instanceof Error
                ? reason.message
                : "Resources could not be loaded.",
            );
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [id, search, category]);

  if (id)
    return (
      <main className="faith-resources-page">
        <div className="faith-resources-reading">
          <Link className="faith-back-link" to="/resources">
            <ArrowLeft size={17} /> All resources
          </Link>
          {loading && <p role="status">Loading resource…</p>}
          {error && (
            <p className="notice notice-coral" role="alert">
              {error}
            </p>
          )}
          {!loading && resource && (
            <article>
              <span className="faith-resource-category">
                {resourceCategoryName(resource.category)}
              </span>
              <h1>{resource.title}</h1>
              <p className="faith-resource-summary">{resource.summary}</p>
              {resource.scriptureReference && (
                <p className="faith-scripture-reference">
                  Optional reflection: {resource.scriptureReference}
                </p>
              )}
              <FaithDisclaimer />
              <div className="faith-resource-content">{resource.content}</div>
              <p className="faith-inline-note">
                Take what is helpful and leave what is not. You are welcome to
                discuss faith with a professional only if you choose.
              </p>
            </article>
          )}
        </div>
      </main>
    );

  return (
    <main className="faith-resources-page">
      <header className="faith-resources-hero">
        <p className="eyebrow">
          <Sparkles size={15} /> OPTIONAL FAITH RESOURCES
        </p>
        <h1>Reflection, in your own time.</h1>
        <p>
          Thoughtful Christian resources for moments when faith is a welcome
          part of your day.
        </p>
        <FaithDisclaimer />
      </header>
      <section
        className="faith-resource-browser"
        aria-label="Browse Christian resources"
      >
        <div className="faith-resource-filters">
          <label className="faith-resource-search">
            <Search size={18} />
            <span className="sr-only">Search resources</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search reflections and topics"
            />
          </label>
          <label className="faith-category-select">
            <span className="sr-only">Filter by category</span>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">All topics</option>
              {resourceCategoryOptions.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {loading && (
          <p role="status" className="faith-resource-feedback">
            Finding resources…
          </p>
        )}
        {error && (
          <p role="alert" className="notice notice-coral">
            {error}
          </p>
        )}
        {!loading && !error && resources.length === 0 && (
          <div className="faith-resource-empty">
            <BookOpen size={26} />
            <h2>No resources found</h2>
            <p>
              Try another search or topic. Resources are reviewed before
              publication.
            </p>
          </div>
        )}
        <div className="faith-resource-grid">
          {resources.map((item) => (
            <article className="faith-resource-card" key={item.id}>
              <span className="faith-resource-category">
                {resourceCategoryName(item.category)}
              </span>
              <h2>{item.title}</h2>
              <p>{item.summary}</p>
              {item.scriptureReference && (
                <small>{item.scriptureReference}</small>
              )}
              <Link
                to={`/resources/${encodeURIComponent(item.id)}`}
                className="faith-resource-read"
              >
                Read reflection <span aria-hidden="true">→</span>
              </Link>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

const emptyForm = {
  title: "",
  summary: "",
  content: "",
  category: "hope" as ResourceCategory,
  scriptureReference: "",
};
export function AdminChristianResourcesPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    try {
      const result = await api<{ resources: Resource[] }>(
        "/resources/admin/manage",
      );
      setResources(result.resources);
      setError("");
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Admin access is required.",
      );
    }
  }
  useEffect(() => {
    let active = true;
    void api<{ resources: Resource[] }>("/resources/admin/manage")
      .then((result) => {
        if (active) setResources(result.resources);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Admin access is required.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api<{ resource: Resource }>(
        `/resources/admin/manage${editingId ? `/${encodeURIComponent(editingId)}` : ""}`,
        { method: editingId ? "PATCH" : "POST", body: JSON.stringify(form) },
      );
      setNotice(
        editingId
          ? "Resource updated."
          : "Draft created. Review it, then publish when ready.",
      );
      setForm(emptyForm);
      setEditingId("");
      await load();
      if (result.resource.published) setNotice("Resource saved.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Resource could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function togglePublished(item: Resource) {
    setError("");
    try {
      await api(
        `/resources/admin/manage/${encodeURIComponent(item.id)}/publish`,
        {
          method: "PATCH",
          body: JSON.stringify({ published: !item.published }),
        },
      );
      setNotice(
        item.published ? "Resource unpublished." : "Resource published.",
      );
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Publish status could not be changed.",
      );
    }
  }
  async function remove(item: Resource) {
    if (!window.confirm(`Delete “${item.title}”? This cannot be undone.`))
      return;
    try {
      await api(`/resources/admin/manage/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      setResources((current) =>
        current.filter((entry) => entry.id !== item.id),
      );
      setNotice("Resource deleted.");
      if (editingId === item.id) {
        setEditingId("");
        setForm(emptyForm);
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Resource could not be deleted.",
      );
    }
  }
  return (
    <section className="faith-admin-page">
      <header>
        <p className="eyebrow">ADMIN · CONTENT</p>
        <h1>Christian resources</h1>
        <p>
          Review faith resources for optional, respectful language before
          publishing.
        </p>
        <FaithDisclaimer />
      </header>
      {(error || notice) && (
        <p
          className={error ? "notice notice-coral" : "faith-admin-notice"}
          role={error ? "alert" : "status"}
        >
          {error || notice}
        </p>
      )}
      <div className="faith-admin-grid">
        <form className="faith-admin-form" onSubmit={save}>
          <h2>{editingId ? "Edit resource" : "Create a resource"}</h2>
          <label>
            Title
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
              minLength={10}
              maxLength={1000}
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
            />
          </label>
          <label>
            Category
            <select
              value={form.category}
              onChange={(e) =>
                setForm({
                  ...form,
                  category: e.target.value as ResourceCategory,
                })
              }
            >
              {resourceCategoryOptions.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Optional Scripture reference
            <input
              maxLength={200}
              value={form.scriptureReference}
              onChange={(e) =>
                setForm({ ...form, scriptureReference: e.target.value })
              }
            />
          </label>
          <label>
            Resource text
            <textarea
              required
              minLength={20}
              maxLength={20000}
              rows={10}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
            />
          </label>
          <p className="faith-admin-guidance">
            Do not frame faith as a cause or cure for mental illness. Never
            advise stopping treatment or medication.
          </p>
          <div className="faith-admin-actions">
            <button className="button" disabled={busy}>
              {busy ? "Saving…" : editingId ? "Save changes" : "Save draft"}
            </button>
            {editingId && (
              <button
                type="button"
                className="button button-secondary"
                onClick={() => {
                  setForm(emptyForm);
                  setEditingId("");
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
        <section className="faith-admin-list">
          <h2>
            Resource library <span>{resources.length}</span>
          </h2>
          {resources.length === 0 ? (
            <p>No resources have been created.</p>
          ) : (
            resources.map((item) => (
              <article className="faith-admin-resource" key={item.id}>
                <div>
                  <span className="faith-resource-category">
                    {resourceCategoryName(item.category)}
                  </span>
                  <h3>{item.title}</h3>
                  <small>{item.published ? "Published" : "Draft"}</small>
                </div>
                <div className="faith-admin-actions">
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => {
                      setEditingId(item.id);
                      setForm({
                        title: item.title,
                        summary: item.summary,
                        content: item.content,
                        category: item.category,
                        scriptureReference: item.scriptureReference ?? "",
                      });
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => void togglePublished(item)}
                  >
                    {item.published ? "Unpublish" : "Publish"}
                  </button>
                  <button
                    type="button"
                    className="faith-delete-button"
                    aria-label={`Delete ${item.title}`}
                    onClick={() => void remove(item)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    </section>
  );
}
