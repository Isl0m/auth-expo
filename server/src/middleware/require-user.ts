import { sql } from "drizzle-orm";
import type { NextFunction, Request, Response } from "express";

import { db } from "../db/index.ts";
import { users } from "../db/schema.ts";
import { adminAuth } from "../lib/firebase.ts";

export type AuthedRequest = Request & { uid: string };

const SEEN_TTL_MS = 5 * 60 * 1000;
const recentlySeen = new Map<string, number>();

async function touchUser(
  uid: string,
  email: string | null,
  displayName: string | null,
): Promise<void> {
  const now = Date.now();
  const last = recentlySeen.get(uid);
  if (last && now - last < SEEN_TTL_MS) return;

  await db
    .insert(users)
    .values({ uid, email, displayName })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        lastSeenAt: sql`now()`,
        email: sql`coalesce(excluded.email, ${users.email})`,
        displayName: sql`coalesce(excluded.display_name, ${users.displayName})`,
      },
    });

  recentlySeen.set(uid, now);
}

export async function requireUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : null;

  if (!token) {
    res.status(401).json({ error: "Missing bearer token." });
    return;
  }

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch {
    res.status(401).json({ error: "Invalid or expired token." });
    return;
  }

  await touchUser(
    decoded.uid,
    decoded.email ?? null,
    (decoded.name as string | undefined) ?? null,
  );

  (req as AuthedRequest).uid = decoded.uid;
  next();
}
