import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { io, type Socket } from "socket.io-client";
import { ThemeToggle } from "./Theme";
import { apiBase } from "./api";
import {
  ArrowLeft,
  ArrowUp,
  CheckCheck,
  Circle,
  LoaderCircle,
  MessageCircle,
  Search,
  ShieldCheck,
  Flag,
  Ban,
} from "lucide-react";
import { Link } from "react-router-dom";

type Conversation = {
  id: string;
  patientId: string;
  psychologistId: string;
  lastMessage?: string;
  lastMessageAt?: string;
};
type Message = {
  id: string;
  conversationId: string;
  senderId: string;
  receiverId: string;
  content: string;
  readAt?: string;
  createdAt: string;
};
type Ack<T = Record<string, unknown>> = { ok: boolean; error?: string } & T;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBase}/api${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    if (response.status === 401)
      throw new Error("Please sign in to open your private messages.");
    throw new Error(
      response.status === 404
        ? "This conversation is unavailable."
        : "We couldn’t load messaging right now.",
    );
  }
  return response.json() as Promise<T>;
}

function clock(value?: string): string {
  if (!value) return "";
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function MessagingPage({ role }: { role: "patient" | "psychologist" }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<Message[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [typing, setTyping] = useState(false);
  const [safetyActionMessage, setSafetyActionMessage] = useState("");
  const [reportReason, setReportReason] = useState("unsafe_behavior");
  const [online, setOnline] = useState(false);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const activeIdRef = useRef("");
  const conversationsRef = useRef<Conversation[]>([]);
  const roleRef = useRef(role);
  const isTypingRef = useRef(false);
  const typingTimer = useRef<number | undefined>(undefined);
  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeId,
  );
  const carePartnerId = activeConversation
    ? role === "patient"
      ? activeConversation.psychologistId
      : activeConversation.patientId
    : "";

  async function reportCarePartner() {
    if (!carePartnerId) return;
    const response = await fetch(`${apiBase}/api/reports`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "user",
        targetId: carePartnerId,
        reportedUserId: carePartnerId,
        reason: reportReason,
      }),
    });
    const result = await response.json().catch(() => ({}));
    setSafetyActionMessage(
      response.ok
        ? "Your report was sent to the moderation team."
        : (result.message ?? "The report could not be sent."),
    );
  }

  async function blockCarePartner() {
    if (
      !carePartnerId ||
      !window.confirm(
        "Block this account? You will no longer be able to message each other.",
      )
    )
      return;
    const response = await fetch(`${apiBase}/api/blocks`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blockedUserId: carePartnerId }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setSafetyActionMessage(
        result.message ?? "This account could not be blocked.",
      );
      return;
    }
    socketRef.current?.emit("conversation_leave", { conversationId: activeId });
    setSafetyActionMessage(
      "This account is blocked. Messaging is unavailable for this conversation.",
    );
    setMessages([]);
  }
  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);
  useEffect(() => {
    conversationsRef.current = conversations;
    roleRef.current = role;
  }, [conversations, role]);

  const reloadConversations = useCallback(async () => {
    const result = await request<{ conversations: Conversation[] }>(
      "/conversations",
    );
    setConversations(result.conversations);
    setActiveId((current) => current || result.conversations[0]?.id || "");
  }, []);

  useEffect(() => {
    let cancelled = false;
    void request<{ conversations: Conversation[] }>("/conversations")
      .then((result) => {
        if (cancelled) return;
        setConversations(result.conversations);
        setActiveId(result.conversations[0]?.id ?? "");
      })
      .catch(
        (reason: unknown) =>
          !cancelled &&
          setError(
            reason instanceof Error
              ? reason.message
              : "Unable to load messages.",
          ),
      )
      .finally(() => !cancelled && setLoading(false));

    const socket = io(apiBase || window.location.origin, {
      withCredentials: true,
      autoConnect: true,
    });
    socketRef.current = socket;
    socket.on("connect", () => {
      setConnected(true);
      setError("");
      const conversationId = activeIdRef.current;
      if (conversationId)
        socket.emit(
          "conversation_join",
          { conversationId },
          (
            result: Ack<{ messages?: Message[]; nextBefore?: string | null }>,
          ) => {
            if (result.ok) {
              setMessages(result.messages ?? []);
              setNextBefore(result.nextBefore ?? null);
              socket.emit("message_read", { conversationId });
            }
          },
        );
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("connect_error", () =>
      setError(
        "Your private connection could not be established. Please sign in again or retry.",
      ),
    );
    socket.on("message_received", (incoming: Message) => {
      setConversations((items) =>
        items.map((item) =>
          item.id === incoming.conversationId
            ? {
                ...item,
                lastMessage: incoming.content.slice(0, 160),
                lastMessageAt: incoming.createdAt,
              }
            : item,
        ),
      );
      if (activeIdRef.current === incoming.conversationId) {
        setMessages((items) =>
          items.some((item) => item.id === incoming.id)
            ? items
            : [...items, incoming],
        );
        const conversation = conversationsRef.current.find(
          (item) => item.id === incoming.conversationId,
        );
        const currentUserId =
          roleRef.current === "patient"
            ? conversation?.patientId
            : conversation?.psychologistId;
        if (incoming.receiverId === currentUserId)
          socket.emit("message_read", {
            conversationId: incoming.conversationId,
          });
      }
    });
    socket.on(
      "message_read",
      (receipt: {
        conversationId: string;
        messageIds: string[];
        readAt: string;
      }) => {
        const messageIds = new Set(receipt.messageIds);
        setMessages((items) =>
          items.map((item) =>
            messageIds.has(item.id)
              ? { ...item, readAt: receipt.readAt }
              : item,
          ),
        );
      },
    );
    socket.on("typing_start", () => setTyping(true));
    socket.on("typing_stop", () => setTyping(false));
    socket.on("presence_update", (presence: { online: boolean }) =>
      setOnline(presence.online),
    );
    return () => {
      cancelled = true;
      window.clearTimeout(typingTimer.current);
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!activeId) return;
    const socket = socketRef.current;
    const join = () =>
      socket?.emit(
        "conversation_join",
        { conversationId: activeId },
        (result: Ack<{ messages?: Message[]; nextBefore?: string | null }>) => {
          if (!result.ok) {
            setError(result.error ?? "Conversation unavailable.");
            return;
          }
          setError("");
          setMessages(result.messages ?? []);
          setNextBefore(result.nextBefore ?? null);
          socket.emit("message_read", { conversationId: activeId });
        },
      );
    if (socket?.connected) join();
    else socket?.once("connect", join);
    return () => {
      if (socket?.connected)
        socket.emit("conversation_leave", { conversationId: activeId });
    };
  }, [activeId]);

  const changeConversation = (conversationId: string) => {
    if (activeIdRef.current && isTypingRef.current)
      socketRef.current?.emit("typing_stop", {
        conversationId: activeIdRef.current,
      });
    isTypingRef.current = false;
    setMessages([]);
    setMessage("");
    setSearchResults(null);
    setTyping(false);
    setNextBefore(null);
    setActiveId(conversationId);
  };

  const submitMessage = (event: FormEvent) => {
    event.preventDefault();
    const content = message.trim();
    if (!content || !activeId || !socketRef.current?.connected) return;
    socketRef.current.emit(
      "send_message",
      { conversationId: activeId, content },
      (result: Ack<{ message?: Message }>) => {
        if (!result.ok) setError(result.error ?? "Message could not be sent.");
        else {
          setError("");
          setMessages((items) =>
            result.message &&
            !items.some((item) => item.id === result.message?.id)
              ? [...items, result.message]
              : items,
          );
          setMessage("");
        }
      },
    );
  };

  const onTyping = (value: string) => {
    setMessage(value);
    if (!activeId || !socketRef.current?.connected) return;
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socketRef.current.emit("typing_start", { conversationId: activeId });
    }
    window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => {
      isTypingRef.current = false;
      socketRef.current?.emit("typing_stop", { conversationId: activeId });
    }, 900);
  };

  const submitSearch = async (event: FormEvent) => {
    event.preventDefault();
    if (search.trim().length < 2) return;
    try {
      const result = await request<{ messages: Message[] }>(
        "/conversations/search",
        { method: "POST", body: JSON.stringify({ query: search.trim() }) },
      );
      setSearchResults(result.messages);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Search is unavailable.",
      );
    }
  };

  const loadOlderMessages = async () => {
    if (!activeId || !nextBefore) return;
    try {
      const result = await request<{
        messages: Message[];
        nextBefore: string | null;
      }>(
        `/conversations/${activeId}/messages?limit=30&before=${encodeURIComponent(nextBefore)}`,
      );
      setMessages((items) => [...result.messages, ...items]);
      setNextBefore(result.nextBefore);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Older messages could not be loaded.",
      );
    }
  };

  const participantLabel =
    role === "patient" ? "Your psychologist" : "Your patient";

  return (
    <div className="site-shell page-shell message-shell">
      <header className="message-topbar">
        <Link
          className="message-back"
          to={
            role === "patient"
              ? "/patient/dashboard"
              : "/psychologist/appointments"
          }
          aria-label="Back to your dashboard"
        >
          <ArrowLeft size={18} /> <span>Back</span>
        </Link>
        <div>
          <span className="message-brand-mark" aria-hidden="true">
            P
          </span>
          <span className="message-brand">PERSPECTIVES</span>
        </div>
        <span className="message-secure-indicator">
          <ShieldCheck size={17} /> Private space
        </span>
        <ThemeToggle />
      </header>
      <main className="messaging-layout">
        <aside
          className={`conversation-sidebar ${activeId ? "has-active" : ""}`}
          aria-label="Conversations"
        >
          <div className="conversation-heading">
            <div>
              <p className="eyebrow">Your care, at your pace</p>
              <h1>Messages</h1>
            </div>
            <span
              className={`connection-dot ${connected ? "is-online" : ""}`}
              aria-label={connected ? "Connected" : "Reconnecting"}
            >
              <Circle size={10} fill="currentColor" />
            </span>
          </div>
          <form
            className="message-search"
            onSubmit={submitSearch}
            role="search"
          >
            <Search size={17} aria-hidden="true" />
            <label className="sr-only" htmlFor="conversation-search">
              Search your messages
            </label>
            <input
              id="conversation-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search messages"
            />
            <button type="submit">Search</button>
          </form>
          {error && (
            <p className="message-error message-global-error" role="alert">
              {error}
            </p>
          )}
          {searchResults && (
            <div className="message-search-results" aria-live="polite">
              <div className="search-result-heading">
                {searchResults.length
                  ? `${searchResults.length} matching messages`
                  : "No matching messages."}
                <button type="button" onClick={() => setSearchResults(null)}>
                  Clear
                </button>
              </div>
              {searchResults.map((item) => (
                <button
                  className="search-result"
                  type="button"
                  key={item.id}
                  onClick={() => {
                    changeConversation(item.conversationId);
                    setSearchResults(null);
                  }}
                >
                  <span>{item.content}</span>
                  <time>{clock(item.createdAt)}</time>
                </button>
              ))}
            </div>
          )}
          {loading ? (
            <div className="message-empty">
              <LoaderCircle className="spin" aria-hidden="true" /> Loading your
              conversations…
            </div>
          ) : conversations.length ? (
            <div className="conversation-list">
              {conversations.map((conversation) => (
                <button
                  key={conversation.id}
                  type="button"
                  className={`conversation-row ${conversation.id === activeId ? "selected" : ""}`}
                  onClick={() => changeConversation(conversation.id)}
                >
                  <span className="conversation-avatar">
                    <MessageCircle size={19} />
                  </span>
                  <span className="conversation-copy">
                    <strong>{participantLabel}</strong>
                    <span>
                      {conversation.lastMessage || "Your private conversation"}
                    </span>
                  </span>
                  <time>{clock(conversation.lastMessageAt)}</time>
                </button>
              ))}
            </div>
          ) : (
            <div className="message-empty">
              <span className="empty-message-icon">
                <MessageCircle size={22} />
              </span>
              <h2>No conversations yet</h2>
              <p>
                Once you have an appointment with a verified psychologist, your
                private messages will appear here.
              </p>
              {role === "patient" && (
                <Link className="button" to="/psychologists">
                  Find a psychologist
                </Link>
              )}
            </div>
          )}
          <div className="message-disclaimer">
            <ShieldCheck size={16} />
            <p>
              Only you and your care partner can access this conversation.
              Messages are stored securely by PERSPECTIVES and are{" "}
              <strong>not end-to-end encrypted.</strong>
            </p>
          </div>
        </aside>

        <section
          className={`message-thread ${activeId ? "thread-active" : ""}`}
          aria-label="Message conversation"
        >
          {activeConversation ? (
            <>
              <header className="thread-header">
                <button
                  className="mobile-back"
                  type="button"
                  onClick={() => changeConversation("")}
                  aria-label="Back to conversations"
                >
                  <ArrowLeft size={18} />
                </button>
                <span className="conversation-avatar large">
                  <MessageCircle size={20} />
                </span>
                <div>
                  <h2>{participantLabel}</h2>
                  <p>
                    <span className={`status-dot ${online ? "online" : ""}`} />
                    {online ? "Online" : "Private conversation"}
                  </p>
                </div>
                <button
                  className="thread-refresh"
                  type="button"
                  onClick={() => void reloadConversations()}
                  aria-label="Refresh conversations"
                >
                  <LoaderCircle size={18} />
                </button>
              </header>
              <div className="message-banner" role="note">
                <ShieldCheck size={16} /> A respectful, private space for
                communication between appointments.
              </div>
              <div className="thread-safety-actions">
                <label>
                  <span className="sr-only">Report reason</span>
                  <select
                    value={reportReason}
                    onChange={(event) => setReportReason(event.target.value)}
                  >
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
                <button type="button" onClick={() => void reportCarePartner()}>
                  <Flag size={15} /> Report
                </button>
                <button type="button" onClick={() => void blockCarePartner()}>
                  <Ban size={15} /> Block
                </button>
              </div>
              {safetyActionMessage && (
                <p className="safety-action-message" role="status">
                  {safetyActionMessage}
                </p>
              )}
              <div
                className="thread-messages"
                aria-live="polite"
                aria-relevant="additions text"
              >
                {nextBefore && (
                  <button
                    className="load-older"
                    type="button"
                    onClick={() => void loadOlderMessages()}
                  >
                    Load earlier messages
                  </button>
                )}
                {!messages.length && (
                  <div className="thread-welcome">
                    <span className="empty-message-icon">
                      <MessageCircle size={24} />
                    </span>
                    <h3>Your conversation starts here</h3>
                    <p>
                      You can write when it feels right. Your psychologist may
                      not be available immediately, so messages are not for
                      emergencies.
                    </p>
                  </div>
                )}
                {messages.map((item) => (
                  <article
                    key={item.id}
                    className={`chat-bubble ${item.senderId === (role === "patient" ? activeConversation.patientId : activeConversation.psychologistId) ? "mine" : "theirs"}`}
                  >
                    <p>{item.content}</p>
                    <time>{clock(item.createdAt)}</time>
                    {item.senderId !== item.receiverId && item.readAt && (
                      <span className="sr-only">Read</span>
                    )}
                    {item.readAt &&
                      item.senderId ===
                        (role === "patient"
                          ? activeConversation.patientId
                          : activeConversation.psychologistId) && (
                        <CheckCheck
                          className="read-check"
                          size={14}
                          aria-label="Read"
                        />
                      )}
                  </article>
                ))}
                {typing && (
                  <p className="typing-indicator" aria-live="polite">
                    Your care partner is typing<span>…</span>
                  </p>
                )}
              </div>
              {error && (
                <p className="message-error" role="alert">
                  {error}
                </p>
              )}
              <form className="message-composer" onSubmit={submitMessage}>
                <label className="sr-only" htmlFor="message-content">
                  Write a private message
                </label>
                <textarea
                  id="message-content"
                  maxLength={4000}
                  rows={2}
                  value={message}
                  onChange={(event) => onTyping(event.target.value)}
                  placeholder="Write a message…"
                  disabled={!connected}
                />
                <div>
                  <span>{message.length}/4000 · Plain text only</span>
                  <button
                    type="submit"
                    className="send-message"
                    disabled={!message.trim() || !connected}
                    aria-label="Send message"
                  >
                    <ArrowUp size={19} />
                    <span>Send</span>
                  </button>
                </div>
              </form>
              <p className="emergency-inline">
                If you or someone else is in immediate danger, contact local
                emergency services or a crisis service now. PERSPECTIVES is not
                an emergency service.
              </p>
            </>
          ) : (
            <div className="thread-placeholder">
              <span className="empty-message-icon">
                <MessageCircle size={25} />
              </span>
              <h2>Select a conversation</h2>
              <p>
                Your private messages with your care partner will appear here.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
