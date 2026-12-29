import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { App } from "./App";

describe("PERSPECTIVES landing page", () => {
  it("shows the supplied counseling photo in the hero with descriptive alt text", () => {
    window.history.pushState({}, "", "/");
    render(<App />);

    expect(
      screen.getByRole("img", {
        name: /client speaking with a mental health professional/i,
      }),
    ).toHaveAttribute("src", "/images/perspectives-hero.avif");
  });

  it("keeps the headline hierarchy and changes images when a card is hovered", async () => {
    window.history.pushState({}, "", "/");
    const user = userEvent.setup();
    render(<App />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /a new perspective on mental health/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Care that honors the whole of you.", {
        selector: ".hero-subheadline",
      }),
    ).toBeInTheDocument();

    await user.hover(
      screen.getByRole("button", {
        name: /show slide 2: support that listens/i,
      }),
    );
    expect(
      screen.getByRole("img", { name: /patient speaking with a counselor/i }),
    ).toHaveAttribute("src", "/images/hero-support-session.jpg");
  });

  it("keeps the carousel control bar hidden while the image cards remain interactive", () => {
    window.history.pushState({}, "", "/");
    render(<App />);

    expect(
      screen.queryByRole("button", { name: /previous hero slide/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /next hero slide/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /pause hero slideshow/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /show slide 1: a space to be heard/i,
      }),
    ).toBeInTheDocument();
  });

  it("automatically rotates through the hero images every 4.5 seconds", async () => {
    vi.useFakeTimers();
    window.history.pushState({}, "", "/");
    const { unmount } = render(<App />);

    try {
      await act(async () => {
        vi.advanceTimersByTime(4500);
      });
      expect(
        screen.getByRole("button", {
          name: /show slide 2: support that listens/i,
        }),
      ).toHaveAttribute("aria-pressed", "true");

      await act(async () => {
        vi.advanceTimersByTime(4500);
      });
      expect(
        screen.getByRole("button", {
          name: /show slide 3: care through conversation/i,
        }),
      ).toHaveAttribute("aria-pressed", "true");
    } finally {
      unmount();
      vi.useRealTimers();
    }
  });

  it("renders layered image cards and selects a card on hover", async () => {
    window.history.pushState({}, "", "/");
    const user = userEvent.setup();
    render(<App />);

    const carousel = screen.getByRole("group", {
      name: "Professional care and support",
    });
    expect(carousel.querySelectorAll(".hero-slide img")).toHaveLength(3);
    await user.hover(
      screen.getByRole("button", {
        name: /show slide 3: care through conversation/i,
      }),
    );
    expect(screen.getByText("Care through conversation")).toBeInTheDocument();
  });

  it("switches between light and dark themes and remembers the choice", async () => {
    window.history.pushState({}, "", "/");
    localStorage.clear();
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    const themeToggle = screen.getByRole("button", {
      name: /switch to light mode/i,
    });
    await user.click(themeToggle);

    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(localStorage.getItem("perspectives-theme")).toBe("light");
    unmount();
    render(<App />);
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(
      screen.getByRole("button", { name: /switch to dark mode/i }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /switch to dark mode/i }),
    );
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem("perspectives-theme")).toBe("dark");
  });

  it("shows verified directory search results and filter controls", async () => {
    window.history.pushState({}, "", "/psychologists");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          psychologists: [
            {
              id: "profile-1",
              name: "Dr. Public Psychologist",
              profileImage: "",
              professionalTitle: "Clinical Psychologist",
              verificationStatus: "verified",
              specializations: ["Grief"],
              yearsOfExperience: 7,
              languages: ["English"],
              sessionTypes: ["Telehealth"],
              pricing: { currency: "USD", amount: 120, interval: "session" },
              availability: ["Weekday evenings"],
              faithCompatibility: "open-to-discussion",
              country: "US",
            },
          ],
          pagination: { page: 1, limit: 12, total: 1, pages: 1 },
        }),
      }),
    );
    render(<App />);

    expect(
      await screen.findByText("Dr. Public Psychologist"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("searchbox", { name: /search psychologists/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/specialty/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/language/i)).toBeInTheDocument();
    expect(screen.getByText(/verified professional/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view profile/i })).toHaveAttribute(
      "href",
      "/psychologists/profile-1",
    );
    vi.unstubAllGlobals();
  });

  it("renders a verified psychologist's public profile without private account fields", async () => {
    window.history.pushState({}, "", "/psychologists/profile-1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          psychologist: {
            id: "profile-1",
            name: "Dr. Public Psychologist",
            verificationStatus: "verified",
            professionalTitle: "Clinical Psychologist",
            specializations: ["Grief"],
            yearsOfExperience: 7,
            languages: ["English"],
            sessionTypes: ["Telehealth"],
            country: "US",
            bio: "Patient-led professional care.",
          },
        }),
      }),
    );
    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Dr. Public Psychologist" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Patient-led professional care."),
    ).toBeInTheDocument();
    expect(screen.getByText(/verified professional/i)).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("makes professional care and emergency boundaries visible", () => {
    window.history.pushState({}, "", "/");
    render(<App />);

    expect(
      screen.getByText("Care that honors the whole of you.", {
        selector: ".hero-subheadline",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: /your faith can be part of care/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /not an emergency service/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /find your support/i }),
    ).toHaveAttribute("href", "/psychologists");
  });

  it("opens FAQ answers without navigating away", async () => {
    window.history.pushState({}, "", "/");
    const user = userEvent.setup();
    render(<App />);

    const question = screen.getByRole("button", {
      name: /is this emergency support/i,
    });
    expect(screen.getByTestId("faq-emergency-answer")).not.toBeVisible();

    await user.click(question);

    expect(screen.getByTestId("faq-emergency-answer")).toBeVisible();
    expect(question).toHaveAttribute("aria-expanded", "true");
  });

  it("moves through featured psychologist stories", async () => {
    window.history.pushState({}, "", "/");
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText("Dr. Maya Okafor")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /next story/i }));

    expect(screen.getByText("Dr. Samuel Reed")).toBeInTheDocument();
  });

  it("provides public routes for the core website journeys", async () => {
    window.history.pushState({}, "", "/");
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("link", { name: "About" }));
    expect(
      screen.getByRole("heading", { name: /care with context/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Resources" }));
    expect(
      screen.getByRole("heading", { name: /resources for your next step/i }),
    ).toBeInTheDocument();
  });

  it("shows an honest empty state when no verified profiles are available", async () => {
    window.history.pushState({}, "", "/psychologists");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          psychologists: [],
          pagination: { page: 1, limit: 12, total: 0, pages: 0 },
        }),
      }),
    );
    const user = userEvent.setup();
    render(<App />);
    expect(
      await screen.findByRole("heading", { name: /no matching profiles yet/i }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /clear all filters/i }),
    );
    expect(
      screen.getByRole("searchbox", { name: /search psychologists/i }),
    ).toHaveValue("");
    vi.unstubAllGlobals();
  });

  it("renders the patient intake route with a non-diagnostic safety notice", () => {
    window.history.pushState({}, "", "/patient/intake");
    render(<App />);

    expect(
      screen.getByRole("heading", {
        name: /share what support could look like/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/not a diagnostic questionnaire/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/immediate danger/i)).toBeInTheDocument();
  });

  it("provides patient dashboard navigation", () => {
    window.history.pushState({}, "", "/patient/dashboard");
    render(<App />);

    expect(
      screen.getByRole("heading", { name: /your care space/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /complete intake/i }),
    ).toHaveAttribute("href", "/patient/intake");
  });

  it("loads and saves patient settings through the authenticated API", async () => {
    window.history.pushState({}, "", "/patient/settings");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          profile: {
            preferredName: "Jordan",
            country: "NG",
            language: "English",
            timezone: "Africa/Lagos",
            communicationPreferences: "Secure messages",
            sessionPreferences: "Online sessions",
            faithPreference: "Optional to discuss",
            onboardingComplete: false,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          profile: {
            preferredName: "Jordan Lee",
            country: "NG",
            language: "English",
            timezone: "Africa/Lagos",
            communicationPreferences: "Secure messages",
            sessionPreferences: "Online sessions",
            faithPreference: "Optional to discuss",
            onboardingComplete: false,
          },
        }),
      });
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<App />);

    const preferredName = await screen.findByLabelText(/preferred name/i);
    expect(preferredName).toHaveValue("Jordan");
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("/api/patient/settings"),
      expect.objectContaining({ credentials: "include" }),
    );
    await user.clear(preferredName);
    await user.type(preferredName, "Jordan Lee");
    await user.click(
      screen.getByRole("button", { name: /save profile and preferences/i }),
    );

    await waitFor(() =>
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining("/api/patient/settings"),
        expect.objectContaining({ method: "PUT", credentials: "include" }),
      ),
    );
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string)).toMatchObject(
      {
        preferredName: "Jordan Lee",
        faithPreference: "Optional to discuss",
      },
    );
    expect(
      JSON.parse(fetchMock.mock.calls[1][1].body as string),
    ).not.toHaveProperty("onboardingComplete");
    expect(await screen.findByRole("status")).toHaveTextContent(
      /profile and preferences have been saved/i,
    );
    vi.unstubAllGlobals();
  });

  it("completes patient onboarding and sends the patient to the dashboard", async () => {
    window.history.pushState({}, "", "/patient/onboarding");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ profile: {} }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          profile: { preferredName: "Jordan", onboardingComplete: true },
        }),
      });
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<App />);

    await user.click(
      await screen.findByRole("button", {
        name: /save and complete onboarding/i,
      }),
    );

    expect(
      await screen.findByRole("heading", { name: /your care space/i }),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("/api/patient/onboarding/complete"),
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string)).toMatchObject(
      { completeOnboarding: true },
    );
    vi.unstubAllGlobals();
  });

  it("keeps administrator pages protected and offers the admin sign-in flow", async () => {
    window.history.pushState({}, "", "/admin/dashboard");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ message: "Authentication required." }),
      }),
    );
    render(<App />);

    expect(
      await screen.findByText(/administrator access is required/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /administrator sign in/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeRequired();
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    vi.unstubAllGlobals();
  });

  it("provides a twelve-step psychologist application wizard", async () => {
    const user = userEvent.setup();
    window.history.pushState({}, "", "/join-as-psychologist");
    render(<App />);

    expect(
      screen.getByRole("heading", { name: /join your practice with care/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/step 1 of 12/i)).toBeInTheDocument();
    expect(screen.getAllByText(/account creation/i).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /next step/i }));

    expect(screen.getByText(/step 2 of 12/i)).toBeInTheDocument();
    expect(screen.getAllByText(/personal information/i).length).toBeGreaterThan(
      0,
    );
  });

  it("uses registration-safe country and faith compatibility choices", async () => {
    window.history.pushState({}, "", "/join-as-psychologist");
    render(<App />);

    const next = screen.getByRole("button", { name: /next step/i });
    await userEvent.click(next);
    expect(
      screen.getByRole("combobox", { name: /country or region/i }),
    ).toBeInTheDocument();
    for (let index = 0; index < 7; index += 1) await userEvent.click(next);
    expect(
      screen.getByRole("combobox", { name: /christian faith compatibility/i }),
    ).toBeInTheDocument();
  });
});
