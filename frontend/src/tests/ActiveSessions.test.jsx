import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import ActiveSessions from "../components/ActiveSessions";

describe("ActiveSessions loading, error, and empty states", () => {
  it("renders error state with working retry button", () => {
    const onRetry = vi.fn();
    render(
      <MemoryRouter>
        <ActiveSessions
          sessions={[]}
          isLoading={false}
          isError
          onRetry={onRetry}
          isUserInSession={() => false}
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/Failed to load active sessions/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("renders Full badge for occupied sessions and Resume for member sessions", () => {
    render(
      <MemoryRouter>
        <ActiveSessions
          sessions={[
            {
              _id: "s1",
              problem: "Two Sum",
              difficulty: "easy",
              host: { name: "Alice", clerkId: "u1" },
              participant: { name: "Bob", clerkId: "u2" },
              isPrivate: false,
            },
            {
              _id: "s2",
              problem: "Valid Palindrome",
              difficulty: "medium",
              host: { name: "Alice", clerkId: "u1" },
              participant: null,
              isPrivate: true,
              inviteCode: "ABCD1234",
            },
          ]}
          isLoading={false}
          isError={false}
          isUserInSession={(s) => s._id === "s2"}
        />
      </MemoryRouter>
    );

    expect(screen.getByText("Full")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Resume/i })).toHaveAttribute("href", "/session/s2");
    expect(screen.getByText(/Code: ABCD1234/i)).toBeInTheDocument();
  });
});
