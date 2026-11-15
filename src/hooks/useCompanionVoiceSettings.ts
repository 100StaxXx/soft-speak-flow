export const COMPANION_VOICE_SETTINGS_STORAGE_KEY = "companion-chat-voice-settings-v2";
export type CompanionVoiceSettings = { autoplayVoice: boolean; muteSpokenReplies: boolean };
const silentSettings: CompanionVoiceSettings = { autoplayVoice: false, muteSpokenReplies: true };
// Legacy preferences remain stored, but cannot re-enable retired pet speech.
// Guide audio has its own controls and does not use this compatibility API.
export const readStoredCompanionVoiceSettings = (): CompanionVoiceSettings => ({ ...silentSettings });
export const writeStoredCompanionVoiceSettings = (_settings: CompanionVoiceSettings) => {};
const ignorePreference = (_enabled: boolean) => {};
export const useCompanionVoiceSettings = () => ({
  ...silentSettings, setAutoplayVoice: ignorePreference, setMuteSpokenReplies: ignorePreference,
});
