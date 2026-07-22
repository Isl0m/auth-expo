import { readFileSync } from "node:fs";

import admin from "firebase-admin";

const serviceAccount = JSON.parse(
  readFileSync(new URL("../../service-account.json", import.meta.url), "utf8"),
);

admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });

export const adminAuth = admin.auth();
