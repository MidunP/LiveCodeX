import { describe, it, expect } from "vitest";
import {
  computeMinimalTextDiff,
  getParticipantColor,
} from "../features/collaboration/useCollaborativeEditor";

describe("Collaboration CRDT helpers", () => {
  it("computes minimal prefix/suffix text diffs without replacing unchanged content", () => {
    expect(computeMinimalTextDiff("hello world", "hello world")).toBeNull();

    // Pure insertion in the middle
    expect(computeMinimalTextDiff("hello world", "hello big world")).toEqual({
      index: 6,
      deleteCount: 0,
      insertText: "big ",
    });

    // Pure deletion
    expect(computeMinimalTextDiff("hello big world", "hello world")).toEqual({
      index: 6,
      deleteCount: 4,
      insertText: "",
    });

    // Targeted replacement
    expect(computeMinimalTextDiff("O(n^2) time", "O(n) time")).toEqual({
      index: 3,
      deleteCount: 2,
      insertText: "",
    });
  });

  it("assigns deterministic cursor colors per user ID", () => {
    const colorA1 = getParticipantColor("user_alice");
    const colorA2 = getParticipantColor("user_alice");
    expect(colorA1).toBe(colorA2);
    expect(colorA1).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
