import { db } from "../../src/db/index.js";
import { posts, comments, users } from "../../src/db/schema.js";
import { eq } from "drizzle-orm";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const POSITIVE_INT_REGEX = /^\d{1,10}$/;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function parsePositiveInt(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 2147483647) {
    return value;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!POSITIVE_INT_REGEX.test(trimmed)) return null;
    const parsed = Number(trimmed);
    if (Number.isInteger(parsed) && parsed > 0 && parsed <= 2147483647) {
      return parsed;
    }
  }
  return null;
}

export interface ResolvedPostIdentity {
  id: number;
  publicId: string;
  userId: number;
  visibility: string;
  moderationStatus: string;
  communityId: number | null;
}

/**
 * Resolves a post identifier (UUID publicId or legacy integer ID) to its canonical record.
 */
export async function resolvePostByIdentifier(
  rawIdentifier: string | number | undefined | null
): Promise<ResolvedPostIdentity | null> {
  if (rawIdentifier === undefined || rawIdentifier === null) return null;
  const str = String(rawIdentifier).trim();
  if (!str) return null;

  if (isUuid(str)) {
    const [row] = await db
      .select({
        id: posts.id,
        publicId: posts.publicId,
        userId: posts.userId,
        visibility: posts.visibility,
        moderationStatus: posts.moderationStatus,
        communityId: posts.communityId,
      })
      .from(posts)
      .where(eq(posts.publicId, str.toLowerCase()))
      .limit(1);
    return row || null;
  }

  const intId = parsePositiveInt(str);
  if (intId !== null) {
    const [row] = await db
      .select({
        id: posts.id,
        publicId: posts.publicId,
        userId: posts.userId,
        visibility: posts.visibility,
        moderationStatus: posts.moderationStatus,
        communityId: posts.communityId,
      })
      .from(posts)
      .where(eq(posts.id, intId))
      .limit(1);
    return row || null;
  }

  return null;
}

export async function resolvePostInternalId(
  rawIdentifier: string | number | undefined | null
): Promise<number | null> {
  const resolved = await resolvePostByIdentifier(rawIdentifier);
  return resolved ? resolved.id : null;
}

export interface ResolvedCommentIdentity {
  id: number;
  publicId: string;
  postId: number;
  userId: number;
  content: string;
  moderationStatus: string;
}

/**
 * Resolves a comment identifier (UUID publicId or legacy integer ID) to its canonical record.
 */
export async function resolveCommentByIdentifier(
  rawIdentifier: string | number | undefined | null
): Promise<ResolvedCommentIdentity | null> {
  if (rawIdentifier === undefined || rawIdentifier === null) return null;
  const str = String(rawIdentifier).trim();
  if (!str) return null;

  if (isUuid(str)) {
    const [row] = await db
      .select({
        id: comments.id,
        publicId: comments.publicId,
        postId: comments.postId,
        userId: comments.userId,
        content: comments.content,
        moderationStatus: comments.moderationStatus,
      })
      .from(comments)
      .where(eq(comments.publicId, str.toLowerCase()))
      .limit(1);
    return row || null;
  }

  const intId = parsePositiveInt(str);
  if (intId !== null) {
    const [row] = await db
      .select({
        id: comments.id,
        publicId: comments.publicId,
        postId: comments.postId,
        userId: comments.userId,
        content: comments.content,
        moderationStatus: comments.moderationStatus,
      })
      .from(comments)
      .where(eq(comments.id, intId))
      .limit(1);
    return row || null;
  }

  return null;
}

export async function resolveUserInternalId(
  rawIdentifier: string | number | undefined | null
): Promise<number | null> {
  if (rawIdentifier === undefined || rawIdentifier === null) return null;
  const str = String(rawIdentifier).trim();
  if (!str) return null;

  if (isUuid(str)) {
    const [row] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.publicId, str.toLowerCase()))
      .limit(1);
    return row ? row.id : null;
  }

  const intId = parsePositiveInt(str);
  if (intId !== null) {
    const [row] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, intId))
      .limit(1);
    return row ? row.id : null;
  }

  return null;
}
