import { Router } from "express";

import { consumeSession, createSession } from "./sessions.ts";

// ---- HTTP API the app talks to -------------------------------------------

export const telegramRouter = Router();

telegramRouter.post("/sessions", (_req, res) => {
  res.json({ code: createSession() });
});

telegramRouter.get("/sessions/:code", (req, res) => {
  const session = consumeSession(req.params.code);

  if (!session) {
    res.status(404).json({ status: "expired" });
    return;
  }

  if (session.status === "done") {
    res.json({ status: "done", token: session.token });
    return;
  }

  res.json({ status: "pending" });
});
