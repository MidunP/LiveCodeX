import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("@clerk/clerk-react", () => ({
  SignInButton: ({ children }) => <>{children}</>,
}));

import HomePage from "../pages/HomePage";

describe("HomePage", () => {
  it("contains no invented metrics and supports interactive language preview switching", () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    // Ensure no fabricated metrics exist
    expect(screen.queryByText(/10K\+/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/50K\+/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/99\.9%/i)).not.toBeInTheDocument();

    // Interactive preview switches languages cleanly
    expect(screen.getByText("two-sum.js")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Python" }));
    expect(screen.getByText("two_sum.py")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Java" }));
    expect(screen.getByText("Solution.java")).toBeInTheDocument();
  });
});
