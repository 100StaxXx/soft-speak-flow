import { describe, expect, it } from "vitest";
import { installNativeInteractionGuards } from "./nativeInteractionGuards";

describe("native interaction guards", () => {
  for (const type of ["selectstart", "contextmenu"]) {
    it(`blocks ${type} on companion images and navigation text`, () => {
      const cleanup = installNativeInteractionGuards(document);
      const button = document.createElement("button");
      button.innerHTML = '<img alt="Companion"><span>Companion</span>';
      document.body.append(button);
      try {
        for (const target of [button, button.firstChild!, button.lastChild!.firstChild!]) {
          expect(target.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }))).toBe(false);
        }
      } finally { button.remove(); cleanup(); }
    });
    it(`preserves ${type} for editing and explicitly selectable copy`, () => {
      const cleanup = installNativeInteractionGuards(document);
      const area = document.createElement("div");
      area.innerHTML = '<input><textarea></textarea><div contenteditable="true"><span>Edit</span></div><div contenteditable="plaintext-only">Notes</div><div class="allow-text-select">Legal copy</div><div data-native-text-selection="allow">Copy</div>';
      document.body.append(area);
      try {
        for (const target of area.querySelectorAll("input,textarea,span,[contenteditable],.allow-text-select,[data-native-text-selection]")) {
          expect(target.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }))).toBe(true);
        }
      } finally { area.remove(); cleanup(); }
    });
  }
  it("removes event guards on cleanup", () => {
    const cleanup = installNativeInteractionGuards(document);
    cleanup();
    expect(document.body.dispatchEvent(new Event("selectstart", { bubbles: true, cancelable: true }))).toBe(true);
  });
});
