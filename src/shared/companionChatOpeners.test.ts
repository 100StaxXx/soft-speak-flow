import { describe, expect, it } from "vitest";
import {
  COMPANION_CHAT_OPENING_LINES,
  getRandomCompanionChatOpeningLine,
} from "./companionChatOpeners";

describe("companion chat openers", () => {
  it("contains neutral planning openings without pet roleplay", () => {
    expect(COMPANION_CHAT_OPENING_LINES).toHaveLength(6);
    expect(COMPANION_CHAT_OPENING_LINES).toContain("What would you like to plan?");
    for (const line of COMPANION_CHAT_OPENING_LINES) expect(line).not.toMatch(/\b(I|me|my|we|our)\b/i);
  });

  it("selects a stable bucket entry from a random fraction", () => {
    expect(getRandomCompanionChatOpeningLine(() => 0)).toBe(
      COMPANION_CHAT_OPENING_LINES[0],
    );
    expect(getRandomCompanionChatOpeningLine(() => 0.999999999999)).toBe(
      COMPANION_CHAT_OPENING_LINES[COMPANION_CHAT_OPENING_LINES.length - 1],
    );
  });
});
