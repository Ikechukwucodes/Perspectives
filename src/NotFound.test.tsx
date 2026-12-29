import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "./App";

describe("unknown public routes", () => {
  it("offers a route back to the homepage", async () => {
    window.history.pushState({}, "", "/page-that-does-not-exist");
    const user = userEvent.setup();
    render(<App />);
    expect(
      screen.getByRole("heading", { name: "This page could not be found" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Back to homepage" }));
    expect(
      screen.getByRole("heading", {
        name: /a new perspective on mental health/i,
      }),
    ).toBeInTheDocument();
  });
});
