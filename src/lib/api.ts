import { auth } from "./firebase";

const BASE_URL = process.env.EXPO_PUBLIC_SERVER_URL;

export type Product = {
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

export type FeedReason = "seed" | "reco" | "explore";

export type FeedItem = Product & {
  position: number;
  reason: FeedReason;
};

export type FeedPage = {
  items: FeedItem[];
  nextCursor: number;
  hasMore: boolean;
};

export type FeedProfile = {
  totalClicks: number;
  feedSize: number;
  categories: { category: string; weight: number; clicks: number }[];
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("You need to be signed in.");

  const token = await user.getIdToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(body?.error ?? `Request failed (${res.status}).`);
  }

  return (await res.json()) as T;
}

export function fetchFeed(cursor: number, limit = 12): Promise<FeedPage> {
  return request<FeedPage>(`/feed?cursor=${cursor}&limit=${limit}`);
}

export function trackClick(productId: number): Promise<{ ok: true }> {
  return request<{ ok: true }>("/clicks", {
    method: "POST",
    body: JSON.stringify({ productId }),
  });
}

export function resetFeed(): Promise<{ ok: true }> {
  return request<{ ok: true }>("/feed/reset", { method: "POST" });
}

export function fetchProduct(id: number): Promise<Product> {
  return request<Product>(`/products/${id}`);
}

export function fetchProfile(): Promise<FeedProfile> {
  return request<FeedProfile>("/feed/profile");
}
