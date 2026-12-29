import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

describe("public account forms", () => {
  it("creates a patient account through the API and navigates into the patient space", async () => {
    window.history.pushState({}, "", "/register");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ user: { id: "patient-1", role: "patient" } }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/first name/i), "Jordan");
    await user.type(screen.getByLabelText(/last name/i), "Lee");
    await user.type(screen.getByLabelText(/^email$/i), "jordan@example.com");
    await user.type(screen.getByLabelText(/^password/i), "StrongPass!123");
    await user.type(
      screen.getByLabelText(/confirm password/i),
      "StrongPass!123",
    );
    await user.type(screen.getByLabelText(/date of birth/i), "1992-03-14");
    await user.type(screen.getByLabelText(/country code/i), "US");
    await user.click(screen.getByLabelText(/terms of use/i));
    await user.click(screen.getByLabelText(/privacy notice/i));
    await user.click(
      screen.getByRole("button", { name: /create patient account/i }),
    );

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/register/patient",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: expect.stringContaining('"email":"jordan@example.com"'),
      }),
    );
    expect(
      await screen.findByRole("heading", { name: /your care space/i }),
    ).toBeInTheDocument();
  });

  it("signs in through the API and routes by the authenticated role", async () => {
    window.history.pushState({}, "", "/login");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ user: { id: "psych-1", role: "psychologist" } }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/^email$/i), "ada@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "StrongPass!123");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/login",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
    expect(
      await screen.findByRole("heading", { name: /your appointments/i }),
    ).toBeInTheDocument();
  });

  it("shows server validation errors rather than silently discarding submission", async () => {
    window.history.pushState({}, "", "/login");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ message: "Invalid email or password." }),
      }),
    );
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText(/^email$/i), "ada@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "WrongPass!123");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password.",
    );
  });
});
