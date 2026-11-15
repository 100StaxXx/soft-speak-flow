import { afterEach, describe, expect, it, vi } from "vitest";
import { isDeviceSpeechSupported, speakCompanionReply, stopCompanionSpeech } from "./companionSpeech";
import { readStoredCompanionVoiceSettings, writeStoredCompanionVoiceSettings } from "@/hooks/useCompanionVoiceSettings";
describe("retired companion speech", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("never starts TTS or cancels Guide audio, even for old callers", async () => {
    const fetch = vi.fn();
    const speechSynthesis = { speak: vi.fn(), cancel: vi.fn() };
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("speechSynthesis", speechSynthesis);
    expect(await speakCompanionReply({ companionId: "companion-1", text: "I am here" })).toBe("none");
    stopCompanionSpeech();
    expect(isDeviceSpeechSupported()).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
    expect(speechSynthesis.speak).not.toHaveBeenCalled();
    expect(speechSynthesis.cancel).not.toHaveBeenCalled();
  });
  it("does not re-enable speech from saved or requested preferences", () => {
    writeStoredCompanionVoiceSettings({ autoplayVoice: true, muteSpokenReplies: false });
    expect(readStoredCompanionVoiceSettings()).toEqual({ autoplayVoice: false, muteSpokenReplies: true });
  });
});
