import { eq, or } from "drizzle-orm";
import { db } from "../../src/db/index.js";
import type { DbTransaction } from "../../src/db/index.js";
import { musicTracks } from "../../src/db/schema.js";
import { isSafeAppleMediaUrl } from "../routes/music.js";

export interface PostMusicPayload {
  id?: string | number | null;
  externalId?: string | null;
  title: string;
  artist: string;
  album?: string | null;
  artworkUrl?: string | null;
  previewUrl: string;
  durationSec?: number | null;
  genre?: string | null;
  coverColor?: string | null;
}

export interface SerializedMusicTrack {
  id: number;
  externalId: string;
  provider: string;
  title: string;
  artist: string;
  album: string | null;
  artworkUrl: string | null;
  previewUrl: string;
  durationSec: number;
  genre: string | null;
  coverColor: string;
}

export class MusicTrackError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function serializeMusicTrack(row: any): SerializedMusicTrack | null {
  if (!row) return null;
  return {
    id: Number(row.id),
    externalId: String(row.externalId),
    provider: String(row.provider || "itunes"),
    title: String(row.title),
    artist: String(row.artist),
    album: row.album ? String(row.album) : null,
    artworkUrl: row.artworkUrl ? String(row.artworkUrl) : null,
    previewUrl: String(row.previewUrl),
    durationSec: Number(row.durationSec) || 30,
    genre: row.genre ? String(row.genre) : null,
    coverColor: String(row.coverColor || "#38BDF8"),
  };
}

export async function resolveOrUpsertMusicTrack(
  executor: DbTransaction | typeof db,
  input: {
    musicTrackId?: number | string | null;
    musicTrack?: PostMusicPayload | null;
  }
): Promise<SerializedMusicTrack | null> {
  const { musicTrackId, musicTrack } = input;

  if (musicTrack) {
    const extId = String(musicTrack.externalId ?? musicTrack.id ?? "").trim();
    if (!extId || extId.length > 128) {
      throw new MusicTrackError(
        400,
        "INVALID_MUSIC_TRACK",
        "Geçersiz müzik parçası kimliği."
      );
    }

    if (!isSafeAppleMediaUrl(musicTrack.previewUrl)) {
      throw new MusicTrackError(
        400,
        "INVALID_MUSIC_URL",
        "Yalnızca güvenli iTunes ses önizleme adresleri kabul edilir."
      );
    }

    const safeArtworkUrl =
      musicTrack.artworkUrl && musicTrack.artworkUrl.trim()
        ? isSafeAppleMediaUrl(musicTrack.artworkUrl)
          ? musicTrack.artworkUrl.trim()
          : null
        : null;

    if (musicTrack.artworkUrl && musicTrack.artworkUrl.trim() && !safeArtworkUrl) {
      throw new MusicTrackError(
        400,
        "INVALID_MUSIC_ARTWORK_URL",
        "Geçersiz albüm kapağı adresi."
      );
    }

    const safeCoverColor =
      musicTrack.coverColor && /^#[0-9A-Fa-f]{6}$/.test(musicTrack.coverColor.trim())
        ? musicTrack.coverColor.trim()
        : "#38BDF8";

    const durationSec =
      typeof musicTrack.durationSec === "number" && Number.isFinite(musicTrack.durationSec)
        ? Math.max(5, Math.min(3600, Math.round(musicTrack.durationSec)))
        : 30;

    const [saved] = await executor
      .insert(musicTracks)
      .values({
        provider: "itunes",
        externalId: extId,
        title: musicTrack.title.trim().slice(0, 160),
        artist: musicTrack.artist.trim().slice(0, 160),
        album: musicTrack.album?.trim().slice(0, 180) || null,
        artworkUrl: safeArtworkUrl,
        previewUrl: musicTrack.previewUrl.trim(),
        durationSec,
        genre: musicTrack.genre?.trim().slice(0, 80) || null,
        coverColor: safeCoverColor,
      })
      .onConflictDoUpdate({
        target: [musicTracks.provider, musicTracks.externalId],
        set: {
          title: musicTrack.title.trim().slice(0, 160),
          artist: musicTrack.artist.trim().slice(0, 160),
          album: musicTrack.album?.trim().slice(0, 180) || null,
          artworkUrl: safeArtworkUrl,
          previewUrl: musicTrack.previewUrl.trim(),
          durationSec,
          genre: musicTrack.genre?.trim().slice(0, 80) || null,
          coverColor: safeCoverColor,
        },
      })
      .returning();

    return serializeMusicTrack(saved);
  }

  if (musicTrackId !== undefined && musicTrackId !== null && String(musicTrackId).trim() !== "") {
    const rawStr = String(musicTrackId).trim();
    const numericCandidate = /^\d+$/.test(rawStr) ? Number(rawStr) : NaN;
    const isPgInt32 =
      Number.isInteger(numericCandidate) && numericCandidate > 0 && numericCandidate <= 2147483647;

    const rows = await executor
      .select()
      .from(musicTracks)
      .where(
        isPgInt32
          ? or(eq(musicTracks.id, numericCandidate), eq(musicTracks.externalId, rawStr))
          : eq(musicTracks.externalId, rawStr)
      )
      .limit(1);

    if (rows.length === 0) {
      throw new MusicTrackError(
        404,
        "MUSIC_TRACK_NOT_FOUND",
        "Seçilen müzik parçası bulunamadı."
      );
    }

    return serializeMusicTrack(rows[0]);
  }

  return null;
}
