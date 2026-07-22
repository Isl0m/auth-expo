# auth-exp server

Express + Postgres (Drizzle) backing the Telegram sign-in flow and the
personalised product feed. TypeScript runs directly on Node ≥ 23 — there is no
build step.

## Setup

1. **Create the database.** As a Postgres superuser:

   ```sql
   CREATE ROLE auth_exp LOGIN PASSWORD 'auth_exp';
   CREATE DATABASE auth_exp OWNER auth_exp;
   ```

   On Fedora that is usually `sudo -u postgres psql`.

2. **Configure.** Copy `.env.example` to `.env` and fill in `BOT_TOKEN` and
   `DATABASE_URL`.

3. **Run.**

   ```bash
   npm install
   npm start
   ```

   On boot the server applies any pending migrations from `drizzle/` and, if
   `products` is empty, pulls the DummyJSON catalog (194 products).

## Layout

```
src/
  index.ts                entrypoint: migrate, seed catalog, listen, start bot
  app.ts                  express assembly
  config/env.ts           env vars, validated once
  db/
    index.ts              pool, drizzle client, runMigrations()
    schema.ts             table definitions
    migrations/           generated SQL (committed)
  lib/firebase.ts         firebase-admin init
  middleware/
    require-user.ts       verifies the Firebase ID token
    async-route.ts        forwards rejected promises to the error handler
    error-handler.ts
  feed/
    recommender.ts        WHAT to recommend — scoring, all tuning constants
    feed.service.ts       HOW pages are stored — materialization and paging
    feed.routes.ts
    catalog.ts            DummyJSON mirror
  telegram/
    bot.ts, sessions.ts, telegram.routes.ts
tests/feed.test.ts
```

`recommender.ts` and `feed.service.ts` are split on purpose: changing the
scoring formula should never touch how pages are stored, and vice versa.

## How the feed works

The feed is **materialized**, not recomputed. `feed_items` stores an ordered,
per-user list of products; a page is scored once, written down, and never
re-ranked. That is what makes the three requirements hold:

| Requirement | Mechanism |
| --- | --- |
| Loaded products never move or disappear | pages are frozen once written to `feed_items` |
| A product is never shown twice | `UNIQUE (uid, product_id)` on `feed_items` |
| Later pages follow the user's clicks | each new page is scored against a profile derived from `clicks` |

A click only influences pages that have not been built yet.

### Why there is a `users` table

Firebase remains the source of truth for identity. The `users` row is only a
local projection of the uid, so that:

- `clicks` and `feed_items` can carry a foreign key, and deleting one row wipes
  all of a user's data via `ON DELETE CASCADE`;
- `SELECT ... FOR UPDATE` on it serializes concurrent `/feed` requests, stopping
  two in-flight calls from both building page N.

It is written at most once every five minutes per user (see `require-user.ts`),
not on every request.

### Scoring

The taste profile is derived on every request from the user's 100 most recent
clicks, weighted so a click's influence halves every three days. It is four
normalised distributions — category, tag, brand, and preferred price band —
combined in one SQL query in `feed.ts`:

```
score = 3.0 * category_affinity
      + 2.0 * summed_tag_affinity
      + 1.5 * brand_affinity
      + 0.2 * (rating / 5)
      + 0.3 * exp(-|price - preferred_price| / preferred_price)
```

Two of the ten slots per page go to random unseen products (`reason = 'explore'`)
so the feed cannot collapse into a single category.

Score alone is not enough to build a page from. Two more steps run on top:

1. **A per-category cap** (`MAX_PER_CATEGORY = 3`). Click one smartphone and the
   eight highest-scoring products are eight smartphones; capping forces the page
   to reach past its single best category. Applied in SQL with
   `row_number() OVER (PARTITION BY category ORDER BY score DESC)`.
2. **Round-robin interleaving** (`diversify()`). The picks are dealt out one per
   category before any category gets a second, so similar products never land
   back to back and exploration picks aren't all stranded at the end of the
   page. Score order is preserved within a category, so the strongest match is
   still the first of its kind the user sees. Group order is reshuffled each
   round, so two pages built from the same profile don't come out identical.

With no clicks yet, the first page takes the top-rated product from ten
different categories — a diverse cold start makes the first clicks far more
informative than ten variations of the same thing.

## API

All routes need `Authorization: Bearer <firebase-id-token>`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/feed?cursor=0&limit=10` | next slice; `cursor` is the last `position` the client holds |
| `POST` | `/clicks` | `{ productId }` — the only signal the recommender learns from |
| `POST` | `/feed/reset` | drop the feed, keep the click history (pull-to-refresh) |
| `GET` | `/feed/profile` | current category weights, for debugging |
| `GET` | `/products/:id` | product detail |
| `POST` | `/catalog/sync` | re-pull DummyJSON |

Unauthenticated: `GET /health`, and the Telegram sign-in routes `POST /sessions`
and `GET /sessions/:code`.

## Schema changes

```bash
npm run db:generate   # writes a new migration to drizzle/ (no DB needed)
npm run db:push       # or push the schema straight to the database
npm run db:studio     # browse the data
```

## Tests

`npm test` runs `feed.test.ts` against the database in `DATABASE_URL`. It
asserts the cold start spans ten categories, that clicking shifts the next
page's recommendations, that page 1 is byte-identical afterwards, that no
product repeats across the whole 194-product catalog, and that a reset keeps
click history. It writes under the uid `test:feed` and does not touch Firebase.
