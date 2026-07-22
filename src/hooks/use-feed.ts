import { useCallback, useEffect, useRef, useState } from "react";

import {
  fetchFeed,
  resetFeed,
  trackClick,
  type FeedItem,
} from "@/lib/api";

export function useFeed() {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const cursor = useRef(0);
  const busy = useRef(false);

  const loadMore = useCallback(async () => {
    if (busy.current || !hasMore) return;
    busy.current = true;

    try {
      const page = await fetchFeed(cursor.current);
      cursor.current = page.nextCursor;
      setItems((prev) => [...prev, ...page.items]);
      setHasMore(page.hasMore);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load products.");
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [hasMore]);

  useEffect(() => {
    void loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setRefreshing(true);

    try {
      await resetFeed();
      const page = await fetchFeed(0);
      cursor.current = page.nextCursor;
      setItems(page.items);
      setHasMore(page.hasMore);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not refresh.");
    } finally {
      busy.current = false;
      setRefreshing(false);
    }
  }, []);

  const recordClick = useCallback((productId: number) => {
    trackClick(productId).catch(() => {});
  }, []);

  return { items, error, loading, refreshing, hasMore, loadMore, refresh, recordClick };
}
