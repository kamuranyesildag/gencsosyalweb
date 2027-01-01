import { useState, useEffect } from 'react';
import { fetchApi } from '../lib/api';

const SEARCH_CACHE_TTL_MS = 60_000;
const MAX_SEARCH_CACHE_SIZE = 40;
const liveSearchCache = new Map<string, { data: any[]; expiresAt: number }>();

export function useLiveSearch(query: string, type: 'users' | 'tags' = 'users') {
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    const cacheKey = `${type}:${trimmed.toLocaleLowerCase('tr-TR')}`;
    const cached = liveSearchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      setResults(cached.data);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetchApi(
          `/search?q=${encodeURIComponent(trimmed)}&type=${type}&limit=5`,
          { signal: controller.signal }
        );
        const json = await res.json();
        if (!controller.signal.aborted && json.success) {
          const data = Array.isArray(json.data) ? json.data : [];
          if (liveSearchCache.size >= MAX_SEARCH_CACHE_SIZE) {
            const oldestKey = liveSearchCache.keys().next().value;
            if (oldestKey) liveSearchCache.delete(oldestKey);
          }
          liveSearchCache.set(cacheKey, {
            data,
            expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
          });
          setResults(data);
        }
      } catch (error: any) {
        if (error?.name !== 'AbortError') {
          console.error('Live search error:', error);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, type]);

  return { results, loading };
}
