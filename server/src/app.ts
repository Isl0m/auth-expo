import express from "express";

import { feedRouter } from "./feed/feed.routes.ts";
import { errorHandler } from "./middleware/error-handler.ts";
import { telegramRouter } from "./telegram/telegram.routes.ts";

export function createApp() {
  const app = express();

  app.use(express.json());

  app.use((_req, res, next) => {
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    next();
  });
  app.options(/.*/, (_req, res) => res.sendStatus(204));

  app.get("/health", (_req, res) => res.json({ ok: true }));

  app.use(telegramRouter);
  app.use(feedRouter);

  app.use(errorHandler);

  return app;
}
