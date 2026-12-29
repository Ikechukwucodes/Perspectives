import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { UiState } from "./UiState";

describe("UiState", () => {
  it("announces loading", () => {
    render(<UiState kind="loading" title="Loading appointments" />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading appointments",
    );
  });

  it("announces errors and provides the requested action", () => {
    render(
      <UiState
        kind="error"
        title="Could not load appointments"
        description="Please try again."
        action={<button>Retry</button>}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Please try again.");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("renders an empty state without announcing an error", () => {
    render(<UiState kind="empty" title="No appointments yet" />);
    expect(
      screen.getByRole("heading", { name: "No appointments yet" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
