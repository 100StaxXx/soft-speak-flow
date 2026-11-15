import { useCallback, useSyncExternalStore } from "react";
import { safeLocalStorage } from "@/utils/storage";

const CHANGED = "cosmiq-evolution-preference-changed";
const fallback = new Map<string, boolean>();
const subscribe = (notify: () => void) => {
  window.addEventListener(CHANGED, notify);
  window.addEventListener("storage", notify);
  return () => { window.removeEventListener(CHANGED, notify); window.removeEventListener("storage", notify); };
};

/** Presentation preference only: never changes XP, claimed forms, or generation settings. */
export function useCompanionEvolutionPreference(userId?: string | null, companionId?: string | null) {
  const key = userId && companionId ? `cosmiq-evolution-deferred:${userId}:${companionId}` : null;
  const snapshot = useCallback(() => key ? fallback.get(key) ?? safeLocalStorage.getItem(key) === "true" : false, [key]);
  const deferred = useSyncExternalStore(subscribe, snapshot, () => false);
  const setDeferred = useCallback((value: boolean) => {
    if (!key) return;
    if (safeLocalStorage.setItem(key, String(value))) fallback.delete(key);
    else fallback.set(key, value);
    window.dispatchEvent(new Event(CHANGED));
  }, [key]);
  return { deferred, setDeferred };
}
