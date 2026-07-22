import { sql } from "drizzle-orm";

import type { Queryable } from "../db/index.ts";

export const PAGE_SIZE = 12;
export const EXPLORE_SLOTS = 4;
const MAX_PER_CATEGORY = 3;
const HALF_LIFE_SECONDS = 3 * 24 * 60 * 60;
const PROFILE_WINDOW = 100;

const W_CATEGORY = 3.0;
const W_TAGS = 2.0;
const W_BRAND = 1.5;
const W_RATING = 0.3;
const W_PRICE = 0.2;

const num = (n: number) => sql.raw(String(n));

export type Candidate = { id: number; category: string };

const toCandidate = (row: Record<string, unknown>): Candidate => ({
  id: Number(row.id),
  category: String(row.category),
});

function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function diversify<T extends Candidate>(picks: T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const pick of picks) {
    const group = groups.get(pick.category);
    if (group) group.push(pick);
    else groups.set(pick.category, [pick]);
  }

  const out: T[] = [];
  let previous: string | null = null;

  while (out.length < picks.length) {
    const remaining = [...groups.entries()].filter(([, g]) => g.length > 0);
    if (remaining.length === 0) break;

    // Always take from the largest group that isn't the one just emitted.
    // Draining the biggest first is what keeps a dominant category from being
    // stranded at the end with nothing left to separate it from itself; the
    // shuffle only breaks ties, so equal-sized categories still vary per page.
    const eligible = shuffle(remaining.filter(([c]) => c !== previous));
    const [category, group] =
      eligible.reduce<[string, T[]] | null>(
        (best, entry) => (best === null || entry[1].length > best[1].length ? entry : best),
        null,
      ) ?? remaining[0];

    out.push(group.shift() as T);
    previous = category;
  }

  return out;
}

const excluding = (ids: number[]) =>
  ids.length === 0
    ? sql``
    : sql`AND NOT (p.id = ANY(${sql.param(ids)}::int[]))`;

const unseen = (uid: string) => sql`
  NOT EXISTS (
    SELECT 1 FROM feed_items f
    WHERE f.uid = ${uid} AND f.product_id = p.id
  )
`;

const profileCte = (uid: string) => sql`
  recent AS (
    SELECT p.category, p.brand, p.tags, p.price,
           power(
             0.5,
             EXTRACT(EPOCH FROM (now() - c.clicked_at)) / ${num(HALF_LIFE_SECONDS)}
           ) AS w
    FROM clicks c
    JOIN products p ON p.id = c.product_id
    WHERE c.uid = ${uid}
    ORDER BY c.clicked_at DESC
    LIMIT ${num(PROFILE_WINDOW)}
  ),
  total AS (SELECT NULLIF(SUM(w), 0) AS w FROM recent),
  cat_w AS (
    SELECT category, SUM(w) / (SELECT w FROM total) AS w
    FROM recent GROUP BY category
  ),
  brand_w AS (
    SELECT brand, SUM(w) / (SELECT w FROM total) AS w
    FROM recent WHERE brand IS NOT NULL GROUP BY brand
  ),
  tag_w AS (
    SELECT t AS tag, SUM(w) / (SELECT w FROM total) AS w
    FROM recent, unnest(tags) AS t GROUP BY t
  ),
  price_pref AS (
    SELECT SUM(price * w) / NULLIF(SUM(w), 0) AS avg_price FROM recent
  )
`;

export async function rankCandidates(
  tx: Queryable,
  uid: string,
  limit: number,
  excludeIds: number[] = [],
): Promise<Candidate[]> {
  const result = await tx.execute(sql`
    WITH ${profileCte(uid)},
    candidates AS (
      SELECT p.* FROM products p
      WHERE ${unseen(uid)} ${excluding(excludeIds)}
    ),
    scored AS (
      SELECT c.id, c.category,
             ${num(W_CATEGORY)} * COALESCE(cat_w.w, 0)
           + ${num(W_TAGS)} * COALESCE(
               (SELECT SUM(tag_w.w) FROM tag_w WHERE tag_w.tag = ANY(c.tags)), 0
             )
           + ${num(W_BRAND)} * COALESCE(brand_w.w, 0)
           + ${num(W_RATING)} * (c.rating / 5.0)
           + ${num(W_PRICE)} * (
               CASE WHEN COALESCE(pp.avg_price, 0) = 0 THEN 0
                    ELSE exp(GREATEST(-40, -abs(c.price - pp.avg_price) / pp.avg_price))
               END
             ) AS score
      FROM candidates c
      LEFT JOIN cat_w ON cat_w.category = c.category
      LEFT JOIN brand_w ON brand_w.brand = c.brand
      CROSS JOIN price_pref pp
    ),
    capped AS (
      SELECT *,
             row_number() OVER (
               PARTITION BY category ORDER BY score DESC, id
             ) AS rank_in_category
      FROM scored
    )
    SELECT id, category FROM capped
    WHERE rank_in_category <= ${num(MAX_PER_CATEGORY)}
    ORDER BY score DESC, id
    LIMIT ${num(limit)}
  `);

  return result.rows.map(toCandidate);
}

export async function seedCandidates(
  tx: Queryable,
  uid: string,
  limit: number,
): Promise<Candidate[]> {
  const result = await tx.execute(sql`
    WITH ranked AS (
      SELECT p.id, p.category,
             row_number() OVER (
               PARTITION BY p.category ORDER BY p.rating DESC, p.id
             ) AS rn
      FROM products p
      WHERE ${unseen(uid)}
    )
    SELECT id, category FROM ranked ORDER BY rn, random() LIMIT ${num(limit)}
  `);

  return result.rows.map(toCandidate);
}

export async function exploreCandidates(
  tx: Queryable,
  uid: string,
  limit: number,
  excludeIds: number[] = [],
): Promise<Candidate[]> {
  if (limit <= 0) return [];

  const result = await tx.execute(sql`
    SELECT p.id, p.category FROM products p
    WHERE ${unseen(uid)} ${excluding(excludeIds)}
    ORDER BY random()
    LIMIT ${num(limit)}
  `);

  return result.rows.map(toCandidate);
}

export type CategoryWeight = {
  category: string;
  weight: number;
  clicks: number;
};

export async function readCategoryWeights(
  tx: Queryable,
  uid: string,
): Promise<CategoryWeight[]> {
  const result = await tx.execute(sql`
    WITH ${profileCte(uid)}
    SELECT category,
           SUM(w) / (SELECT NULLIF(SUM(w), 0) FROM recent) AS weight,
           COUNT(*)::int AS clicks
    FROM recent
    GROUP BY category
    ORDER BY weight DESC
  `);

  return result.rows.map((row) => ({
    category: String(row.category),
    weight: Number(row.weight),
    clicks: Number(row.clicks),
  }));
}
