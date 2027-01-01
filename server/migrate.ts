import path from "path";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { sql } from "drizzle-orm";
import { db, createPool } from "../src/db/index.js";

export async function runMigration(isStandalone = false) {
  if (process.env.NODE_ENV !== "production") {
    const dotenv = await import("dotenv");
    dotenv.config();
  }

  let exitCode = 0;
  console.log("🚀 Starting database migration...");

  const execSafe = async (rawSql: string) => {
    const statements = rawSql
      .split(/;\s*(?:\r?\n|$)/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const stmt of statements) {
      try {
        if (global._pgliteClient) {
          await global._pgliteClient.exec(stmt.endsWith(";") ? stmt : `${stmt};`);
        } else {
          await db.execute(sql.raw(stmt));
        }
      } catch (err: any) {
        console.warn(
          `⚠️ Schema sync warning (${stmt.slice(0, 80).replace(/\s+/g, " ")}...):`,
          err?.message || err
        );
      }
    }
  };

  try {
    const pool = createPool();
    try {
      if (pool) {
        await migratePg(db, { migrationsFolder: path.join(process.cwd(), "migrations") });
      } else {
        await migratePglite(db, { migrationsFolder: path.join(process.cwd(), "migrations") });
      }
    } catch (migErr: any) {
      const errCode = String(migErr?.cause?.code || migErr?.code || "");
      const errMsg = String(migErr?.cause?.message || migErr?.message || "");
      if (errCode === "42P07" || errMsg.includes("already exists")) {
        console.warn("⚠️ Tablolar zaten mevcut, idempotent şema senkronizasyonu ile devam ediliyor...");
      } else {
        console.warn("⚠️ Standart migrasyon uyarısı, idempotent şema senkronizasyonu çalıştırılıyor:", errMsg);
      }
    }

    // Core schema synchronization & idempotent safety checks (executed statement-by-statement)
    await execSafe(`
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_official_account" boolean DEFAULT false NOT NULL;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "official_notify_enabled" boolean DEFAULT true NOT NULL;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "official_priority" varchar(20) DEFAULT 'normal' NOT NULL;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "two_factor_enabled" boolean DEFAULT false NOT NULL;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "two_factor_secret" text;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_minor" boolean DEFAULT false NOT NULL;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "age_verification_status" varchar(30) DEFAULT 'UNVERIFIED' NOT NULL;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "age_verification_token" text;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "age_verified_at" timestamp;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "age_verification_method" varchar(50);
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "banned_at" timestamp;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "ban_reason" text;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "ban_expires_at" timestamp;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "verification_category" varchar(50);
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "verified_at" timestamp;
      UPDATE "users" SET "role" = UPPER("role") WHERE "role" IN ('admin', 'user', 'moderator');

      CREATE TABLE IF NOT EXISTS "verification_requests" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "category" varchar(50) DEFAULT 'INDIVIDUAL' NOT NULL,
        "status" varchar(30) DEFAULT 'pending' NOT NULL,
        "reason" text NOT NULL,
        "supporting_links" jsonb DEFAULT '[]'::jsonb NOT NULL,
        "supporting_documents" jsonb DEFAULT '[]'::jsonb NOT NULL,
        "info_request_message" text,
        "applicant_response" text,
        "eligibility_snapshot" jsonb DEFAULT '{}'::jsonb NOT NULL,
        "admin_note" text,
        "rejection_reason" text,
        "cooldown_until" timestamp,
        "reviewed_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "reviewed_at" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      ALTER TABLE "verification_requests" ADD COLUMN IF NOT EXISTS "category" varchar(50) DEFAULT 'INDIVIDUAL' NOT NULL;
      ALTER TABLE "verification_requests" ALTER COLUMN "status" TYPE varchar(30);
      ALTER TABLE "verification_requests" ADD COLUMN IF NOT EXISTS "supporting_links" jsonb DEFAULT '[]'::jsonb NOT NULL;
      ALTER TABLE "verification_requests" ADD COLUMN IF NOT EXISTS "supporting_documents" jsonb DEFAULT '[]'::jsonb NOT NULL;
      ALTER TABLE "verification_requests" ADD COLUMN IF NOT EXISTS "info_request_message" text;
      ALTER TABLE "verification_requests" ADD COLUMN IF NOT EXISTS "applicant_response" text;
      ALTER TABLE "verification_requests" ADD COLUMN IF NOT EXISTS "eligibility_snapshot" jsonb DEFAULT '{}'::jsonb NOT NULL;
      ALTER TABLE "verification_requests" ADD COLUMN IF NOT EXISTS "cooldown_until" timestamp;
      CREATE INDEX IF NOT EXISTS "verification_requests_category_idx" ON "verification_requests" ("category");

      ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "onboarding_completed" boolean DEFAULT false NOT NULL;
      ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "interests" jsonb DEFAULT '[]'::jsonb;
      ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "birth_date" timestamp;
      ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "is_screenshot_protected" boolean DEFAULT false NOT NULL;
      ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "daily_screen_time_limit_minutes" integer DEFAULT 120;
      ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "profile_customization" jsonb DEFAULT '{}'::jsonb;
      ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "account_type" varchar(30) DEFAULT 'PERSONAL' NOT NULL;
      ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "account_category" varchar(60);
      ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "public_analytics_enabled" boolean DEFAULT false NOT NULL;

      CREATE TABLE IF NOT EXISTS "profile_views" (
        "id" serial PRIMARY KEY NOT NULL,
        "profile_user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "viewer_user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "viewer_hash" varchar(64) NOT NULL,
        "day_key" varchar(16) NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "profile_views_daily_viewer_unq" UNIQUE("profile_user_id", "viewer_hash", "day_key")
      );
      CREATE INDEX IF NOT EXISTS "profile_views_profile_date_idx" ON "profile_views" ("profile_user_id", "created_at");

      ALTER TABLE "follows" ADD COLUMN IF NOT EXISTS "notification_preference" varchar(20) DEFAULT 'standard' NOT NULL;

      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "public_id" varchar(36);
      UPDATE "users" SET "public_id" = lower(
        substr(md5(random()::text || clock_timestamp()::text || "id"::text || 'u1'), 1, 8) || '-' ||
        substr(md5(random()::text || "id"::text || 'u2'), 1, 4) || '-4' ||
        substr(md5(random()::text || "id"::text || 'u3'), 1, 3) || '-a' ||
        substr(md5(clock_timestamp()::text || "id"::text || 'u4'), 1, 3) || '-' ||
        substr(md5(random()::text || clock_timestamp()::text || "id"::text || 'u5'), 1, 12)
      ) WHERE "public_id" IS NULL OR "public_id" = '';
      ALTER TABLE "users" ALTER COLUMN "public_id" SET NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS "users_public_id_uidx" ON "users" ("public_id");

      ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "public_id" varchar(36);
      UPDATE "posts" SET "public_id" = lower(
        substr(md5(random()::text || clock_timestamp()::text || "id"::text || 'p1'), 1, 8) || '-' ||
        substr(md5(random()::text || "id"::text || 'p2'), 1, 4) || '-4' ||
        substr(md5(random()::text || "id"::text || 'p3'), 1, 3) || '-a' ||
        substr(md5(clock_timestamp()::text || "id"::text || 'p4'), 1, 3) || '-' ||
        substr(md5(random()::text || clock_timestamp()::text || "id"::text || 'p5'), 1, 12)
      ) WHERE "public_id" IS NULL OR "public_id" = '';
      ALTER TABLE "posts" ALTER COLUMN "public_id" SET NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS "posts_public_id_uidx" ON "posts" ("public_id");

      ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "community_id" integer;
      ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "post_type" varchar(20) DEFAULT 'NORMAL' NOT NULL;
      ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "quoted_post_id" integer;
      ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "moderation_status" varchar(20) DEFAULT 'APPROVED' NOT NULL;
      ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "content_warning" text;
      ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "base_score" real DEFAULT 0 NOT NULL;
      ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "view_count" integer DEFAULT 0 NOT NULL;

      ALTER TABLE "comments" ADD COLUMN IF NOT EXISTS "public_id" varchar(36);
      UPDATE "comments" SET "public_id" = lower(
        substr(md5(random()::text || clock_timestamp()::text || "id"::text || 'c1'), 1, 8) || '-' ||
        substr(md5(random()::text || "id"::text || 'c2'), 1, 4) || '-4' ||
        substr(md5(random()::text || "id"::text || 'c3'), 1, 3) || '-a' ||
        substr(md5(clock_timestamp()::text || "id"::text || 'c4'), 1, 3) || '-' ||
        substr(md5(random()::text || clock_timestamp()::text || "id"::text || 'c5'), 1, 12)
      ) WHERE "public_id" IS NULL OR "public_id" = '';
      ALTER TABLE "comments" ALTER COLUMN "public_id" SET NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS "comments_public_id_uidx" ON "comments" ("public_id");

      ALTER TABLE "comments" ADD COLUMN IF NOT EXISTS "moderation_status" varchar(20) DEFAULT 'APPROVED' NOT NULL;
      ALTER TABLE "project_comments" ADD COLUMN IF NOT EXISTS "moderation_status" varchar(20) DEFAULT 'APPROVED' NOT NULL;

      ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "project_id" integer;
      ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "project_comment_id" integer;
      ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "community_id" integer;

      CREATE TABLE IF NOT EXISTS "announcements" (
        "id" serial PRIMARY KEY NOT NULL,
        "title" varchar(255) NOT NULL,
        "content" text NOT NULL,
        "image_url" text,
        "button_text" varchar(100),
        "button_url" text,
        "status" varchar(30) DEFAULT 'draft' NOT NULL,
        "target_type" varchar(30) DEFAULT 'all' NOT NULL,
        "target_role" varchar(50),
        "priority" integer DEFAULT 0 NOT NULL,
        "starts_at" timestamp,
        "ends_at" timestamp,
        "created_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "button_text" varchar(100);
      ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "button_url" text;
      ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "status" varchar(30) DEFAULT 'draft' NOT NULL;
      ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "target_type" varchar(30) DEFAULT 'all' NOT NULL;
      ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "target_role" varchar(50);
      ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "ends_at" timestamp;

      CREATE TABLE IF NOT EXISTS "announcement_views" (
        "id" serial PRIMARY KEY NOT NULL,
        "announcement_id" integer NOT NULL REFERENCES "announcements"("id") ON DELETE CASCADE,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "seen_at" timestamp DEFAULT now() NOT NULL,
        "dismissed_at" timestamp,
        "clicked_cta" boolean DEFAULT false NOT NULL,
        CONSTRAINT "announcement_views_user_announcement_unq" UNIQUE("announcement_id", "user_id")
      );

      ALTER TABLE "announcement_views" ADD COLUMN IF NOT EXISTS "dismissed_at" timestamp;
      ALTER TABLE "announcement_views" ADD COLUMN IF NOT EXISTS "clicked_cta" boolean DEFAULT false NOT NULL;

      CREATE TABLE IF NOT EXISTS "appeals" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "appeal_type" varchar(50) DEFAULT 'ACCOUNT_SUSPENSION' NOT NULL,
        "ban_reason" text,
        "reason" text NOT NULL,
        "status" varchar(20) DEFAULT 'PENDING' NOT NULL,
        "admin_response" text,
        "reviewed_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "human_review_notes" text,
        "reviewed_at" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      ALTER TABLE "appeals" ADD COLUMN IF NOT EXISTS "appeal_type" varchar(50) DEFAULT 'ACCOUNT_SUSPENSION' NOT NULL;
      ALTER TABLE "appeals" ADD COLUMN IF NOT EXISTS "ban_reason" text;
      ALTER TABLE "appeals" ADD COLUMN IF NOT EXISTS "admin_response" text;
      ALTER TABLE "appeals" ADD COLUMN IF NOT EXISTS "human_review_notes" text;

      ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "category" varchar(50) DEFAULT 'Genel' NOT NULL;
      ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "is_private" boolean DEFAULT false NOT NULL;
      ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "rules" text;
      ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp;

      CREATE TABLE IF NOT EXISTS "community_join_requests" (
        "id" serial PRIMARY KEY NOT NULL,
        "community_id" integer NOT NULL REFERENCES "communities"("id") ON DELETE CASCADE,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "status" varchar(20) DEFAULT 'PENDING' NOT NULL,
        "note" text,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "community_join_requests_user_community_unq" ON "community_join_requests" ("community_id", "user_id");

      CREATE TABLE IF NOT EXISTS "community_audit_logs" (
        "id" serial PRIMARY KEY NOT NULL,
        "community_id" integer NOT NULL REFERENCES "communities"("id") ON DELETE CASCADE,
        "actor_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "target_user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "action" varchar(50) NOT NULL,
        "details" text,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "community_audit_logs_community_idx" ON "community_audit_logs" ("community_id");

      CREATE TABLE IF NOT EXISTS "league_seasons" (
        "id" serial PRIMARY KEY NOT NULL,
        "year" integer NOT NULL UNIQUE,
        "title" varchar(150) NOT NULL,
        "theme" varchar(150),
        "description" text,
        "registration_start_date" timestamp NOT NULL,
        "registration_end_date" timestamp NOT NULL,
        "start_date" timestamp NOT NULL,
        "end_date" timestamp NOT NULL,
        "status" varchar(30) DEFAULT 'UPCOMING' NOT NULL,
        "settings" jsonb DEFAULT '{"ageGroups":["13-15","16-17","18+"],"pointsCorrect":100,"pointsHardBonus":50,"maxSpeedBonus":25,"questionTimeLimit":20,"questionsPerMatch":8,"simulationMode":false}'::jsonb NOT NULL,
        "champion_user_id" integer,
        "total_participants" integer DEFAULT 0 NOT NULL,
        "total_matches" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      CREATE TABLE IF NOT EXISTS "league_participants" (
        "id" serial PRIMARY KEY NOT NULL,
        "season_id" integer NOT NULL REFERENCES "league_seasons"("id") ON DELETE CASCADE,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "age_group" varchar(20) NOT NULL,
        "total_points" integer DEFAULT 0 NOT NULL,
        "matches_played" integer DEFAULT 0 NOT NULL,
        "matches_won" integer DEFAULT 0 NOT NULL,
        "correct_answers_count" integer DEFAULT 0 NOT NULL,
        "total_answers_count" integer DEFAULT 0 NOT NULL,
        "current_round" varchar(30) DEFAULT 'QUALIFIERS' NOT NULL,
        "status" varchar(30) DEFAULT 'ACTIVE' NOT NULL,
        "is_flagged" boolean DEFAULT false NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "league_participants_season_user_unq" ON "league_participants" ("season_id", "user_id");

      CREATE TABLE IF NOT EXISTS "league_questions" (
        "id" serial PRIMARY KEY NOT NULL,
        "question" text NOT NULL,
        "category" varchar(50) NOT NULL,
        "difficulty" varchar(20) DEFAULT 'MEDIUM' NOT NULL,
        "age_group" varchar(20) DEFAULT 'ALL' NOT NULL,
        "language" varchar(10) DEFAULT 'tr' NOT NULL,
        "explanation" text,
        "source_type" varchar(30) DEFAULT 'MANUAL' NOT NULL,
        "source_reference" text,
        "status" varchar(20) DEFAULT 'ACTIVE' NOT NULL,
        "usage_count" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      CREATE TABLE IF NOT EXISTS "league_question_options" (
        "id" serial PRIMARY KEY NOT NULL,
        "question_id" integer NOT NULL REFERENCES "league_questions"("id") ON DELETE CASCADE,
        "option_key" varchar(5) NOT NULL,
        "option_text" text NOT NULL,
        "is_correct" boolean DEFAULT false NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "league_question_options_q_key_unq" ON "league_question_options" ("question_id", "option_key");

      CREATE TABLE IF NOT EXISTS "league_matches" (
        "id" serial PRIMARY KEY NOT NULL,
        "season_id" integer NOT NULL REFERENCES "league_seasons"("id") ON DELETE CASCADE,
        "stage" varchar(30) DEFAULT 'QUALIFIERS' NOT NULL,
        "age_group" varchar(20) DEFAULT '13-15' NOT NULL,
        "player1_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "player2_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "is_vs_bot" boolean DEFAULT false NOT NULL,
        "bot_name" varchar(50),
        "winner_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "player1_score" integer DEFAULT 0 NOT NULL,
        "player2_score" integer DEFAULT 0 NOT NULL,
        "status" varchar(20) DEFAULT 'PENDING' NOT NULL,
        "current_question_index" integer DEFAULT 0 NOT NULL,
        "question_started_at" timestamp,
        "started_at" timestamp,
        "completed_at" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL
      );

      CREATE TABLE IF NOT EXISTS "league_match_questions" (
        "id" serial PRIMARY KEY NOT NULL,
        "match_id" integer NOT NULL REFERENCES "league_matches"("id") ON DELETE CASCADE,
        "question_id" integer NOT NULL REFERENCES "league_questions"("id") ON DELETE CASCADE,
        "order" integer NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "league_match_questions_match_q_unq" ON "league_match_questions" ("match_id", "question_id");

      CREATE TABLE IF NOT EXISTS "league_match_answers" (
        "id" serial PRIMARY KEY NOT NULL,
        "match_id" integer NOT NULL REFERENCES "league_matches"("id") ON DELETE CASCADE,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "question_id" integer NOT NULL REFERENCES "league_questions"("id") ON DELETE CASCADE,
        "selected_option" varchar(5),
        "is_correct" boolean DEFAULT false NOT NULL,
        "points_earned" integer DEFAULT 0 NOT NULL,
        "time_taken_ms" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "league_match_answers_match_user_q_unq" ON "league_match_answers" ("match_id", "user_id", "question_id");

      CREATE TABLE IF NOT EXISTS "quiz_question_sets" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "title" varchar(120) NOT NULL,
        "description" text,
        "category" varchar(50) DEFAULT 'Genel Kültür' NOT NULL,
        "difficulty" varchar(20) DEFAULT 'Orta' NOT NULL,
        "is_public" boolean DEFAULT false NOT NULL,
        "question_count" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "quiz_question_sets_user_idx" ON "quiz_question_sets" ("user_id");
      CREATE INDEX IF NOT EXISTS "quiz_question_sets_public_idx" ON "quiz_question_sets" ("is_public");

      CREATE TABLE IF NOT EXISTS "quiz_question_set_items" (
        "id" serial PRIMARY KEY NOT NULL,
        "set_id" integer NOT NULL REFERENCES "quiz_question_sets"("id") ON DELETE CASCADE,
        "question" text NOT NULL,
        "explanation" text,
        "order" integer DEFAULT 1 NOT NULL,
        "options" jsonb NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "quiz_question_set_items_set_idx" ON "quiz_question_set_items" ("set_id");

      CREATE TABLE IF NOT EXISTS "quiz_rooms" (
        "id" serial PRIMARY KEY NOT NULL,
        "code" varchar(10) NOT NULL UNIQUE,
        "title" varchar(150) NOT NULL,
        "host_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "category" varchar(50) DEFAULT 'Karışık' NOT NULL,
        "difficulty" varchar(20) DEFAULT 'Karışık' NOT NULL,
        "question_count" integer DEFAULT 10 NOT NULL,
        "time_per_question" integer DEFAULT 20 NOT NULL,
        "room_type" varchar(20) DEFAULT 'PUBLIC' NOT NULL,
        "source_type" varchar(30) DEFAULT 'SYSTEM' NOT NULL,
        "question_set_id" integer REFERENCES "quiz_question_sets"("id") ON DELETE SET NULL,
        "max_players" integer DEFAULT 30 NOT NULL,
        "status" varchar(25) DEFAULT 'LOBBY' NOT NULL,
        "current_question_index" integer DEFAULT 0 NOT NULL,
        "question_started_at" timestamp,
        "started_at" timestamp,
        "finished_at" timestamp,
        "settings" jsonb DEFAULT '{"allowAnswerChange":false,"speedBonus":true,"soundEnabled":true}'::jsonb NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "quiz_rooms_code_idx" ON "quiz_rooms" ("code");
      CREATE INDEX IF NOT EXISTS "quiz_rooms_host_idx" ON "quiz_rooms" ("host_id");
      CREATE INDEX IF NOT EXISTS "quiz_rooms_status_idx" ON "quiz_rooms" ("status");

      CREATE TABLE IF NOT EXISTS "quiz_room_players" (
        "id" serial PRIMARY KEY NOT NULL,
        "room_id" integer NOT NULL REFERENCES "quiz_rooms"("id") ON DELETE CASCADE,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "score" integer DEFAULT 0 NOT NULL,
        "correct_answers_count" integer DEFAULT 0 NOT NULL,
        "wrong_answers_count" integer DEFAULT 0 NOT NULL,
        "unanswered_count" integer DEFAULT 0 NOT NULL,
        "streak" integer DEFAULT 0 NOT NULL,
        "max_streak" integer DEFAULT 0 NOT NULL,
        "rank" integer DEFAULT 1,
        "is_host" boolean DEFAULT false NOT NULL,
        "is_connected" boolean DEFAULT true NOT NULL,
        "last_active_at" timestamp DEFAULT now() NOT NULL,
        "joined_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "quiz_room_players_room_user_unq" ON "quiz_room_players" ("room_id", "user_id");
      CREATE INDEX IF NOT EXISTS "quiz_room_players_room_idx" ON "quiz_room_players" ("room_id");
      CREATE INDEX IF NOT EXISTS "quiz_room_players_user_idx" ON "quiz_room_players" ("user_id");
      CREATE INDEX IF NOT EXISTS "quiz_room_players_score_idx" ON "quiz_room_players" ("room_id", "score");

      CREATE TABLE IF NOT EXISTS "quiz_room_questions" (
        "id" serial PRIMARY KEY NOT NULL,
        "room_id" integer NOT NULL REFERENCES "quiz_rooms"("id") ON DELETE CASCADE,
        "question_id" integer REFERENCES "league_questions"("id") ON DELETE SET NULL,
        "question_text" text NOT NULL,
        "category" varchar(50) NOT NULL,
        "difficulty" varchar(20) NOT NULL,
        "explanation" text,
        "options" jsonb NOT NULL,
        "order" integer NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "quiz_room_questions_room_order_unq" ON "quiz_room_questions" ("room_id", "order");
      CREATE INDEX IF NOT EXISTS "quiz_room_questions_room_idx" ON "quiz_room_questions" ("room_id");

      CREATE TABLE IF NOT EXISTS "quiz_answers" (
        "id" serial PRIMARY KEY NOT NULL,
        "room_id" integer NOT NULL REFERENCES "quiz_rooms"("id") ON DELETE CASCADE,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "room_question_id" integer NOT NULL REFERENCES "quiz_room_questions"("id") ON DELETE CASCADE,
        "selected_option" varchar(5),
        "is_correct" boolean DEFAULT false NOT NULL,
        "points_earned" integer DEFAULT 0 NOT NULL,
        "time_taken_ms" integer DEFAULT 0 NOT NULL,
        "answered_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "quiz_answers_room_user_q_unq" ON "quiz_answers" ("room_id", "user_id", "room_question_id");
      CREATE INDEX IF NOT EXISTS "quiz_answers_room_idx" ON "quiz_answers" ("room_id");
      CREATE INDEX IF NOT EXISTS "quiz_answers_user_idx" ON "quiz_answers" ("user_id");

      CREATE TABLE IF NOT EXISTS "quiz_results" (
        "id" serial PRIMARY KEY NOT NULL,
        "room_id" integer REFERENCES "quiz_rooms"("id") ON DELETE SET NULL,
        "room_title" varchar(150) NOT NULL,
        "category" varchar(50) NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "rank" integer NOT NULL,
        "total_players" integer NOT NULL,
        "score" integer NOT NULL,
        "correct_count" integer NOT NULL,
        "wrong_count" integer NOT NULL,
        "unanswered_count" integer NOT NULL,
        "total_questions" integer NOT NULL,
        "played_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "quiz_results_user_played_idx" ON "quiz_results" ("user_id", "played_at");
      CREATE INDEX IF NOT EXISTS "quiz_results_user_score_idx" ON "quiz_results" ("user_id", "score");

      CREATE TABLE IF NOT EXISTS "quiz_invites" (
        "id" serial PRIMARY KEY NOT NULL,
        "room_id" integer NOT NULL REFERENCES "quiz_rooms"("id") ON DELETE CASCADE,
        "sender_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "receiver_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "status" varchar(20) DEFAULT 'PENDING' NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "quiz_invites_room_receiver_unq" ON "quiz_invites" ("room_id", "receiver_id");
      CREATE INDEX IF NOT EXISTS "quiz_invites_receiver_idx" ON "quiz_invites" ("receiver_id");

      CREATE TABLE IF NOT EXISTS "teknofest_events" (
        "id" serial PRIMARY KEY NOT NULL,
        "slug" varchar(50) NOT NULL UNIQUE,
        "title" varchar(150) NOT NULL,
        "theme" varchar(255),
        "description" text NOT NULL,
        "location" varchar(150) NOT NULL,
        "start_date" timestamp NOT NULL,
        "end_date" timestamp NOT NULL,
        "cover_image_url" text,
        "status" varchar(30) DEFAULT 'COMPLETED' NOT NULL,
        "is_featured" boolean DEFAULT true NOT NULL,
        "stats" jsonb DEFAULT '{"visitorCount":"1.2M+","projectCount":"1,500+","competitionsCount":"44","teamCount":"25,000+"}'::jsonb,
        "sort_order" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "teknofest_events_slug_idx" ON "teknofest_events" ("slug");
      CREATE INDEX IF NOT EXISTS "teknofest_events_status_idx" ON "teknofest_events" ("status");

      CREATE TABLE IF NOT EXISTS "teknofest_categories" (
        "id" serial PRIMARY KEY NOT NULL,
        "event_id" integer NOT NULL REFERENCES "teknofest_events"("id") ON DELETE CASCADE,
        "name" varchar(100) NOT NULL,
        "slug" varchar(100) NOT NULL,
        "icon" varchar(50) DEFAULT 'Camera' NOT NULL,
        "sort_order" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "teknofest_categories_event_slug_unq" ON "teknofest_categories" ("event_id", "slug");
      CREATE INDEX IF NOT EXISTS "teknofest_categories_event_id_idx" ON "teknofest_categories" ("event_id");

      CREATE TABLE IF NOT EXISTS "teknofest_timeline_items" (
        "id" serial PRIMARY KEY NOT NULL,
        "event_id" integer NOT NULL REFERENCES "teknofest_events"("id") ON DELETE CASCADE,
        "date_label" varchar(50) NOT NULL,
        "title" varchar(200) NOT NULL,
        "description" text,
        "icon" varchar(50) DEFAULT 'Sparkles' NOT NULL,
        "sort_order" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "teknofest_timeline_event_id_idx" ON "teknofest_timeline_items" ("event_id");

      CREATE TABLE IF NOT EXISTS "teknofest_media" (
        "id" serial PRIMARY KEY NOT NULL,
        "event_id" integer NOT NULL REFERENCES "teknofest_events"("id") ON DELETE CASCADE,
        "user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "category_id" integer REFERENCES "teknofest_categories"("id") ON DELETE SET NULL,
        "post_id" integer REFERENCES "posts"("id") ON DELETE SET NULL,
        "project_id" integer REFERENCES "projects"("id") ON DELETE SET NULL,
        "media_type" varchar(20) DEFAULT 'IMAGE' NOT NULL,
        "media_url" text NOT NULL,
        "thumbnail_url" text,
        "title" varchar(200),
        "caption" text,
        "alt_text" varchar(255),
        "credit" varchar(200) DEFAULT 'Genç Sosyal Topluluğu' NOT NULL,
        "aspect_ratio" varchar(20) DEFAULT '4:3',
        "duration" integer,
        "views_count" integer DEFAULT 0 NOT NULL,
        "likes_count" integer DEFAULT 0 NOT NULL,
        "is_featured" boolean DEFAULT false NOT NULL,
        "moderation_status" varchar(20) DEFAULT 'APPROVED' NOT NULL,
        "rejection_reason" text,
        "reviewed_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "reviewed_at" timestamp,
        "sort_order" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "teknofest_media_event_id_idx" ON "teknofest_media" ("event_id");
      CREATE INDEX IF NOT EXISTS "teknofest_media_user_id_idx" ON "teknofest_media" ("user_id");
      CREATE INDEX IF NOT EXISTS "teknofest_media_category_id_idx" ON "teknofest_media" ("category_id");
      CREATE INDEX IF NOT EXISTS "teknofest_media_mod_status_idx" ON "teknofest_media" ("moderation_status");
      CREATE INDEX IF NOT EXISTS "teknofest_media_is_featured_idx" ON "teknofest_media" ("is_featured");

      CREATE TABLE IF NOT EXISTS "teknofest_memories" (
        "id" serial PRIMARY KEY NOT NULL,
        "event_id" integer NOT NULL REFERENCES "teknofest_events"("id") ON DELETE CASCADE,
        "user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "post_id" integer REFERENCES "posts"("id") ON DELETE SET NULL,
        "content" text NOT NULL,
        "author_name" varchar(100),
        "author_title" varchar(150),
        "is_featured" boolean DEFAULT false NOT NULL,
        "moderation_status" varchar(20) DEFAULT 'APPROVED' NOT NULL,
        "rejection_reason" text,
        "reviewed_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "reviewed_at" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "teknofest_memories_event_id_idx" ON "teknofest_memories" ("event_id");
      CREATE INDEX IF NOT EXISTS "teknofest_memories_user_id_idx" ON "teknofest_memories" ("user_id");
      CREATE INDEX IF NOT EXISTS "teknofest_memories_mod_status_idx" ON "teknofest_memories" ("moderation_status");

      CREATE TABLE IF NOT EXISTS "parental_controls" (
        "id" serial PRIMARY KEY NOT NULL,
        "child_user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "parent_email" varchar(255) NOT NULL,
        "pairing_code" varchar(32) NOT NULL,
        "status" varchar(20) DEFAULT 'PENDING' NOT NULL,
        "daily_screen_time_minutes" integer DEFAULT 120 NOT NULL,
        "messaging_restricted" boolean DEFAULT true NOT NULL,
        "night_mode_enforced" boolean DEFAULT true NOT NULL,
        "attempts" integer DEFAULT 0 NOT NULL,
        "expires_at" timestamp,
        "last_notified_at" timestamp,
        "paired_at" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "parental_controls_child_unq" ON "parental_controls" ("child_user_id");
      ALTER TABLE "parental_controls" ADD COLUMN IF NOT EXISTS "expires_at" timestamp;
      ALTER TABLE "parental_controls" ADD COLUMN IF NOT EXISTS "attempts" integer DEFAULT 0 NOT NULL;
      ALTER TABLE "parental_controls" ALTER COLUMN "pairing_code" TYPE varchar(32);

      CREATE TABLE IF NOT EXISTS "age_verification_logs" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "action" varchar(50) NOT NULL,
        "calculated_age" integer,
        "verification_method" varchar(50) NOT NULL,
        "token_hash" text,
        "ip_hash" varchar(128),
        "notes" text,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "age_verification_logs_user_idx" ON "age_verification_logs" ("user_id");
    `);

    // Seed initial TEKNOFEST 2026 Event if not exists
    try {
      await execSafe(`
        UPDATE "teknofest_events"
        SET "location" = 'Şanlıurfa — GAP Havalimanı'
        WHERE "slug" = '2026' AND ("location" LIKE '%İstanbul%' OR "location" LIKE '%Atatürk%');
      `);

      const existingEvents = await db.execute(sql`SELECT id FROM "teknofest_events" WHERE "slug" = '2026' LIMIT 1;`);
      if (!existingEvents || (existingEvents as any).rows?.length === 0 || (Array.isArray(existingEvents) && existingEvents.length === 0)) {
        const evInsert = await db.execute(sql`
          INSERT INTO "teknofest_events" (
            "slug", "title", "theme", "description", "location", 
            "start_date", "end_date", "cover_image_url", "status", "is_featured", "stats"
          ) VALUES (
            '2026',
            'TEKNOFEST 2026',
            'Milli Teknoloji Hamlesi & Geleceğin Gençleri',
            'Bir festival sona erdi, anıların hikâyesi devam ediyor. TEKNOFEST''te geride kalan fotoğrafları, yarışma projelerini ve gençlerin unutulmaz anılarını keşfet.',
            'Şanlıurfa — GAP Havalimanı',
            '2026-09-30 09:00:00',
            '2026-10-04 19:00:00',
            null,
            'COMPLETED',
            true,
            '{"visitorCount":"1.5M+","projectCount":"2,100+","competitionsCount":"46","teamCount":"32,000+"}'::jsonb
          ) RETURNING "id";
        `);

        const eventId = (evInsert as any).rows?.[0]?.id || (Array.isArray(evInsert) && evInsert[0]?.id) || 1;

        if (eventId) {
          await db.execute(sql`
            INSERT INTO "teknofest_categories" ("event_id", "name", "slug", "icon", "sort_order") VALUES
            (${eventId}, 'Etkinlik', 'etkinlik', 'Camera', 1),
            (${eventId}, 'Projeler', 'projeler', 'Rocket', 2),
            (${eventId}, 'Teknoloji', 'teknoloji', 'Cpu', 3),
            (${eventId}, 'Gençler', 'gencler', 'Users', 4),
            (${eventId}, 'Yarışmalar', 'yarismalar', 'Trophy', 5),
            (${eventId}, 'Sahne & Uçuş', 'sahne', 'Plane', 6),
            (${eventId}, 'Festival Alanı', 'alan', 'MapPin', 7),
            (${eventId}, 'İlham', 'ilham', 'Sparkles', 8)
            ON CONFLICT DO NOTHING;
          `);

          await db.execute(sql`
            INSERT INTO "teknofest_timeline_items" ("event_id", "date_label", "title", "description", "icon", "sort_order") VALUES
            (${eventId}, '30 Eylül', 'Büyük Açılış Günü', 'Protokol açılışı, SoloTürk ve Türk Yıldızları nefes kesen açılış uçuşları ve stantların ilk ziyaretçilerle buluşması.', 'Plane', 1),
            (${eventId}, '01 Ekim', 'Proje ve Girişim Alanları', 'Genç geliştiricilerin ve girişimcilerin çadırlarında jüri sunumları, AR/VR ve robotik teknoloji sergileri.', 'Rocket', 2),
            (${eventId}, '02 Ekim', 'Teknoloji ve İHA Sergileri', 'Otonom sistemler, insansız hava araçları ve yapay zeka yarışmalarının eleme turları ve halka açık atölyeler.', 'Cpu', 3),
            (${eventId}, '03 Ekim', 'Büyük Yarışma Finalleri', 'Roket, Model Uydu, Tarım Teknolojileri ve Hackathon yarışmalarının final etabı ve ödül heyecanı.', 'Trophy', 4),
            (${eventId}, '04 Ekim', 'Görkemli Kapanış & Ödül Töreni', 'Dereceye giren takımların ödüllerini alması, kapanış hava gösterileri ve festival anılarının taçlanması.', 'Sparkles', 5)
            ON CONFLICT DO NOTHING;
          `);

          await db.execute(sql`
            INSERT INTO "teknofest_memories" ("event_id", "content", "author_name", "author_title", "is_featured", "moderation_status") VALUES
            (${eventId}, 'Aylarca geceli gündüzlü çalıştığımız otonom İHA projemizi jüri önünde uçurduğumuz andaki gururu asla unutamam. TEKNOFEST sadece bir yarışma değil, Türkiye''nin dört bir yanından gençlerle kurulan devasa bir kardeşlik ağı.', 'Alperen K.', 'İHA Takım Kaptanı', true, 'APPROVED'),
            (${eventId}, 'Festival çadırında küçük bir kardeşimizin robotik kolumuza bakarken gözlerinde gördüğüm o ışık, bize sabahlara kadar kod yazmanın değerini bir kez daha hissettirdi.', 'Zeynep B.', 'Yapay Zeka Yarışmacısı', true, 'APPROVED'),
            (${eventId}, 'İlk kez TEKNOFEST''e katıldık ve projemizle finalist olduk. Genç Sosyal''deki ekibimizle burada tanışmıştık, seneye şampiyonluk için geliyoruz!', 'Mert & Can', 'Girişimci Gençler', true, 'APPROVED')
            ON CONFLICT DO NOTHING;
          `);
        }
      }
    } catch (teknoSeedErr) {
      console.warn("⚠️ TEKNOFEST seed note:", teknoSeedErr);
    }

    // --- TEAMS (TAKIM KURMA & GÜVENLİK YÖNETİMİ) ---
    await execSafe(`
      CREATE TABLE IF NOT EXISTS "teams" (
        "id" serial PRIMARY KEY,
        "name" varchar(80) NOT NULL,
        "slug" varchar(100) NOT NULL UNIQUE,
        "tag" varchar(12),
        "description" text NOT NULL,
        "category" varchar(40) NOT NULL DEFAULT 'GENEL',
        "visibility" varchar(20) NOT NULL DEFAULT 'PUBLIC',
        "join_policy" varchar(20) NOT NULL DEFAULT 'APPROVAL',
        "max_members" integer NOT NULL DEFAULT 15,
        "avatar_url" text,
        "banner_color" varchar(20) NOT NULL DEFAULT '#2563EB',
        "rules" text,
        "skills_needed" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "allow_member_invites" boolean NOT NULL DEFAULT false,
        "require_verified_email_to_join" boolean NOT NULL DEFAULT false,
        "is_recruiting" boolean NOT NULL DEFAULT true,
        "is_locked" boolean NOT NULL DEFAULT false,
        "invite_code" varchar(24),
        "invite_code_enabled" boolean NOT NULL DEFAULT true,
        "invite_code_expires_at" timestamp,
        "owner_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "member_count" integer NOT NULL DEFAULT 1,
        "deleted_at" timestamp,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now()
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "teams_owner_id_idx" ON "teams" ("owner_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "teams_visibility_idx" ON "teams" ("visibility");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "teams_category_idx" ON "teams" ("category");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "teams_invite_code_idx" ON "teams" ("invite_code");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "team_members" (
        "id" serial PRIMARY KEY,
        "team_id" integer NOT NULL REFERENCES "teams"("id") ON DELETE CASCADE,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "role" varchar(20) NOT NULL DEFAULT 'MEMBER',
        "position" varchar(60),
        "joined_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "team_members_team_user_unique" UNIQUE ("team_id", "user_id")
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "team_members_team_id_idx" ON "team_members" ("team_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "team_members_user_id_idx" ON "team_members" ("user_id");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "team_join_requests" (
        "id" serial PRIMARY KEY,
        "team_id" integer NOT NULL REFERENCES "teams"("id") ON DELETE CASCADE,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "status" varchar(20) NOT NULL DEFAULT 'PENDING',
        "note" text,
        "reviewed_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "reviewed_at" timestamp,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "team_join_requests_team_user_unique" UNIQUE ("team_id", "user_id")
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "team_join_requests_team_id_idx" ON "team_join_requests" ("team_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "team_join_requests_user_id_idx" ON "team_join_requests" ("user_id");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "team_invitations" (
        "id" serial PRIMARY KEY,
        "team_id" integer NOT NULL REFERENCES "teams"("id") ON DELETE CASCADE,
        "inviter_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "invitee_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "status" varchar(20) NOT NULL DEFAULT 'PENDING',
        "message" text,
        "expires_at" timestamp NOT NULL,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now()
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "team_invitations_team_id_idx" ON "team_invitations" ("team_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "team_invitations_invitee_id_idx" ON "team_invitations" ("invitee_id");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "team_bans" (
        "id" serial PRIMARY KEY,
        "team_id" integer NOT NULL REFERENCES "teams"("id") ON DELETE CASCADE,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "banned_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "reason" text,
        "created_at" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "team_bans_team_user_unique" UNIQUE ("team_id", "user_id")
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "team_bans_team_id_idx" ON "team_bans" ("team_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "team_bans_user_id_idx" ON "team_bans" ("user_id");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "team_audit_logs" (
        "id" serial PRIMARY KEY,
        "team_id" integer NOT NULL REFERENCES "teams"("id") ON DELETE CASCADE,
        "actor_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "target_user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "action" varchar(50) NOT NULL,
        "details" text,
        "created_at" timestamp NOT NULL DEFAULT now()
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "team_audit_logs_team_id_idx" ON "team_audit_logs" ("team_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "team_audit_logs_created_at_idx" ON "team_audit_logs" ("created_at");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "emergency_alerts" (
        "id" serial PRIMARY KEY,
        "incident_code" varchar(32) NOT NULL UNIQUE,
        "title" varchar(160) NOT NULL,
        "message" text NOT NULL,
        "recommended_action" text,
        "severity" varchar(20) NOT NULL DEFAULT 'CRITICAL',
        "category" varchar(40) NOT NULL DEFAULT 'CYBER_ATTACK',
        "status" varchar(20) NOT NULL DEFAULT 'ACTIVE',
        "target_audience" varchar(20) NOT NULL DEFAULT 'ALL_ACTIVE',
        "action_label" varchar(80),
        "action_url" text,
        "send_notification" boolean NOT NULL DEFAULT true,
        "send_email" boolean NOT NULL DEFAULT true,
        "show_banner" boolean NOT NULL DEFAULT true,
        "recipient_count" integer NOT NULL DEFAULT 0,
        "notification_sent_count" integer NOT NULL DEFAULT 0,
        "email_status" varchar(20) NOT NULL DEFAULT 'SKIPPED',
        "email_attempted_count" integer NOT NULL DEFAULT 0,
        "email_sent_count" integer NOT NULL DEFAULT 0,
        "email_failed_count" integer NOT NULL DEFAULT 0,
        "created_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "resolved_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "resolution_note" text,
        "resolved_at" timestamp,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now()
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "emergency_alerts_status_idx" ON "emergency_alerts" ("status");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "emergency_alerts_created_at_idx" ON "emergency_alerts" ("created_at");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "emergency_alert_acknowledgments" (
        "alert_id" integer NOT NULL REFERENCES "emergency_alerts"("id") ON DELETE CASCADE,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "acknowledged_at" timestamp NOT NULL DEFAULT now(),
        PRIMARY KEY ("alert_id", "user_id")
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "emergency_alert_acks_user_id_idx" ON "emergency_alert_acknowledgments" ("user_id");`);

    await execSafe(`ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "emergency_alert_id" integer REFERENCES "emergency_alerts"("id") ON DELETE SET NULL;`);
    await execSafe(`ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "content" text;`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "notifications_emergency_alert_idx" ON "notifications" ("emergency_alert_id");`);

    // Group Chat & Modern Messaging Columns
    await execSafe(`ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "is_group" boolean NOT NULL DEFAULT false;`);
    await execSafe(`ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "name" varchar(100);`);
    await execSafe(`ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "description" text;`);
    await execSafe(`ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "avatar_url" text;`);
    await execSafe(`ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "created_by" integer REFERENCES "users"("id") ON DELETE SET NULL;`);
    await execSafe(`ALTER TABLE "conversation_members" ADD COLUMN IF NOT EXISTS "role" varchar(20) NOT NULL DEFAULT 'MEMBER';`);
    await execSafe(`ALTER TABLE "conversation_members" ADD COLUMN IF NOT EXISTS "last_read_at" timestamp;`);
    await execSafe(`ALTER TABLE "messages" ADD COLUMN IF NOT EXISTS "message_type" varchar(20) NOT NULL DEFAULT 'TEXT';`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "conversations_is_group_idx" ON "conversations" ("is_group");`);

    // Genç AI Tables
    await execSafe(`
      CREATE TABLE IF NOT EXISTS "genai_chats" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "title" varchar(160) DEFAULT 'Yeni Sohbet' NOT NULL,
        "profile" varchar(20) DEFAULT 'fast' NOT NULL,
        "is_pinned" boolean DEFAULT false NOT NULL,
        "is_archived" boolean DEFAULT false NOT NULL,
        "last_message_preview" varchar(240),
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL,
        "last_message_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`ALTER TABLE "genai_chats" ADD COLUMN IF NOT EXISTS "last_message_preview" varchar(240);`);
    await execSafe(`ALTER TABLE "genai_chats" ADD COLUMN IF NOT EXISTS "is_pinned" boolean DEFAULT false NOT NULL;`);
    await execSafe(`ALTER TABLE "genai_chats" ADD COLUMN IF NOT EXISTS "is_archived" boolean DEFAULT false NOT NULL;`);
    await execSafe(`ALTER TABLE "genai_chats" ADD COLUMN IF NOT EXISTS "last_message_at" timestamp DEFAULT now() NOT NULL;`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "genai_chats_user_id_idx" ON "genai_chats" ("user_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "genai_chats_user_archived_pinned_idx" ON "genai_chats" ("user_id", "is_archived", "is_pinned", "last_message_at");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "genai_messages" (
        "id" serial PRIMARY KEY NOT NULL,
        "chat_id" integer NOT NULL REFERENCES "genai_chats"("id") ON DELETE CASCADE,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "role" varchar(20) NOT NULL,
        "content" text NOT NULL,
        "status" varchar(20) DEFAULT 'completed' NOT NULL,
        "profile" varchar(20) DEFAULT 'fast' NOT NULL,
        "parent_message_id" integer,
        "version_group_id" varchar(64),
        "version_index" integer DEFAULT 1 NOT NULL,
        "is_active_version" boolean DEFAULT true NOT NULL,
        "provider_request_id" varchar(128),
        "error_code" varchar(64),
        "sources_json" text,
        "image_data_url" text,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`ALTER TABLE "genai_messages" ADD COLUMN IF NOT EXISTS "parent_message_id" integer;`);
    await execSafe(`ALTER TABLE "genai_messages" ADD COLUMN IF NOT EXISTS "version_group_id" varchar(64);`);
    await execSafe(`ALTER TABLE "genai_messages" ADD COLUMN IF NOT EXISTS "version_index" integer DEFAULT 1 NOT NULL;`);
    await execSafe(`ALTER TABLE "genai_messages" ADD COLUMN IF NOT EXISTS "is_active_version" boolean DEFAULT true NOT NULL;`);
    await execSafe(`ALTER TABLE "genai_messages" ADD COLUMN IF NOT EXISTS "provider_request_id" varchar(128);`);
    await execSafe(`ALTER TABLE "genai_messages" ADD COLUMN IF NOT EXISTS "error_code" varchar(64);`);
    await execSafe(`ALTER TABLE "genai_messages" ADD COLUMN IF NOT EXISTS "sources_json" text;`);
    await execSafe(`ALTER TABLE "genai_messages" ADD COLUMN IF NOT EXISTS "image_data_url" text;`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "genai_messages_chat_id_idx" ON "genai_messages" ("chat_id", "created_at");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "genai_messages_user_id_idx" ON "genai_messages" ("user_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "genai_messages_version_group_idx" ON "genai_messages" ("version_group_id");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "genai_feedback" (
        "id" serial PRIMARY KEY NOT NULL,
        "message_id" integer NOT NULL REFERENCES "genai_messages"("id") ON DELETE CASCADE,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "rating" varchar(16) NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`CREATE UNIQUE INDEX IF NOT EXISTS "genai_feedback_message_user_uidx" ON "genai_feedback" ("message_id", "user_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "genai_feedback_user_id_idx" ON "genai_feedback" ("user_id");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "genai_user_preferences" (
        "user_id" integer PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "onboarding_status" varchar(20) DEFAULT 'not_started' NOT NULL,
        "onboarding_tour_version" integer DEFAULT 0 NOT NULL,
        "hide_tour_forever" boolean DEFAULT false NOT NULL,
        "default_profile" varchar(20),
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`ALTER TABLE "genai_user_preferences" ADD COLUMN IF NOT EXISTS "onboarding_status" varchar(20) DEFAULT 'not_started' NOT NULL;`);
    await execSafe(`ALTER TABLE "genai_user_preferences" ADD COLUMN IF NOT EXISTS "onboarding_tour_version" integer DEFAULT 0 NOT NULL;`);
    await execSafe(`ALTER TABLE "genai_user_preferences" ADD COLUMN IF NOT EXISTS "hide_tour_forever" boolean DEFAULT false NOT NULL;`);
    await execSafe(`ALTER TABLE "genai_user_preferences" ADD COLUMN IF NOT EXISTS "default_profile" varchar(20);`);
    await execSafe(`ALTER TABLE "genai_user_preferences" ALTER COLUMN "default_profile" DROP NOT NULL;`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "genai_usage_events" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "chat_id" integer REFERENCES "genai_chats"("id") ON DELETE SET NULL,
        "profile" varchar(20) NOT NULL,
        "status" varchar(24) NOT NULL,
        "prompt_tokens" integer,
        "completion_tokens" integer,
        "total_tokens" integer,
        "latency_ms" integer,
        "error_class" varchar(64),
        "created_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "genai_usage_events_user_created_idx" ON "genai_usage_events" ("user_id", "created_at");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "genai_usage_events_created_idx" ON "genai_usage_events" ("created_at");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "feature_announcements" (
        "id" serial PRIMARY KEY NOT NULL,
        "title" text NOT NULL,
        "version_tag" text NOT NULL,
        "is_active" boolean DEFAULT false NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "feature_announcements_is_active_idx" ON "feature_announcements" ("is_active");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "feature_announcements_created_at_idx" ON "feature_announcements" ("created_at");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "feature_announcement_steps" (
        "id" serial PRIMARY KEY NOT NULL,
        "announcement_id" integer NOT NULL REFERENCES "feature_announcements"("id") ON DELETE CASCADE,
        "step_order" integer NOT NULL,
        "step_title" text NOT NULL,
        "description" text NOT NULL,
        "target_selector" text NOT NULL,
        "animation_type" text DEFAULT 'glow' NOT NULL,
        "media_url" text
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "feature_announcement_steps_ann_order_idx" ON "feature_announcement_steps" ("announcement_id", "step_order");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "user_seen_announcements" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "announcement_id" integer NOT NULL REFERENCES "feature_announcements"("id") ON DELETE CASCADE,
        "seen_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`CREATE UNIQUE INDEX IF NOT EXISTS "user_seen_announcements_user_announcement_uidx" ON "user_seen_announcements" ("user_id", "announcement_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "user_seen_announcements_user_id_idx" ON "user_seen_announcements" ("user_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "user_seen_announcements_announcement_id_idx" ON "user_seen_announcements" ("announcement_id");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "music_tracks" (
        "id" serial PRIMARY KEY NOT NULL,
        "provider" varchar(32) DEFAULT 'itunes' NOT NULL,
        "external_id" varchar(128) NOT NULL,
        "title" varchar(160) NOT NULL,
        "artist" varchar(160) NOT NULL,
        "album" varchar(180),
        "artwork_url" text,
        "preview_url" text NOT NULL,
        "duration_sec" integer DEFAULT 30 NOT NULL,
        "genre" varchar(80),
        "cover_color" varchar(16) DEFAULT '#38BDF8' NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`CREATE UNIQUE INDEX IF NOT EXISTS "music_tracks_provider_external_id_uidx" ON "music_tracks" ("provider", "external_id");`);
    await execSafe(`ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "music_track_id" integer REFERENCES "music_tracks"("id") ON DELETE SET NULL;`);
    await execSafe(`ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "music_start_sec" integer DEFAULT 0 NOT NULL;`);
    await execSafe(`ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "music_snippet_sec" integer DEFAULT 15 NOT NULL;`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "posts_music_track_id_idx" ON "posts" ("music_track_id");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "story_highlights" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "title" varchar(40) NOT NULL,
        "cover_url" text,
        "sort_order" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "story_highlights_user_id_idx" ON "story_highlights" ("user_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "story_highlights_user_sort_idx" ON "story_highlights" ("user_id", "sort_order");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "story_highlight_items" (
        "id" serial PRIMARY KEY NOT NULL,
        "highlight_id" integer NOT NULL REFERENCES "story_highlights"("id") ON DELETE CASCADE,
        "story_id" integer REFERENCES "stories"("id") ON DELETE SET NULL,
        "media_url" text NOT NULL,
        "media_type" varchar(20) NOT NULL,
        "caption" text,
        "music_title" varchar(120),
        "music_meta" jsonb,
        "shared_post" jsonb,
        "sort_order" integer DEFAULT 0 NOT NULL,
        "story_created_at" timestamp DEFAULT now() NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "story_highlight_items_highlight_id_idx" ON "story_highlight_items" ("highlight_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "story_highlight_items_sort_idx" ON "story_highlight_items" ("highlight_id", "sort_order");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "story_highlight_items_story_id_idx" ON "story_highlight_items" ("story_id");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "push_subscriptions" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "endpoint" text NOT NULL,
        "p256dh" varchar(256) NOT NULL,
        "auth" varchar(128) NOT NULL,
        "device_label" varchar(120),
        "user_agent" varchar(255),
        "last_used_at" timestamp DEFAULT now() NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`CREATE UNIQUE INDEX IF NOT EXISTS "push_subscriptions_endpoint_uidx" ON "push_subscriptions" ("endpoint");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "push_subscriptions_user_id_idx" ON "push_subscriptions" ("user_id");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "mobile_push_tokens" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "token" varchar(512) NOT NULL,
        "provider" varchar(20) DEFAULT 'fcm' NOT NULL,
        "platform" varchar(20) DEFAULT 'android' NOT NULL,
        "device_id" varchar(128),
        "device_label" varchar(120),
        "app_version" varchar(40),
        "is_active" boolean DEFAULT true NOT NULL,
        "last_used_at" timestamp DEFAULT now() NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`CREATE UNIQUE INDEX IF NOT EXISTS "mobile_push_tokens_token_uidx" ON "mobile_push_tokens" ("token");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "mobile_push_tokens_user_id_idx" ON "mobile_push_tokens" ("user_id");`);

    await execSafe(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "referral_code" varchar(24);`);
    await execSafe(`CREATE UNIQUE INDEX IF NOT EXISTS "users_referral_code_uidx" ON "users" ("referral_code") WHERE "referral_code" IS NOT NULL;`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "user_referrals" (
        "id" serial PRIMARY KEY NOT NULL,
        "inviter_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "invitee_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "referral_code" varchar(24) NOT NULL,
        "status" varchar(20) DEFAULT 'verified' NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`CREATE UNIQUE INDEX IF NOT EXISTS "user_referrals_invitee_uidx" ON "user_referrals" ("invitee_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "user_referrals_inviter_created_idx" ON "user_referrals" ("inviter_id", "created_at");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "message_notes" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "content" varchar(60) DEFAULT '' NOT NULL,
        "emoji" varchar(16),
        "music_meta" jsonb,
        "audience" varchar(20) DEFAULT 'followers' NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "expires_at" timestamp NOT NULL
      );
    `);
    await execSafe(`CREATE UNIQUE INDEX IF NOT EXISTS "message_notes_user_id_uidx" ON "message_notes" ("user_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "message_notes_expires_at_idx" ON "message_notes" ("expires_at");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "message_note_likes" (
        "note_id" integer NOT NULL REFERENCES "message_notes"("id") ON DELETE CASCADE,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "created_at" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "message_note_likes_pkey" PRIMARY KEY("note_id", "user_id")
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "message_note_likes_note_id_idx" ON "message_note_likes" ("note_id");`);

    // G-Shield AI Moderation, Graduated Strikes, Appeals & Live Config Tables
    await execSafe(`
      CREATE TABLE IF NOT EXISTS "g_shield_logs" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "target_type" varchar(30) NOT NULL,
        "target_id" varchar(64),
        "content_snapshot" text DEFAULT '' NOT NULL,
        "normalized_content" text DEFAULT '' NOT NULL,
        "risk_score" integer DEFAULT 0 NOT NULL,
        "confidence" real DEFAULT 0 NOT NULL,
        "primary_category" varchar(40) DEFAULT 'SAFE' NOT NULL,
        "matched_categories" jsonb DEFAULT '[]'::jsonb NOT NULL,
        "action" varchar(30) DEFAULT 'ALLOW' NOT NULL,
        "reason_tr" text DEFAULT '' NOT NULL,
        "ai_provider" varchar(40) DEFAULT 'local-fallback' NOT NULL,
        "fallback_used" boolean DEFAULT false NOT NULL,
        "latency_ms" integer DEFAULT 0 NOT NULL,
        "ip_address" varchar(64) DEFAULT 'unknown' NOT NULL,
        "review_status" varchar(30) DEFAULT 'NONE' NOT NULL,
        "reviewed_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "reviewed_at" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "g_shield_logs_user_id_idx" ON "g_shield_logs" ("user_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "g_shield_logs_target_idx" ON "g_shield_logs" ("target_type", "target_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "g_shield_logs_action_idx" ON "g_shield_logs" ("action");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "g_shield_logs_review_status_idx" ON "g_shield_logs" ("review_status");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "g_shield_logs_category_idx" ON "g_shield_logs" ("primary_category");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "g_shield_logs_created_at_idx" ON "g_shield_logs" ("created_at");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "g_shield_strikes" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "log_id" integer REFERENCES "g_shield_logs"("id") ON DELETE SET NULL,
        "severity" integer DEFAULT 1 NOT NULL,
        "strike_points" integer DEFAULT 1 NOT NULL,
        "warning_title" varchar(160) NOT NULL,
        "warning_message" text NOT NULL,
        "restriction_type" varchar(30) DEFAULT 'NONE' NOT NULL,
        "restriction_ends_at" timestamp,
        "acknowledged_at" timestamp,
        "expires_at" timestamp NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "g_shield_strikes_user_id_idx" ON "g_shield_strikes" ("user_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "g_shield_strikes_log_id_idx" ON "g_shield_strikes" ("log_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "g_shield_strikes_expires_at_idx" ON "g_shield_strikes" ("expires_at");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "g_shield_strikes_restriction_idx" ON "g_shield_strikes" ("user_id", "restriction_type", "restriction_ends_at");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "g_shield_appeals" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "log_id" integer NOT NULL REFERENCES "g_shield_logs"("id") ON DELETE CASCADE,
        "user_explanation" text NOT NULL,
        "status" varchar(20) DEFAULT 'PENDING' NOT NULL,
        "admin_note" text,
        "resolved_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "resolved_at" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "g_shield_appeals_user_id_idx" ON "g_shield_appeals" ("user_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "g_shield_appeals_log_id_idx" ON "g_shield_appeals" ("log_id");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "g_shield_appeals_status_idx" ON "g_shield_appeals" ("status");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "g_shield_appeals_created_at_idx" ON "g_shield_appeals" ("created_at");`);

    await execSafe(`
      CREATE TABLE IF NOT EXISTS "g_shield_config" (
        "id" serial PRIMARY KEY NOT NULL,
        "sensitivity_preset" varchar(20) DEFAULT 'BALANCED' NOT NULL,
        "warn_threshold" integer DEFAULT 35 NOT NULL,
        "review_threshold" integer DEFAULT 55 NOT NULL,
        "block_threshold" integer DEFAULT 80 NOT NULL,
        "ai_timeout_ms" integer DEFAULT 2800 NOT NULL,
        "fail_open_enabled" boolean DEFAULT true NOT NULL,
        "admin_bypass_enabled" boolean DEFAULT true NOT NULL,
        "duplicate_spam_window_sec" integer DEFAULT 90 NOT NULL,
        "duplicate_spam_max_repeat" integer DEFAULT 3 NOT NULL,
        "custom_banned_words" jsonb DEFAULT '[]'::jsonb NOT NULL,
        "custom_whitelist_words" jsonb DEFAULT '[]'::jsonb NOT NULL,
        "blocked_domains" jsonb DEFAULT '[]'::jsonb NOT NULL,
        "updated_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
    `);

    // G-Shield Mobile Login Approval (Evet / Hayır) & Profile Phone Number
    await execSafe(`ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "phone_number" varchar(30);`);
    await execSafe(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mobile_login_approval_enabled" boolean DEFAULT false NOT NULL;`);
    await execSafe(`
      CREATE TABLE IF NOT EXISTS "login_approval_requests" (
        "id" varchar(36) PRIMARY KEY NOT NULL,
        "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "approval_token_hash" text NOT NULL,
        "status" varchar(20) DEFAULT 'PENDING' NOT NULL,
        "device_info" text DEFAULT '' NOT NULL,
        "browser" varchar(80) DEFAULT 'Bilinmeyen Tarayıcı' NOT NULL,
        "ip_address" varchar(64) DEFAULT 'unknown' NOT NULL,
        "approx_location" varchar(120) DEFAULT 'Türkiye' NOT NULL,
        "match_code" varchar(4) NOT NULL,
        "consumed_at" timestamp,
        "expires_at" timestamp NOT NULL,
        "resolved_at" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
    `);
    await execSafe(`CREATE INDEX IF NOT EXISTS "login_approval_requests_user_status_idx" ON "login_approval_requests" ("user_id", "status", "expires_at");`);
    await execSafe(`CREATE INDEX IF NOT EXISTS "login_approval_requests_expires_at_idx" ON "login_approval_requests" ("expires_at");`);

    console.log("✅ Database migrations completed successfully.");
  } catch (error: any) {
    console.error("❌ Database migration failed:", error);
    exitCode = 1;
  } finally {
    if (isStandalone) {
      try {
        if (global._postgresPool) {
          await global._postgresPool.end();
        }
        if (global._pgliteClient) {
          await global._pgliteClient.close();
        }
      } catch (e) {}
      process.exit(exitCode);
    }
  }
}

if (process.argv[1] && process.argv[1].includes("migrate")) {
  runMigration(true);
}
