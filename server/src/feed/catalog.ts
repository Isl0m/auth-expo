import { count, sql } from "drizzle-orm";

import { db } from "../db/index.ts";
import { products, type NewProduct } from "../db/schema.ts";

const FIELDS = [
  "id",
  "title",
  "description",
  "category",
  "brand",
  "tags",
  "price",
  "discountPercentage",
  "rating",
  "stock",
  "thumbnail",
].join(",");

const CATALOG_URL = `https://dummyjson.com/products?limit=0&select=${FIELDS}`;

type DummyProduct = {
  id: number;
  title: string;
  description?: string;
  category: string;
  brand?: string;
  tags?: string[];
  price: number;
  discountPercentage?: number;
  rating?: number;
  stock?: number;
  thumbnail?: string;
};

export async function syncCatalog(): Promise<number> {
  const res = await fetch(CATALOG_URL);
  if (!res.ok) throw new Error(`dummyjson responded ${res.status}`);

  const body = (await res.json()) as { products: DummyProduct[] };
  const rows: NewProduct[] = body.products.map((p) => ({
    id: p.id,
    title: p.title,
    description: p.description ?? null,
    category: p.category,
    brand: p.brand ?? null,
    tags: p.tags ?? [],
    price: p.price,
    discountPercentage: p.discountPercentage ?? 0,
    rating: p.rating ?? 0,
    stock: p.stock ?? 0,
    thumbnail: p.thumbnail ?? null,
  }));

  if (rows.length === 0) return 0;

  await db
    .insert(products)
    .values(rows)
    .onConflictDoUpdate({
      target: products.id,
      set: {
        title: sql`excluded.title`,
        description: sql`excluded.description`,
        category: sql`excluded.category`,
        brand: sql`excluded.brand`,
        tags: sql`excluded.tags`,
        price: sql`excluded.price`,
        discountPercentage: sql`excluded.discount_percentage`,
        rating: sql`excluded.rating`,
        stock: sql`excluded.stock`,
        thumbnail: sql`excluded.thumbnail`,
        syncedAt: sql`now()`,
      },
    });

  return rows.length;
}

export async function ensureCatalog(): Promise<void> {
  const [row] = await db.select({ total: count() }).from(products);
  if (row.total > 0) return;

  const synced = await syncCatalog();
  console.log(`Catalog seeded with ${synced} products from dummyjson.`);
}
