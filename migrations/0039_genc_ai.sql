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
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_chats_user_id_idx" ON "genai_chats" ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_chats_user_archived_pinned_idx" ON "genai_chats" ("user_id", "is_archived", "is_pinned", "last_message_at");
--> statement-breakpoint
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
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_messages_chat_id_idx" ON "genai_messages" ("chat_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_messages_user_id_idx" ON "genai_messages" ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_messages_version_group_idx" ON "genai_messages" ("version_group_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "genai_feedback" (
  "id" serial PRIMARY KEY NOT NULL,
  "message_id" integer NOT NULL REFERENCES "genai_messages"("id") ON DELETE CASCADE,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "rating" varchar(16) NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "genai_feedback_message_user_uidx" ON "genai_feedback" ("message_id", "user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_feedback_user_id_idx" ON "genai_feedback" ("user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "genai_user_preferences" (
  "user_id" integer PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "onboarding_status" varchar(20) DEFAULT 'not_started' NOT NULL,
  "onboarding_tour_version" integer DEFAULT 0 NOT NULL,
  "hide_tour_forever" boolean DEFAULT false NOT NULL,
  "default_profile" varchar(20),
  "updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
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
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_usage_events_user_created_idx" ON "genai_usage_events" ("user_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "genai_usage_events_created_idx" ON "genai_usage_events" ("created_at");
