-- Genç AI (NVIDIA NIM Backend Assistant) Migration 0039
-- Idempotent tables for chats, messages, feedback, user preferences, usage events, and admin settings

CREATE TABLE IF NOT EXISTS "genai_chats" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "title" varchar(160) NOT NULL DEFAULT 'Yeni Sohbet',
  "profile" varchar(20) NOT NULL DEFAULT 'fast',
  "is_pinned" boolean NOT NULL DEFAULT false,
  "is_archived" boolean NOT NULL DEFAULT false,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now(),
  "last_message_at" timestamp NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_chats_user_last_msg_idx" ON "genai_chats" ("user_id", "last_message_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_chats_user_arch_pin_idx" ON "genai_chats" ("user_id", "is_archived", "is_pinned");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "genai_messages" (
  "id" serial PRIMARY KEY NOT NULL,
  "chat_id" integer NOT NULL REFERENCES "genai_chats"("id") ON DELETE CASCADE,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "role" varchar(20) NOT NULL,
  "content" text NOT NULL DEFAULT '',
  "status" varchar(20) NOT NULL DEFAULT 'completed',
  "profile" varchar(20) NOT NULL DEFAULT 'fast',
  "parent_message_id" integer,
  "version_index" integer NOT NULL DEFAULT 1,
  "is_active_version" boolean NOT NULL DEFAULT true,
  "provider_request_id" varchar(128),
  "error_code" varchar(50),
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_messages_chat_created_idx" ON "genai_messages" ("chat_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_messages_user_id_idx" ON "genai_messages" ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_messages_parent_idx" ON "genai_messages" ("parent_message_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "genai_feedback" (
  "id" serial PRIMARY KEY NOT NULL,
  "message_id" integer NOT NULL REFERENCES "genai_messages"("id") ON DELETE CASCADE,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "rating" varchar(16) NOT NULL,
  "created_at" timestamp NOT NULL DEFAULT now(),
  CONSTRAINT "genai_feedback_message_user_unq" UNIQUE("message_id", "user_id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_feedback_message_id_idx" ON "genai_feedback" ("message_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_feedback_user_id_idx" ON "genai_feedback" ("user_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "genai_user_preferences" (
  "user_id" integer PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "onboarding_status" varchar(20) NOT NULL DEFAULT 'not_started',
  "onboarding_tour_version" integer NOT NULL DEFAULT 1,
  "hide_tour_forever" boolean NOT NULL DEFAULT false,
  "default_profile" varchar(20) NOT NULL DEFAULT 'fast',
  "updated_at" timestamp NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "genai_usage_events" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "chat_id" integer REFERENCES "genai_chats"("id") ON DELETE SET NULL,
  "profile" varchar(20) NOT NULL,
  "status" varchar(24) NOT NULL,
  "prompt_tokens" integer,
  "completion_tokens" integer,
  "total_tokens" integer,
  "latency_ms" integer,
  "error_class" varchar(40),
  "created_at" timestamp NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_usage_events_user_created_idx" ON "genai_usage_events" ("user_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_usage_events_created_at_idx" ON "genai_usage_events" ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_usage_events_profile_status_idx" ON "genai_usage_events" ("profile", "status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "genai_settings" (
  "id" integer PRIMARY KEY NOT NULL DEFAULT 1,
  "service_status" varchar(20) NOT NULL DEFAULT 'active',
  "fast_enabled" boolean NOT NULL DEFAULT true,
  "advanced_enabled" boolean NOT NULL DEFAULT true,
  "default_profile" varchar(20) NOT NULL DEFAULT 'fast',
  "daily_limit_per_user" integer NOT NULL DEFAULT 60,
  "minute_limit_per_user" integer NOT NULL DEFAULT 8,
  "advanced_weight" integer NOT NULL DEFAULT 2,
  "max_message_chars" integer NOT NULL DEFAULT 4000,
  "max_output_tokens" integer NOT NULL DEFAULT 2048,
  "request_timeout_ms" integer NOT NULL DEFAULT 45000,
  "max_concurrent_requests" integer NOT NULL DEFAULT 15,
  "maintenance_message" text NOT NULL DEFAULT 'Genç AI şu anda kısa bir bakım çalışmasından geçiyor. Lütfen biraz sonra tekrar dene.',
  "custom_error_message" text NOT NULL DEFAULT 'Şu anda yanıt üretilirken bir sorun oluştu. Lütfen tekrar dene.',
  "updated_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "updated_at" timestamp NOT NULL DEFAULT now()
);
--> statement-breakpoint
INSERT INTO "genai_settings" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING;
