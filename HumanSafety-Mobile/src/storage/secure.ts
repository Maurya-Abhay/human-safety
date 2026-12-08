import * as SecureStore from "expo-secure-store";
import { randomUUID } from "expo-crypto";

const REFRESH_KEY = "hs.refresh-token";
const INSTALL_KEY = "hs.installation-id";
const PREF_PREFIX = "hs.pref.";

/** Refresh token lives ONLY in the OS keystore (Keychain / Android Keystore). Never AsyncStorage, never logs. */
export const refreshTokenStore = {
  load: () => SecureStore.getItemAsync(REFRESH_KEY),
  save: (token: string) => SecureStore.setItemAsync(REFRESH_KEY, token, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY }),
  clear: () => SecureStore.deleteItemAsync(REFRESH_KEY),
};

/** Stable random id for this install (backend: 8-100 chars of A-Za-z0-9._-). Not personal data. */
export async function getInstallationId(): Promise<string> {
  const existing = await SecureStore.getItemAsync(INSTALL_KEY);
  if (existing) return existing;
  const id = `hs-${randomUUID()}`;
  await SecureStore.setItemAsync(INSTALL_KEY, id, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
  return id;
}

/** Small non-secret preferences (theme, language, last workspace hint). */
export const prefs = {
  get: (key: string) => SecureStore.getItemAsync(PREF_PREFIX + key),
  set: (key: string, value: string) => SecureStore.setItemAsync(PREF_PREFIX + key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(PREF_PREFIX + key),
};
