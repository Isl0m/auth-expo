import { eq } from "drizzle-orm";
import { Router } from "express";

import { db } from "../db/index.ts";
import { products } from "../db/schema.ts";
import { asyncRoute } from "../middleware/async-route.ts";
import { requireUser, type AuthedRequest } from "../middleware/require-user.ts";
import { syncCatalog } from "./catalog.ts";
import {
  PAGE_SIZE,
  getProfile,
  loadFeed,
  recordClick,
  resetFeed,
} from "./feed.service.ts";

export const feedRouter = Router();

feedRouter.use(asyncRoute(requireUser));

feedRouter.get(
  "/feed",
  asyncRoute(async (req, res) => {
    const { uid } = req as AuthedRequest;

    const cursor = Number.parseInt(String(req.query.cursor ?? "0"), 10);
    const limit = Number.parseInt(String(req.query.limit ?? PAGE_SIZE), 10);

    if (!Number.isInteger(cursor) || cursor < 0) {
      res.status(400).json({ error: "cursor must be a non-negative integer." });
      return;
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      res.status(400).json({ error: "limit must be between 1 and 50." });
      return;
    }

    res.json(await loadFeed(uid, cursor, limit));
  }),
);

feedRouter.post(
  "/clicks",
  asyncRoute(async (req, res) => {
    const { uid } = req as AuthedRequest;
    const productId = Number(req.body?.productId);

    if (!Number.isInteger(productId)) {
      res.status(400).json({ error: "productId must be an integer." });
      return;
    }

    if (!(await recordClick(uid, productId))) {
      res.status(404).json({ error: "Unknown product." });
      return;
    }

    res.status(201).json({ ok: true });
  }),
);

feedRouter.post(
  "/feed/reset",
  asyncRoute(async (req, res) => {
    await resetFeed((req as AuthedRequest).uid);
    res.json({ ok: true });
  }),
);

feedRouter.get(
  "/feed/profile",
  asyncRoute(async (req, res) => {
    res.json(await getProfile((req as AuthedRequest).uid));
  }),
);

feedRouter.get(
  "/products/:id",
  asyncRoute(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: "Invalid product id." });
      return;
    }

    const [product] = await db.select().from(products).where(eq(products.id, id));

    if (!product) {
      res.status(404).json({ error: "Unknown product." });
      return;
    }

    res.json(product);
  }),
);

feedRouter.post(
  "/catalog/sync",
  asyncRoute(async (_req, res) => {
    res.json({ synced: await syncCatalog() });
  }),
);
