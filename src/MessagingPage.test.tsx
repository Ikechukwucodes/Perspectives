import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MessagingPage } from "./MessagingPage";
import { ThemeProvider } from "./Theme";

const socketMock = vi.hoisted(() => ({
  on: vi.fn(),
  once: vi.fn(),
  emit: vi.fn(),
  disconnect: vi.fn(),
  connected: false,
  handlers: {} as Record<string, (payload?: unknown) => void>,
}));
vi.mock("socket.io-client", () => ({ io: () => socketMock }));

describe("private messaging interface", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    socketMock.handlers = {};
    socketMock.on.mockImplementation((event, handler) => {
      socketMock.handlers[event] = handler;
      return socketMock;
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ conversations: [] }),
      }),
    );
  });

  it("explains how an empty inbox becomes available and offers psychologist discovery", async () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <MessagingPage role="patient" />
        </ThemeProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "No conversations yet" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Find a psychologist" }),
    ).toHaveAttribute("href", "/psychologists");
    expect(screen.getByText(/not end-to-end encrypted/i)).toBeInTheDocument();
  });

  it("shows a sign-in message when the backend denies access", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 401 }),
    );
    render(
      <MemoryRouter>
        <ThemeProvider>
          <MessagingPage role="psychologist" />
        </ThemeProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /sign in to open your private messages/i,
    );
  });

  it("clears a connection error after the socket reconnects", async () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <MessagingPage role="patient" />
        </ThemeProvider>
      </MemoryRouter>,
    );

    await screen.findByRole("heading", { name: "No conversations yet" });
    act(() => socketMock.handlers.connect_error?.());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /private connection could not be established/i,
    );

    act(() => socketMock.handlers.connect?.());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
