export type CompanionSpeechProvider = "device" | "cloud" | "none";
export interface CompanionSpeechRequest {
  text: string;
  companionId: string;
  voiceStyle?: string | null;
  sessionId?: string | null;
}
// Companion communication is visual. Retired clients may still call this API;
// never request TTS, start device speech, or cancel another surface's audio.
export const speakCompanionReply = async (_request: CompanionSpeechRequest): Promise<CompanionSpeechProvider> => "none";
export const stopCompanionSpeech = () => {};
export const isDeviceSpeechSupported = () => false;
