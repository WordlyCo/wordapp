/**
 * Who is signed in on this phone.
 *
 * The access token proves who you are for an hour and lives only in memory.
 * The refresh token gets new access tokens for 90 days, so it is kept in the
 * phone's encrypted storage (Keychain on iPhone, Keystore on Android), or the
 * browser's storage on the web.
 */
import { demo } from "@/src/demo";
import { deleteSecret, readSecret, saveSecret } from "@/src/platform";
import { create } from "zustand";
import * as cognito from "./cognito";

const STORAGE_KEY = "wordapp.refreshToken";
/** Replace tokens a little early, so none expires on its way to the server. */
const EARLY_MS = 60_000;

export const useSession = create<{
  status: "loading" | "signedIn" | "signedOut";
}>(() => ({ status: "loading" }));

let refreshToken: string | null = null;
let accessToken: string | null = null;
let expiresAt = 0;
let refreshing: Promise<string | null> | null = null;

const keepAccessToken = (tokens: cognito.Tokens) => {
  accessToken = tokens.accessToken;
  expiresAt = Date.now() + tokens.expiresIn * 1000 - EARLY_MS;
  return tokens.accessToken;
};

let restoring: Promise<void> | null = null;

/** Load the saved session once, however many screens ask. */
export const restoreSession = () => (restoring ??= loadSavedSession());

const loadSavedSession = async () => {
  if (demo?.isOn()) {
    useSession.setState({ status: "signedIn" });
    return;
  }
  try {
    refreshToken = await readSecret(STORAGE_KEY);
  } catch (error) {
    // Happens when a phone backup is restored on another phone.
    console.error("Could not read the saved session:", error);
  }
  useSession.setState({ status: refreshToken ? "signedIn" : "signedOut" });
};

export const signIn = async (email: string, password: string) => {
  const tokens = await cognito.signIn(email, password);
  keepAccessToken(tokens);
  refreshToken = tokens.refreshToken ?? null;
  if (refreshToken) await saveSecret(STORAGE_KEY, refreshToken);
  useSession.setState({ status: "signedIn" });
};

/** Try the app with sample progress and no account. Website only. */
export const startDemo = () => {
  demo?.start();
  useSession.setState({ status: "signedIn" });
};

export const clearSession = async () => {
  if (demo?.isOn()) {
    demo.stop();
    useSession.setState({ status: "signedOut" });
    // A saved session belongs to a real account in another tab. Keep it.
    return;
  }
  refreshToken = null;
  accessToken = null;
  refreshing = null;
  useSession.setState({ status: "signedOut" });
  await deleteSecret(STORAGE_KEY).catch((error) =>
    console.error("Could not remove the saved session:", error)
  );
};

export const signOut = async () => {
  const token = refreshToken;
  await clearSession();
  // Tell Cognito too, so a stolen copy stops working. Fine to fail offline.
  if (token) cognito.revoke(token).catch(() => {});
};

const refreshAccessToken = async (token: string): Promise<string | null> => {
  try {
    const tokens = await cognito.refresh(token);
    // They may have signed out, or in as someone else, while we waited.
    return token === refreshToken ? keepAccessToken(tokens) : null;
  } catch (error) {
    const rejected =
      error instanceof cognito.CognitoError &&
      ["NotAuthorizedException", "UserNotFoundException"].includes(error.code);
    // Any other failure, such as no internet, must not sign people out.
    if (!rejected) throw error;
    if (token === refreshToken) await clearSession();
    return null;
  }
};

/** A working access token, or null when nobody is signed in. */
export const getAccessToken = async (forceNew = false) => {
  await restoreSession();
  if (!refreshToken) return null;
  if (accessToken && !forceNew && Date.now() < expiresAt) return accessToken;
  // Screens load several things at once; they should share one refresh.
  if (!refreshing) {
    const mine = refreshAccessToken(refreshToken).finally(() => {
      if (refreshing === mine) refreshing = null;
    });
    refreshing = mine;
  }
  return refreshing;
};
