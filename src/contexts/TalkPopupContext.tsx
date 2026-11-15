import { createContext, useContext, type ReactNode, memo } from "react";
import type { CompanionTalkPopupShowOptions } from "@/types/companionTalkPopup";
export type { CompanionTalkPopupAction } from "@/types/companionTalkPopup";

interface TalkPopupContextType {
  show: (options: CompanionTalkPopupShowOptions) => Promise<void>;
  replaceCurrent: (options: CompanionTalkPopupShowOptions, expectedCurrentMessage?: string) => Promise<boolean>;
  dismiss: () => void;
  isVisible: boolean;
}
// Retain the compatibility API for old callers, without mounting pet dialogue,
// resolving names, querying history, or scheduling a later speech bubble.
const silentContext: TalkPopupContextType = {
  show: async () => {}, replaceCurrent: async () => false,
  dismiss: () => {}, isVisible: false,
};
const TalkPopupContext = createContext<TalkPopupContextType | null>(null);
export const TalkPopupProvider = memo(({ children }: { children: ReactNode }) => (
  <TalkPopupContext.Provider value={silentContext}>{children}</TalkPopupContext.Provider>
));
TalkPopupProvider.displayName = "TalkPopupProvider";
export const useTalkPopupContext = () => {
  const context = useContext(TalkPopupContext);
  if (!context) throw new Error("useTalkPopupContext must be used within TalkPopupProvider");
  return context;
};
export const useTalkPopupContextSafe = () => useContext(TalkPopupContext) ?? silentContext;
