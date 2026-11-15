import { Capacitor, registerPlugin } from "@capacitor/core";
import { safeLocalStorage } from "@/utils/storage";

interface NativeAuthStorage {
  getItem(options: { key: string }): Promise<{ value: string | null }>;
  setItem(options: { key: string; value: string }): Promise<void>;
  removeItem(options: { key: string }): Promise<void>;
}
const secureStorage = registerPlugin<NativeAuthStorage>("AuthSessionStorage");
const hasSecureStorage = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("AuthSessionStorage");

export const LEGACY_COSMIQ_AUTH_STORAGE_KEY = "sb-opbfpbbqvuksuvmtmssd-auth-token";
export const COSMIQ_AUTH_STORAGE_KEY = `${LEGACY_COSMIQ_AUTH_STORAGE_KEY}-cosmiq`;
export const AUTH_STORAGE_READ_TIMEOUT_MS = 5_000;

// Every bridge operation must settle. A migration/write can otherwise hold
// the SDK initialization lock forever even though reads have a deadline.
const secureOperation = async <T>(operation: () => Promise<T>, kind: "READ" | "WRITE" | "REMOVE"): Promise<T> => {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation(),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(Object.assign(
          new Error("Secure session storage is temporarily unavailable"),
          { code: `AUTH_STORAGE_${kind}_TIMEOUT` },
        )), AUTH_STORAGE_READ_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
};

let legacyMirrorQueue: Promise<void> = Promise.resolve();

const legacyKeyFor = (key: string): string | null =>
  key.startsWith(COSMIQ_AUTH_STORAGE_KEY)
    ? `${LEGACY_COSMIQ_AUTH_STORAGE_KEY}${key.slice(COSMIQ_AUTH_STORAGE_KEY.length)}`
    : null;

const persistLegacyMirror = (legacyKey: string, value: string): void => {
  if (!hasSecureStorage()) return;
  // Keep older installed builds able to read the latest rotated refresh token.
  // This compatibility mirror is secondary; the new WebView storage remains
  // authoritative and a Keychain problem must not block the current app.
  legacyMirrorQueue = legacyMirrorQueue.then(async () => {
    try {
      await secureOperation(() => secureStorage.setItem({ key: legacyKey, value }), "WRITE");
    } catch (error) {
      console.warn("Could not update the legacy auth-session copy", error);
    }
  });
};

export const authSessionStorage = {
  async getItem(key: string): Promise<string | null> {
    const legacyKey = legacyKeyFor(key);
    if (legacyKey) {
      const current = safeLocalStorage.getItem(key);
      if (current !== null) return current;

      if (hasSecureStorage()) {
        // A Keychain error is not evidence that the user has no session.
        const { value } = await secureOperation(() => secureStorage.getItem({ key: legacyKey }), "READ");
        if (value !== null) {
          if (!safeLocalStorage.setItem(key, value)) {
            throw new Error("Could not migrate your saved sign-in. Please try again with the app open.");
          }
          return value;
        }
      }

      const legacyWebValue = safeLocalStorage.getItem(legacyKey);
      if (legacyWebValue !== null) {
        if (!safeLocalStorage.setItem(key, legacyWebValue)) {
          throw new Error("Could not migrate your saved sign-in. Please try again with the app open.");
        }
      }
      return legacyWebValue;
    }

    // OAuth verifier and other Supabase auth values use persistent WebView
    // storage, matching the normal Supabase client behavior.
    if (!key.startsWith(LEGACY_COSMIQ_AUTH_STORAGE_KEY)) return safeLocalStorage.getItem(key);
    if (!hasSecureStorage()) return safeLocalStorage.getItem(key);
    // A locked/unavailable Keychain is an error, not evidence of a signed-out user.
    const { value } = await secureOperation(() => secureStorage.getItem({ key }), "READ");
    if (value !== null) return value;
    const legacy = safeLocalStorage.getItem(key);
    if (legacy !== null) {
      await secureOperation(() => secureStorage.setItem({ key, value: legacy }), "WRITE");
      safeLocalStorage.removeItem(key);
    }
    return legacy;
  },
  async setItem(key: string, value: string): Promise<void> {
    const legacyKey = legacyKeyFor(key);
    if (legacyKey) {
      if (!safeLocalStorage.setItem(key, value)) {
        throw new Error("Could not save your session. Free up device storage and try again.");
      }
      persistLegacyMirror(legacyKey, value);
      return;
    }

    if (!key.startsWith(LEGACY_COSMIQ_AUTH_STORAGE_KEY)) {
      if (!safeLocalStorage.setItem(key, value)) {
        throw new Error("Could not save your sign-in state. Please try again.");
      }
      return;
    }

    if (hasSecureStorage()) {
      await secureOperation(() => secureStorage.setItem({ key, value }), "WRITE");
      safeLocalStorage.removeItem(key);
    } else if (!safeLocalStorage.setItem(key, value)) {
      throw new Error("Could not save your session. Free up device storage and try again.");
    }
  },
  async removeItem(key: string): Promise<void> {
    const legacyKey = legacyKeyFor(key);
    if (legacyKey) {
      safeLocalStorage.removeItem(key);
      safeLocalStorage.removeItem(legacyKey);
      if (hasSecureStorage()) {
        await legacyMirrorQueue;
        await secureOperation(() => secureStorage.removeItem({ key: legacyKey }), "REMOVE");
      }
      return;
    }

    if (!key.startsWith(LEGACY_COSMIQ_AUTH_STORAGE_KEY)) {
      safeLocalStorage.removeItem(key);
      return;
    }

    if (hasSecureStorage()) await secureOperation(() => secureStorage.removeItem({ key }), "REMOVE");
    safeLocalStorage.removeItem(key);
  },
};
