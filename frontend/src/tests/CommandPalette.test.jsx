import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("../hooks/useProblems", () => ({
  useProblems: () => ({
    data: {
      problems: [
        {
          id: "two-sum",
          title: "Two Sum",
          difficulty: "easy",
          category: "Array • Hash Table",
        },
        {
          id: "trapping-rain-water",
          title: "Trapping Rain Water",
          difficulty: "hard",
          category: "Array • Two Pointers",
        },
      ],
    },
  }),
  useSubmissionStats: () => ({
    data: {
      stats: {
        solvedProblemIds: ["two-sum"],
      },
    },
  }),
}));

import CommandPalette from "../components/common/CommandPalette";
import StatsCards from "../components/StatsCards";

describe("CommandPalette & StatsCards", () => {
  it("filters problems by query, displays Solved badge, and closes on Escape", () => {
    const onClose = vi.fn();
    const qc = new QueryClient();

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CommandPalette isOpen onClose={onClose} />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByRole("dialog", { name: /Command palette/i })).toBeInTheDocument();
    expect(screen.getByText("Two Sum")).toBeInTheDocument();
    expect(screen.getByText("Solved")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Search commands and problems/i), {
      target: { value: "rain" },
    });

    expect(screen.getByText("Trapping Rain Water")).toBeInTheDocument();
    expect(screen.queryByText("Two Sum")).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders Easy/Med/Hard solved breakdown and progress bar in StatsCards", () => {
    render(
      <StatsCards
        activeSessionsCount={2}
        recentSessionsCount={5}
        solvedCount={4}
        totalProblems={8}
        acceptanceRate={75}
        solvedByDifficulty={{ easy: 2, medium: 1, hard: 1 }}
      />
    );

    expect(screen.getByText("75% accepted")).toBeInTheDocument();
    expect(screen.getByText("Easy: 2")).toBeInTheDocument();
    expect(screen.getByText("Med: 1")).toBeInTheDocument();
    expect(screen.getByText("Hard: 1")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "50");
  });
});
