import { describe, expect, it } from "vitest";
import { QUEST_FORM_STYLES } from "./quest-shared";
import { QUEST_STORYBOOK_STYLES } from "./quest-storybook";

describe("scoped quest storybook styles", () => {
  it("styles quest sheets and portals without changing shared editors", () => {
    for (const key of ["sheet", "desktopPanelShell", "sectionCard", "popover"] as const) {
      expect(QUEST_STORYBOOK_STYLES[key]).toContain("quest-storybook");
      expect(QUEST_FORM_STYLES[key]).not.toContain("quest-storybook");
    }
    expect(QUEST_STORYBOOK_STYLES.timeWheel).toBe(QUEST_FORM_STYLES.timeWheel);
    expect(QUEST_STORYBOOK_STYLES.selectorChip).toBe(QUEST_FORM_STYLES.selectorChip);
  });
});
