import { randomBytes } from "node:crypto";

const SESSION_TTL_MS = 5 * 60 * 1000;

export type Session = {
  status: "pending" | "done";
  token: string | null;
  expiresAt: number;
};

const sessions = new Map<string, Session>(); // code -> { status, token, expiresAt }
const chatToCode = new Map<number, string>(); // Telegram chat id -> session code

export function createSession(): string {
  // 128 bits. The code is all that guards handing a Firebase custom token to
  // an unauthenticated caller, and 32 hex chars still fits Telegram's 64-char
  // deep-link start payload.
  const code = randomBytes(16).toString("hex");
  sessions.set(code, {
    status: "pending",
    token: null,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return code;
}

export function getSession(code: string): Session | null {
  const session = sessions.get(code);
  if (!session || session.expiresAt < Date.now()) return null;
  return session;
}

export function consumeSession(code: string): Session | null {
  const session = getSession(code);
  if (session?.status === "done") sessions.delete(code); // each token is delivered only once
  return session;
}

export function linkChat(chatId: number, code: string): void {
  chatToCode.set(chatId, code);
}

export function sessionForChat(chatId: number): Session | null {
  const code = chatToCode.get(chatId);
  return code ? getSession(code) : null;
}

export function unlinkChat(chatId: number): void {
  chatToCode.delete(chatId);
}
