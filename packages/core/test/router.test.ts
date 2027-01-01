import { describe, expect, it } from "vitest";
import { resolveTargets } from "@brainstorming/core";

describe("resolveTargets", () => {
  it("uses mentions when present", () => {
    expect(resolveTargets({ mentions: ["codex"], roster: ["claude", "codex"] })).toEqual(["codex"]);
  });

  it("falls back to the roster when no mentions", () => {
    expect(resolveTargets({ mentions: [], roster: ["claude", "gemini"] })).toEqual([
      "claude",
      "gemini",
    ]);
  });

  it("returns empty when neither mentions nor a roster exist", () => {
    expect(resolveTargets({ mentions: [], roster: [] })).toEqual([]);
  });
});
