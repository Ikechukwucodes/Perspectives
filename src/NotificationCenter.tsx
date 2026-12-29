import { useEffect, useState } from "react";
import type { Socket } from "socket.io-client";
import {
  Bell,
  CheckCheck,
  Circle,
  LoaderCircle,
  Settings2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { apiBase } from "./api";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  link?: string;
  readAt: string | null;
  createdAt: string;
};
type Preferences = {
  inAppEnabled: boolean;
  realtimeEnabled: boolean;
  emailEnabled: boolean;
  disabledEvents: string[];
};
const defaults: Preferences = {
  inAppEnabled: true,
  realtimeEnabled: true,
  emailEnabled: false,
  disabledEvents: [],
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBase}/api/notifications${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  if (!response.ok)
    throw new Error(
      response.status === 401
        ? "Sign in to view your notifications."
        : "Notifications could not be loaded.",
    );
  return response.json() as Promise<T>;
}

async function fetchNotificationState() {
  const [list, prefs] = await Promise.all([
    request<{ notifications: NotificationItem[]; unread: number }>("?limit=50"),
    request<{ preferences: Preferences }>("/preferences"),
  ]);
  return { list, preferences: prefs.preferences };
}

export function NotificationBell() {
  const [unread, setUnread] = useState(0);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let active = true;
    let socket: Socket | undefined;
    void fetch(`${apiBase}/api/auth/me`, { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) return undefined;
        if (active) setVisible(true);
        return request<{ unread: number }>("/unread-count");
      })
      .then(async (data) => {
        if (!active || !data) return;
        setUnread(data.unread);
        const { io } = await import("socket.io-client");
        if (!active) return;
        socket = io(apiBase || window.location.origin, {
          withCredentials: true,
          transports: ["websocket", "polling"],
        });
        socket.on("notification_received", () =>
          setUnread((count) => count + 1),
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
      socket?.disconnect();
    };
  }, []);
  if (!visible) return null;
  return (
    <Link
      className="notification-bell"
      to="/notifications"
      aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
    >
      <Bell size={18} aria-hidden="true" />
      {unread > 0 && (
        <span className="notification-count">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}

export function NotificationCenter() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [preferences, setPreferences] = useState<Preferences>(defaults);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchNotificationState()
      .then(({ list, preferences: nextPreferences }) => {
        if (!active) return;
        setItems(list.notifications);
        setUnread(list.unread);
        setPreferences(nextPreferences);
        setAuthenticated(true);
      })
      .catch((caught: unknown) => {
        if (active)
          setError(
            caught instanceof Error
              ? caught.message
              : "Notifications could not be loaded.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    let socket: Socket | undefined;
    void import("socket.io-client")
      .then(({ io }) => {
        if (!active) return;
        socket = io(apiBase || window.location.origin, {
          withCredentials: true,
          transports: ["websocket", "polling"],
        });
        socket.on("notification_received", (item: NotificationItem) => {
          setItems((current) =>
            [item, ...current.filter((entry) => entry.id !== item.id)].slice(
              0,
              50,
            ),
          );
          setUnread((count) => count + 1);
        });
      })
      .catch(() => undefined);
    return () => {
      active = false;
      socket?.disconnect();
    };
  }, [authenticated]);
  async function markRead(item: NotificationItem) {
    if (item.readAt) return;
    try {
      const result = await request<{ notification: NotificationItem }>(
        `/${encodeURIComponent(item.id)}/read`,
        { method: "POST" },
      );
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? result.notification : entry,
        ),
      );
      setUnread((count) => Math.max(0, count - 1));
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not update notification.",
      );
    }
  }
  async function markAllRead() {
    try {
      await request("/read-all", { method: "POST" });
      setItems((current) =>
        current.map((item) => ({
          ...item,
          readAt: item.readAt ?? new Date().toISOString(),
        })),
      );
      setUnread(0);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not update notifications.",
      );
    }
  }
  async function savePreferences() {
    setSaved(false);
    setError("");
    try {
      await request("/preferences", {
        method: "PUT",
        body: JSON.stringify(preferences),
      });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Preferences could not be saved.",
      );
    }
  }
  return (
    <main className="notification-page">
      <header className="notification-page-heading">
        <div>
          <p className="eyebrow">YOUR ACCOUNT</p>
          <h1>Notifications</h1>
          <p>Updates about your PERSPECTIVES account and appointments.</p>
        </div>
        <button
          className="button button-secondary"
          type="button"
          onClick={() => void markAllRead()}
          disabled={!unread}
        >
          <CheckCheck size={17} /> Mark all as read
        </button>
      </header>
      {error && (
        <p className="notification-error" role="alert">
          {error}{" "}
          {error.includes("Sign in") && <Link to="/login">Sign in</Link>}
        </p>
      )}
      <div className="notification-layout">
        <section
          className="notification-list-card"
          aria-labelledby="notification-list-title"
        >
          <div className="notification-card-heading">
            <div>
              <h2 id="notification-list-title">Your updates</h2>
              <span>{unread} unread</span>
            </div>
            <Bell size={19} aria-hidden="true" />
          </div>
          {loading ? (
            <p className="notification-empty">
              <LoaderCircle className="notification-spinner" size={20} />{" "}
              Loading notifications…
            </p>
          ) : items.length === 0 ? (
            <div className="notification-empty">
              <Bell size={26} />
              <strong>You’re all caught up</strong>
              <span>New account and appointment updates will appear here.</span>
            </div>
          ) : (
            <ul className="notification-list">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={
                    item.readAt
                      ? "notification-item"
                      : "notification-item is-unread"
                  }
                >
                  <Circle
                    className="notification-status-icon"
                    size={9}
                    fill="currentColor"
                    aria-label={item.readAt ? "Read" : "Unread"}
                  />
                  <div className="notification-item-copy">
                    <strong>{item.title}</strong>
                    <p>{item.body}</p>
                    <time dateTime={item.createdAt}>
                      {new Intl.DateTimeFormat(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(item.createdAt))}
                    </time>
                  </div>
                  {!item.readAt && (
                    <button
                      type="button"
                      className="notification-mark-read"
                      onClick={() => void markRead(item)}
                      aria-label={`Mark ${item.title} as read`}
                    >
                      Mark read
                    </button>
                  )}
                  {item.link && (
                    <Link
                      className="notification-open-link"
                      to={item.link}
                      onClick={() => void markRead(item)}
                      aria-label={`Open ${item.title}`}
                    >
                      Open
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section
          className="notification-preferences-card"
          aria-labelledby="notification-preferences-title"
        >
          <div className="notification-card-heading">
            <div>
              <Settings2 size={19} />
              <h2 id="notification-preferences-title">Preferences</h2>
            </div>
          </div>
          <p>
            Choose how PERSPECTIVES sends account updates. Email delivery will
            become active when an email provider is configured.
          </p>
          {(["inAppEnabled", "realtimeEnabled", "emailEnabled"] as const).map(
            (key) => (
              <label className="notification-preference" key={key}>
                <span>
                  <strong>
                    {key === "inAppEnabled"
                      ? "In-app notifications"
                      : key === "realtimeEnabled"
                        ? "Real-time updates"
                        : "Email notifications"}
                  </strong>
                  <small>
                    {key === "emailEnabled"
                      ? "Generic email alerts only; no private details."
                      : "Receive general account and service updates."}
                  </small>
                </span>
                <input
                  type="checkbox"
                  checked={preferences[key]}
                  onChange={(event) =>
                    setPreferences((current) => ({
                      ...current,
                      [key]: event.target.checked,
                    }))
                  }
                />
              </label>
            ),
          )}
          <button
            className="button notification-save"
            type="button"
            onClick={() => void savePreferences()}
          >
            {saved ? "Preferences saved" : "Save preferences"}
          </button>
        </section>
      </div>
    </main>
  );
}
