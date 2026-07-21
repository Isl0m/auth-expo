import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  FacebookAuthProvider,
  signOut as firebaseSignOut,
  GoogleAuthProvider,
  isSignInWithEmailLink,
  sendSignInLinkToEmail,
  signInWithCredential,
  signInWithCustomToken,
  signInWithEmailLink,
} from "firebase/auth";

import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { AccessToken, LoginManager } from "react-native-fbsdk-next";
import { auth } from "./firebase";

let configured = false;

export async function signInWithGoogle() {
  if (!configured) {
    GoogleSignin.configure({
      webClientId: process.env.EXPO_PUBLIC_WEB_CLIENT_ID,
    });
    configured = true;
  }

  await GoogleSignin.hasPlayServices();
  const result = await GoogleSignin.signIn();
  const idToken = result.data?.idToken;
  if (!idToken) throw new Error("Google sign-in was cancelled.");
  await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
}

const MAGIC_LINK_EMAIL_KEY = "magicLinkEmail";

export async function sendMagicLink(email: string): Promise<void> {
  await sendSignInLinkToEmail(auth, email, {
    url: `${process.env.EXPO_PUBLIC_API_URL}/finishSignIn`,
    handleCodeInApp: true,
    android: { packageName: "com.islom.authexpo", installApp: false },
  });
  await AsyncStorage.setItem(MAGIC_LINK_EMAIL_KEY, email);
}

function extractEmailLink(url: string): string {
  const match = url.match(/[?&]link=([^&]+)/);
  let link = match ? match[1] : url;
  for (let i = 0; i < 3 && !link.includes("oobCode="); i++) {
    try {
      const decoded = decodeURIComponent(link);
      if (decoded === link) break;
      link = decoded;
    } catch {
      break;
    }
  }
  return link;
}

export async function completeMagicLink(openedUrl: string): Promise<boolean> {
  const url = extractEmailLink(openedUrl);
  if (!isSignInWithEmailLink(auth, url)) return false;
  const email = await AsyncStorage.getItem(MAGIC_LINK_EMAIL_KEY);
  if (!email) {
    throw new Error(
      "Open the link on the device you requested it from, or enter your email again.",
    );
  }
  await signInWithEmailLink(auth, email, url);
  await AsyncStorage.removeItem(MAGIC_LINK_EMAIL_KEY);
  return true;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function signInWithFacebook(): Promise<void> {
  const result = await LoginManager.logInWithPermissions([
    "public_profile",
    "email",
  ]);
  if (result.isCancelled) {
    throw new Error("Facebook sign-in was cancelled.");
  }

  const token = await AccessToken.getCurrentAccessToken();
  if (!token) throw new Error("Facebook did not return an access token.");

  await signInWithCredential(
    auth,
    FacebookAuthProvider.credential(token.accessToken),
  );
}

const TELEGRAM_SERVER = process.env.EXPO_PUBLIC_TELEGRAM_SERVER;
const TELEGRAM_BOT = process.env.EXPO_PUBLIC_TELEGRAM_BOT;

export async function createTelegramSession(): Promise<string> {
  const res = await fetch(`${TELEGRAM_SERVER}/sessions`, { method: "POST" });
  if (!res.ok) throw new Error("Could not reach the auth server.");
  const { code } = (await res.json()) as { code: string };
  return code;
}

export function getTelegramBotUrl(sessionCode: string): string {
  return `https://t.me/${TELEGRAM_BOT}?start=${sessionCode}`;
}

export async function waitForTelegramLogin(sessionCode: string): Promise<void> {
  const deadline = Date.now() + 5 * 60 * 1000;
  while (Date.now() < deadline) {
    const res = await fetch(`${TELEGRAM_SERVER}/sessions/${sessionCode}`);
    if (res.status === 404) {
      throw new Error("This sign-in expired. Try again.");
    }
    const data = (await res.json()) as { status: string; token?: string };
    if (data.status === "done" && data.token) {
      await signInWithCustomToken(auth, data.token);
      return;
    }
    await delay(2000);
  }
  throw new Error("Timed out waiting for Telegram. Try again.");
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(auth);
}
