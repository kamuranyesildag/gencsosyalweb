import { Router } from "express";
import { z } from "zod";
import { optionalAuth } from "../middleware/auth.js";
import { standardLimiter } from "../middleware/rateLimiter.js";

export const musicRouter = Router();

export interface MusicSearchTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string | null;
  previewUrl: string;
  durationSec: number;
  genre: string;
  coverColor: string;
}

const CATEGORY_TERMS = {
  trending: "türkçe pop",
  turkce_pop: "türkçe hit şarkılar",
  rap_hiphop: "türkçe rap",
  lofi: "lofi chill beats",
  rock: "türkçe rock",
  akustik: "türkçe akustik",
} as const;

type MusicCategory = keyof typeof CATEGORY_TERMS;

const COVER_PALETTE = [
  "#38BDF8",
  "#F43F5E",
  "#A855F7",
  "#10B981",
  "#F59E0B",
  "#EC4899",
  "#6366F1",
  "#14B8A6",
];

const searchQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z
    .enum(["trending", "turkce_pop", "rap_hiphop", "lofi", "rock", "akustik"])
    .optional(),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/)
    .optional(),
  limit: z.coerce.number().int().min(1).max(30).optional(),
});

interface CacheEntry {
  expiresAt: number;
  tracks: MusicSearchTrack[];
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 120;
const searchCache = new Map<string, CacheEntry>();

export function isSafeAppleMediaUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === "mzstatic.com" ||
      host.endsWith(".mzstatic.com") ||
      host === "apple.com" ||
      host.endsWith(".apple.com")
    );
  } catch {
    return false;
  }
}

function sanitizeAppleArtworkUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return null;
  const normalized = rawUrl.trim().replace(/^http:\/\//i, "https://");
  const upgraded = normalized.replace(/\/\d+x\d+bb\.(jpg|png|webp)$/i, "/300x300bb.$1");
  return isSafeAppleMediaUrl(upgraded) ? upgraded : isSafeAppleMediaUrl(normalized) ? normalized : null;
}

function sanitizeApplePreviewUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return null;
  const normalized = rawUrl.trim().replace(/^http:\/\//i, "https://");
  return isSafeAppleMediaUrl(normalized) ? normalized : null;
}

function pickCoverColor(trackId: string): string {
  let hash = 0;
  for (let i = 0; i < trackId.length; i++) {
    hash = (hash * 31 + trackId.charCodeAt(i)) >>> 0;
  }
  return COVER_PALETTE[hash % COVER_PALETTE.length];
}

function getCachedTracks(cacheKey: string): MusicSearchTrack[] | null {
  const entry = searchCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    searchCache.delete(cacheKey);
    return null;
  }
  return entry.tracks;
}

function setCachedTracks(cacheKey: string, tracks: MusicSearchTrack[]): void {
  if (searchCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey) searchCache.delete(oldestKey);
  }
  searchCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    tracks,
  });
}

musicRouter.get("/search", optionalAuth, standardLimiter, async (req, res) => {
  try {
    const parsed = searchQuerySchema.safeParse({
      q: typeof req.query.q === "string" ? req.query.q : undefined,
      category: typeof req.query.category === "string" ? req.query.category : undefined,
      country: typeof req.query.country === "string" ? req.query.country : undefined,
      limit: req.query.limit,
    });

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Geçersiz müzik arama parametreleri.",
        },
      });
    }

    const rawQuery = parsed.data.q || "";
    const category: MusicCategory = parsed.data.category || "trending";
    const country = parsed.data.country || "TR";
    const limit = parsed.data.limit || 24;
    const term = rawQuery.length > 0 ? rawQuery : CATEGORY_TERMS[category];

    const cacheKey = `${country}:${limit}:${term.toLowerCase()}`;
    const cached = getCachedTracks(cacheKey);
    if (cached) {
      return res.json({
        success: true,
        data: cached,
        meta: { term, country, cached: true },
      });
    }

    const itunesUrl = new URL("https://itunes.apple.com/search");
    itunesUrl.searchParams.set("term", term);
    itunesUrl.searchParams.set("media", "music");
    itunesUrl.searchParams.set("entity", "song");
    itunesUrl.searchParams.set("country", country);
    itunesUrl.searchParams.set("limit", String(limit));

    const upstreamRes = await fetch(itunesUrl.toString(), {
      method: "GET",
      signal: AbortSignal.timeout(6500),
      headers: {
        Accept: "application/json",
        "User-Agent": "GencSosyal/1.0",
      },
    });

    if (!upstreamRes.ok) {
      return res.status(503).json({
        success: false,
        error: {
          code: "MUSIC_UPSTREAM_ERROR",
          message: "Müzik servisine şu anda ulaşılamıyor. Lütfen tekrar deneyin.",
        },
      });
    }

    const payload = (await upstreamRes.json().catch(() => null)) as {
      results?: Array<Record<string, unknown>>;
    } | null;

    const rawResults = Array.isArray(payload?.results) ? payload.results : [];
    const seenIds = new Set<string>();
    const tracks: MusicSearchTrack[] = [];

    for (const item of rawResults) {
      const trackIdNum = Number(item.trackId);
      const title = typeof item.trackName === "string" ? item.trackName.trim() : "";
      const artist = typeof item.artistName === "string" ? item.artistName.trim() : "";
      const previewUrl = sanitizeApplePreviewUrl(item.previewUrl);

      if (!Number.isFinite(trackIdNum) || trackIdNum <= 0 || !title || !artist || !previewUrl) {
        continue;
      }

      const id = String(trackIdNum);
      if (seenIds.has(id)) continue;
      seenIds.add(id);

      const album =
        typeof item.collectionName === "string" && item.collectionName.trim()
          ? item.collectionName.trim()
          : title;
      const genre =
        typeof item.primaryGenreName === "string" && item.primaryGenreName.trim()
          ? item.primaryGenreName.trim()
          : "Müzik";
      const durationMs = Number(item.trackTimeMillis);
      const durationSec =
        Number.isFinite(durationMs) && durationMs > 0 ? Math.round(durationMs / 1000) : 30;

      tracks.push({
        id,
        title: title.slice(0, 120),
        artist: artist.slice(0, 120),
        album: album.slice(0, 140),
        artworkUrl: sanitizeAppleArtworkUrl(item.artworkUrl100 || item.artworkUrl60),
        previewUrl,
        durationSec,
        genre: genre.slice(0, 60),
        coverColor: pickCoverColor(id),
      });
    }

    setCachedTracks(cacheKey, tracks);

    return res.json({
      success: true,
      data: tracks,
      meta: { term, country, cached: false },
    });
  } catch (error) {
    console.error("iTunes music search error:", error);
    return res.status(503).json({
      success: false,
      error: {
        code: "MUSIC_SEARCH_UNAVAILABLE",
        message: "Müzik araması yapılırken bağlantı kurulamadı. Lütfen tekrar deneyin.",
      },
    });
  }
});
