import assert from "node:assert/strict";

import { sql } from "drizzle-orm";

import { syncCatalog } from "../src/feed/catalog.ts";
import { db, pool, runMigrations } from "../src/db/index.ts";
import { loadFeed, recordClick, resetFeed } from "../src/feed/feed.service.ts";
import { EXPLORE_SLOTS, PAGE_SIZE } from "../src/feed/recommender.ts";
import { clicks, feedItems, users } from "../src/db/schema.ts";

const UID = "test:feed";

async function main() {
  await runMigrations();
  console.log("migrations ok");

  const synced = await syncCatalog();
  console.log(`catalog synced: ${synced} products`);
  assert.ok(synced > 100, "expected the full dummyjson catalog");

  await db.delete(feedItems).where(sql`uid = ${UID}`);
  await db.delete(clicks).where(sql`uid = ${UID}`);
  await db.delete(users).where(sql`uid = ${UID}`);
  await db.insert(users).values({ uid: UID });

  const first = await loadFeed(UID, 0, PAGE_SIZE);
  assert.equal(first.items.length, PAGE_SIZE, "first page should be full");
  assert.ok(first.hasMore);
  console.log(
    "page 1 (seed):",
    first.items.map((i) => `${i.id}:${i.category}`).join(", "),
  );
  const distinctCategories = new Set(first.items.map((i) => i.category)).size;
  assert.equal(
    distinctCategories,
    PAGE_SIZE,
    `cold start should span ${PAGE_SIZE} categories`,
  );

  const target = first.items.find((i) => i.category === "smartphones")
    ?? first.items[0];
  await recordClick(UID, target.id);
  await recordClick(UID, target.id);
  console.log(`clicked product ${target.id} (${target.category}) twice`);

  const second = await loadFeed(UID, first.nextCursor, PAGE_SIZE);
  assert.equal(second.items.length, PAGE_SIZE, "second page should be full");
  console.log(
    "page 2 (reco):",
    second.items.map((i) => `${i.id}:${i.category}:${i.reason}`).join(", "),
  );

  const recoRows = second.items.filter((i) => i.reason === "reco");
  const matching = recoRows.filter((i) => i.category === target.category).length;
  assert.ok(
    matching > 0,
    `expected page 2 recommendations to favour "${target.category}"`,
  );
  console.log(
    `  ${matching}/${recoRows.length} recommended items match the clicked category`,
  );
  const adjacentDuplicates = second.items.filter(
    (item, i) => i > 0 && second.items[i - 1].category === item.category,
  );
  const categoryCounts = new Map<string, number>();
  for (const item of second.items) {
    categoryCounts.set(
      item.category,
      (categoryCounts.get(item.category) ?? 0) + 1,
    );
  }
  const biggest = Math.max(...categoryCounts.values());
  const unavoidable = Math.max(0, 2 * biggest - second.items.length - 1);
  assert.ok(
    adjacentDuplicates.length <= unavoidable,
    `same-category products should be spread out; found ${adjacentDuplicates.length} ` +
      `adjacent pairs, at most ${unavoidable} unavoidable`,
  );
  console.log(
    `  categories spread out: ${adjacentDuplicates.length} adjacent same-category pairs ✓`,
  );

  assert.equal(
    second.items.filter((i) => i.reason === "explore").length,
    EXPLORE_SLOTS,
    `expected ${EXPLORE_SLOTS} exploration slots`,
  );

  const firstAgain = await loadFeed(UID, 0, PAGE_SIZE);
  assert.deepEqual(
    firstAgain.items.map((i) => i.id),
    first.items.map((i) => i.id),
    "page 1 must be byte-identical after new clicks and a new page",
  );
  console.log("page 1 unchanged after clicking + paging ✓");

  const all = [...first.items, ...second.items].map((i) => i.id);
  assert.equal(new Set(all).size, all.length, "feed must not repeat products");
  console.log("no duplicates across pages ✓");

  let cursor = second.nextCursor;
  let total = PAGE_SIZE * 2;
  let guard = 0;
  for (;;) {
    const page = await loadFeed(UID, cursor, PAGE_SIZE);
    if (page.items.length === 0) break;
    total += page.items.length;
    cursor = page.nextCursor;
    if (!page.hasMore || ++guard > 40) break;
  }
  const [{ size }] = await db
    .select({ size: sql<number>`count(*)::int` })
    .from(feedItems)
    .where(sql`uid = ${UID}`);
  console.log(`scrolled to the end: ${total} items, feed_items rows = ${size}`);
  assert.equal(size, synced, "every product should be used exactly once");

  await resetFeed(UID);
  const [{ remaining }] = await db
    .select({ remaining: sql<number>`count(*)::int` })
    .from(clicks)
    .where(sql`uid = ${UID}`);
  assert.equal(remaining, 2, "reset must keep the click log");
  const afterReset = await loadFeed(UID, 0, PAGE_SIZE);
  assert.equal(afterReset.items.length, PAGE_SIZE);
  assert.ok(
    afterReset.items.every((i) => i.reason !== "seed"),
    "after a reset the profile already exists, so no seed page",
  );
  console.log("reset rebuilds a personalised feed and keeps clicks ✓");

  console.log("\nall assertions passed");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
