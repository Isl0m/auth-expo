import { and, asc, eq, gt, sql } from "drizzle-orm";

import { db, type Transaction } from "../db/index.ts";
import { clicks, feedItems, products, type FeedReason } from "../db/schema.ts";
import {
  EXPLORE_SLOTS,
  PAGE_SIZE,
  diversify,
  exploreCandidates,
  rankCandidates,
  readCategoryWeights,
  seedCandidates,
  type Candidate,
} from "./recommender.ts";

export { PAGE_SIZE };

async function materializePage(tx: Transaction, uid: string): Promise<number> {
  await tx.execute(sql`SELECT 1 FROM users WHERE uid = ${uid} FOR UPDATE`);

  const cursor = await tx.execute(sql`
    SELECT COALESCE(MAX(page), -1) + 1 AS next_page,
           COALESCE(MAX(position), 0) + 1 AS next_position
    FROM feed_items WHERE uid = ${uid}
  `);
  const nextPage = Number(cursor.rows[0].next_page);
  const nextPosition = Number(cursor.rows[0].next_position);

  const [clickRow] = await tx
    .select({ total: sql<number>`count(*)::int` })
    .from(clicks)
    .where(eq(clicks.uid, uid));

  const picks: (Candidate & { reason: FeedReason })[] = [];
  const tag = (reason: FeedReason) => (c: Candidate) => ({ ...c, reason });

  if (clickRow.total === 0) {
    const seeds = await seedCandidates(tx, uid, PAGE_SIZE);
    picks.push(...seeds.map(tag("seed")));
  } else {
    const top = await rankCandidates(tx, uid, PAGE_SIZE - EXPLORE_SLOTS);
    picks.push(...top.map(tag("reco")));

    const chosen = () => picks.map((p) => p.id);
    const explore = await exploreCandidates(tx, uid, EXPLORE_SLOTS, chosen());
    picks.push(...explore.map(tag("explore")));

    if (picks.length < PAGE_SIZE) {
      const extra = await rankCandidates(
        tx,
        uid,
        PAGE_SIZE - picks.length,
        chosen(),
      );
      picks.push(...extra.map(tag("reco")));
    }
  }

  if (picks.length === 0) return 0;

  const ordered = diversify(picks);

  await tx
    .insert(feedItems)
    .values(
      ordered.map((pick, i) => ({
        uid,
        position: nextPosition + i,
        productId: pick.id,
        page: nextPage,
        reason: pick.reason,
      })),
    )
    .onConflictDoNothing();

  return ordered.length;
}

export type FeedRow = {
  position: number;
  reason: FeedReason;
  id: number;
  title: string;
  description: string | null;
  category: string;
  brand: string | null;
  tags: string[];
  price: number;
  discountPercentage: number;
  rating: number;
  stock: number;
  thumbnail: string | null;
};

async function readSlice(
  uid: string,
  after: number,
  limit: number,
): Promise<FeedRow[]> {
  return db
    .select({
      position: feedItems.position,
      reason: feedItems.reason,
      id: products.id,
      title: products.title,
      description: products.description,
      category: products.category,
      brand: products.brand,
      tags: products.tags,
      price: products.price,
      discountPercentage: products.discountPercentage,
      rating: products.rating,
      stock: products.stock,
      thumbnail: products.thumbnail,
    })
    .from(feedItems)
    .innerJoin(products, eq(products.id, feedItems.productId))
    .where(and(eq(feedItems.uid, uid), gt(feedItems.position, after)))
    .orderBy(asc(feedItems.position))
    .limit(limit);
}

export async function loadFeed(
  uid: string,
  cursor: number,
  limit: number,
): Promise<{ items: FeedRow[]; nextCursor: number; hasMore: boolean }> {
  let items = await readSlice(uid, cursor, limit);

  for (let i = 0; items.length < limit && i < 3; i++) {
    const appended = await db.transaction((tx) => materializePage(tx, uid));
    if (appended === 0) break;
    items = await readSlice(uid, cursor, limit);
  }

  return {
    items,
    nextCursor: items.at(-1)?.position ?? cursor,
    hasMore: items.length === limit,
  };
}

export async function recordClick(
  uid: string,
  productId: number,
): Promise<boolean> {
  const [product] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, productId));

  if (!product) return false;

  await db.insert(clicks).values({ uid, productId });
  return true;
}

export async function resetFeed(uid: string): Promise<void> {
  await db.delete(feedItems).where(eq(feedItems.uid, uid));
}

export async function getProfile(uid: string) {
  const categories = await readCategoryWeights(db, uid);

  const [totals] = await db
    .select({ clicks: sql<number>`count(*)::int` })
    .from(clicks)
    .where(eq(clicks.uid, uid));

  const [shown] = await db
    .select({ feedSize: sql<number>`count(*)::int` })
    .from(feedItems)
    .where(eq(feedItems.uid, uid));

  return {
    totalClicks: totals.clicks,
    feedSize: shown.feedSize,
    categories,
  };
}
