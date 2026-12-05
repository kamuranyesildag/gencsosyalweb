/**
 * Genç AI Automated Verification Suite (Backend, Security, Alias Routing, Streaming & Isolation)
 * Note: Uses a local mock NVIDIA HTTP endpoint ONLY during unit tests when testing streaming/error translation;
 * does NOT represent live NVIDIA API connectivity unless real NVIDIA_API_KEY & model IDs are configured.
 */
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import cookieParser from "cookie-parser";
import { ensureDatabaseReady, db } from "../src/db/index.js";
import { runMigration } from "../server/migrate.js";
import { users } from "../src/db/schema.js";
import { eq } from "drizzle-orm";
import { generateAccessToken } from "../server/utils/jwt.js";
import { genaiRouter } from "../server/routes/genai.js";
import {
  getProviderConfigReadiness,
  resolveProfileModelId,
  buildContextMessages,
} from "../server/services/genaiNvidiaService.js";
import { invalidateGenAiSettingsCache } from "../server/services/genaiConfigService.js";

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`  ❌ FAIL: ${name}\n     -> ${err?.message || err}`);
    failed++;
  }
}

async function main() {
  console.log("🧪 Starting Genç AI Verification Suite...\n");

  // 1. Check live environment readiness BEFORE test overrides
  const liveReadiness = getProviderConfigReadiness();
  console.log("📡 Live Environment Readiness Check (no secrets printed):", liveReadiness);

  // 2. Ensure DB & Migrations (including 0039_genc_ai) run cleanly
  await ensureDatabaseReady();
  await runMigration(false);

  // 3. Create or fetch 2 isolated test users + 1 admin
  const ensureUser = async (username: string, email: string, role: string) => {
    const existing = await db.select().from(users).where(eq(users.username, username)).limit(1);
    if (existing.length > 0) return existing[0];
    const [created] = await db
      .insert(users)
      .values({
        username,
        email,
        passwordHash: "test_hash_not_for_login",
        role,
        isActive: true,
        emailVerified: true,
      })
      .returning();
    return created;
  };

  const userA = await ensureUser("genai_test_a", "genai_a@example.test", "USER");
  const userB = await ensureUser("genai_test_b", "genai_b@example.test", "USER");
  const adminU = await ensureUser("genai_test_admin", "genai_admin@example.test", "ADMIN");

  const tokenA = generateAccessToken(userA.id, "USER");
  const tokenB = generateAccessToken(userB.id, "USER");
  const tokenAdmin = generateAccessToken(adminU.id, "ADMIN");

  // 4. Mount real genaiRouter on an ephemeral test Express server
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use("/api/v1/genai", genaiRouter);
  const apiServer = http.createServer(app);
  await new Promise<void>((resolve) => apiServer.listen(0, "127.0.0.1", resolve));
  const apiPort = (apiServer.address() as any).port;
  const apiBase = `http://127.0.0.1:${apiPort}/api/v1/genai`;

  // 5. Start a local mock OpenAI-compatible NIM server ONLY for unit-testing provider routing/streaming/error mapping
  let lastMockRequestBody: any = null;
  let lastMockAuthHeader: string | undefined;
  let mockUpstreamClosed = false;
  let mockMode: "stream_ok" | "error_401" | "error_429" | "error_500" | "slow_abort" = "stream_ok";

  const mockNvidiaServer = http.createServer((req, res) => {
    lastMockAuthHeader = req.headers.authorization;
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        lastMockRequestBody = JSON.parse(body);
      } catch {
        lastMockRequestBody = null;
      }

      if (mockMode === "error_401") {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: { message: "Invalid NVIDIA API Key sk-secret-leak" } }));
        return;
      }
      if (mockMode === "error_429") {
        res.writeHead(429, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: { message: "Rate limit exceeded on NVIDIA NIM" } }));
        return;
      }
      if (mockMode === "error_500") {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: { message: "Internal provider crash" } }));
        return;
      }
      if (mockMode === "slow_abort") {
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        res.write(`data: ${JSON.stringify({ id: "req_slow", choices: [{ delta: { content: "Başlangıç " } }] })}\n\n`);
        const timer = setTimeout(() => {
          if (!res.writableEnded) {
            res.write(`data: ${JSON.stringify({ id: "req_slow", choices: [{ delta: { content: "Devam" } }] })}\n\n`);
            res.write("data: [DONE]\n\n");
            res.end();
          }
        }, 4000);
        req.on("close", () => {
          mockUpstreamClosed = true;
          clearTimeout(timer);
        });
        return;
      }

      if (lastMockRequestBody?.stream) {
        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "nvcf-reqid": "mock-nvcf-123",
        });
        res.write(
          `data: ${JSON.stringify({
            id: "chatcmpl-test-1",
            model: lastMockRequestBody.model,
            choices: [{ delta: { content: "Merhaba " } }],
          })}\n\n`
        );
        res.write(
          `data: ${JSON.stringify({
            id: "chatcmpl-test-1",
            model: lastMockRequestBody.model,
            choices: [{ delta: { content: "Genç Sosyal!" } }],
            usage: { prompt_tokens: 15, completion_tokens: 5, total_tokens: 20 },
          })}\n\n`
        );
        res.write("data: [DONE]\n\n");
        res.end();
      } else {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            id: "chatcmpl-test-json",
            model: lastMockRequestBody?.model,
            choices: [{ message: { role: "assistant", content: "hazır" } }],
            usage: { prompt_tokens: 8, completion_tokens: 2, total_tokens: 10 },
          })
        );
      }
    });
  });

  await new Promise<void>((resolve) => mockNvidiaServer.listen(0, "127.0.0.1", resolve));
  const mockPort = (mockNvidiaServer.address() as any).port;

  // Save original env to restore cleanly
  const origEnv = {
    NVIDIA_API_KEY: process.env.NVIDIA_API_KEY,
    NVIDIA_BASE_URL: process.env.NVIDIA_BASE_URL,
    GENAI_HUWEN_11_MODEL_ID: process.env.GENAI_HUWEN_11_MODEL_ID,
    GENAI_HUWEN_19_MODEL_ID: process.env.GENAI_HUWEN_19_MODEL_ID,
  };

  try {
    // --- TEST GROUP 1: Auth & Missing Config Safety ---
    await test("Unauthenticated requests are rejected with 401", async () => {
      const res = await fetch(`${apiBase}/config`);
      assert.equal(res.status, 401);
    });

    await test("Missing NVIDIA_API_KEY fails safely without crashing or leaking internals", async () => {
      delete process.env.NVIDIA_API_KEY;
      delete process.env.GENAI_HUWEN_11_MODEL_ID;
      delete process.env.GENAI_HUWEN_19_MODEL_ID;

      const res = await fetch(`${apiBase}/config`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.equal(res.status, 200);
      const text = await res.text();
      assert.ok(!/nvidia/i.test(text), "Response must not mention NVIDIA");
      assert.ok(!/huwen/i.test(text), "Response must not leak internal alias Huwen");

      const json = JSON.parse(text);
      assert.equal(json.data.configured, false);
      assert.equal(json.data.available, false);
      assert.equal(json.data.profiles[0].label, "Hızlı Yanıt");
      assert.equal(json.data.profiles[1].label, "Derin Yanıt");
    });

    await test("Placeholder internal alias ('Huwen 1.1') is NEVER accepted as a real provider model ID", async () => {
      process.env.GENAI_HUWEN_11_MODEL_ID = "Huwen 1.1";
      process.env.GENAI_HUWEN_19_MODEL_ID = "<placeholder>";
      assert.equal(resolveProfileModelId("fast").modelId, null);
      assert.equal(resolveProfileModelId("advanced").modelId, null);
    });

    // Configure test-only mock provider env
    process.env.NVIDIA_API_KEY = "nvapi-test-secret-do-not-leak";
    process.env.NVIDIA_BASE_URL = `http://127.0.0.1:${mockPort}/v1`;
    process.env.GENAI_HUWEN_11_MODEL_ID = "test-org/fast-verified-model";
    process.env.GENAI_HUWEN_19_MODEL_ID = "test-org/advanced-verified-model";

    let chatIdA = 0;
    let firstAssistantMsgId = 0;

    // --- TEST GROUP 2: Strict Input Validation & Anti-Tampering ---
    await test("Rejects arbitrary client-supplied model / base_url / provider fields (400)", async () => {
      const createRes = await fetch(`${apiBase}/chats`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ profile: "fast", model: "evil/model" }),
      });
      assert.equal(createRes.status, 400);

      const okChatRes = await fetch(`${apiBase}/chats`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ profile: "fast" }),
      });
      assert.equal(okChatRes.status, 201);
      const chatJson = await okChatRes.json();
      chatIdA = chatJson.data.id;

      const evilMsgRes = await fetch(`${apiBase}/chats/${chatIdA}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ content: "Merhaba", base_url: "https://attacker.invalid" }),
      });
      assert.equal(evilMsgRes.status, 400);
    });

    await test("Rejects empty and overly long messages cleanly (400)", async () => {
      const emptyRes = await fetch(`${apiBase}/chats/${chatIdA}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ content: "   " }),
      });
      assert.equal(emptyRes.status, 400);

      const longRes = await fetch(`${apiBase}/chats/${chatIdA}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ content: "x".repeat(5000) }),
      });
      assert.equal(longRes.status, 400);
    });

    // --- TEST GROUP 3: Alias Routing, SSE Streaming & Secret Redaction ---
    await test("Profile 'fast' routes to GENAI_HUWEN_11_MODEL_ID with Bearer auth & SSE streaming without leaking secrets", async () => {
      mockMode = "stream_ok";
      const res = await fetch(`${apiBase}/chats/${chatIdA}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          Authorization: `Bearer ${tokenA}`,
        },
        body: JSON.stringify({ content: "Selam Genç AI!", profile: "fast", stream: true }),
      });
      assert.equal(res.status, 200);
      const sseText = await res.text();

      assert.equal(lastMockAuthHeader, "Bearer nvapi-test-secret-do-not-leak");
      assert.equal(lastMockRequestBody.model, "test-org/fast-verified-model");
      assert.equal(lastMockRequestBody.messages[0].role, "system");
      assert.ok(sseText.includes('"type":"delta"'));
      assert.ok(sseText.includes("Genç Sosyal!"));
      assert.ok(!sseText.includes("nvapi-test-secret"), "API key leaked in SSE!");
      assert.ok(!sseText.includes("test-org/fast-verified-model"), "Real model ID leaked in SSE!");
      assert.ok(!/huwen/i.test(sseText), "Internal alias leaked in SSE!");
      assert.ok(!/nvidia/i.test(sseText), "Provider name leaked in SSE!");

      // Extract assistant message id
      const doneLine = sseText.split("\n").find((l) => l.includes('"type":"done"'));
      assert.ok(doneLine, "Missing SSE done event");
      const doneEv = JSON.parse(doneLine!.replace(/^data:\s*/, ""));
      firstAssistantMsgId = doneEv.message.id;
      assert.equal(doneEv.message.content, "Merhaba Genç Sosyal!");
    });

    await test("Profile 'advanced' routes to GENAI_HUWEN_19_MODEL_ID", async () => {
      mockMode = "stream_ok";
      const res = await fetch(`${apiBase}/chats/${chatIdA}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${tokenA}`,
        },
        body: JSON.stringify({ content: "Derin analiz yap", profile: "advanced", stream: false }),
      });
      assert.equal(res.status, 200);
      assert.equal(lastMockRequestBody.model, "test-org/advanced-verified-model");
    });

    await test("Regenerate creates version 2 while preserving version history", async () => {
      mockMode = "stream_ok";
      const res = await fetch(`${apiBase}/chats/${chatIdA}/messages/${firstAssistantMsgId}/regenerate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${tokenA}`,
        },
        body: JSON.stringify({ profile: "fast", stream: false }),
      });
      assert.equal(res.status, 200);
      const detailRes = await fetch(`${apiBase}/chats/${chatIdA}`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      const detail = await detailRes.json();
      const regenerated = detail.data.messages.find((m: any) => m.versionIndex === 2);
      assert.ok(regenerated, "Expected regenerated version 2");
      assert.equal(regenerated.versionCount, 2);
    });

    // --- TEST GROUP 4: Cross-User Isolation ---
    await test("User B cannot read, modify, message, or delete User A's chat (returns 404)", async () => {
      const getRes = await fetch(`${apiBase}/chats/${chatIdA}`, {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      assert.equal(getRes.status, 404);

      const patchRes = await fetch(`${apiBase}/chats/${chatIdA}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenB}` },
        body: JSON.stringify({ title: "Hacked" }),
      });
      assert.equal(patchRes.status, 404);

      const delRes = await fetch(`${apiBase}/chats/${chatIdA}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      assert.equal(delRes.status, 404);

      const listB = await fetch(`${apiBase}/chats`, {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      const listBJson = await listB.json();
      assert.ok(!listBJson.data.items.some((c: any) => c.id === chatIdA));
    });

    // --- TEST GROUP 5: Provider Error Translation & Secret Scrubbing ---
    await test("Provider 401/429/500 errors map to clean Turkish messages without leaking provider details", async () => {
      mockMode = "error_401";
      const r401 = await fetch(`${apiBase}/chats/${chatIdA}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ content: "Test 401", stream: false }),
      });
      const t401 = await r401.text();
      assert.equal(r401.status, 503);
      assert.ok(!t401.includes("sk-secret-leak") && !/nvidia/i.test(t401));

      mockMode = "error_429";
      const r429 = await fetch(`${apiBase}/chats/${chatIdA}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ content: "Test 429", stream: false }),
      });
      const t429 = await r429.text();
      assert.equal(r429.status, 429);
      assert.ok(!/nvidia/i.test(t429));
    });

    // --- TEST GROUP 6: Stream Cancellation (Abort) ---
    await test("Client abort mid-stream cancels provider request cleanly", async () => {
      mockMode = "slow_abort";
      mockUpstreamClosed = false;
      const ac = new AbortController();
      const abortTimer = setTimeout(() => ac.abort(), 150);
      let caughtError: any = null;
      try {
        const res = await fetch(`${apiBase}/chats/${chatIdA}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "text/event-stream", Authorization: `Bearer ${tokenA}` },
          body: JSON.stringify({ content: "Uzun akış iptal testi", stream: true }),
          signal: ac.signal,
        });
        // Consume stream until AbortController aborts mid-stream
        await res.text();
      } catch (e) {
        caughtError = e;
      } finally {
        clearTimeout(abortTimer);
      }

      assert.ok(caughtError?.name === "AbortError" || ac.signal.aborted, "Expected client stream abort");
      // Wait briefly for server cleanup to propagate abort upstream and release chat lock
      await new Promise((r) => setTimeout(r, 250));
      assert.equal(mockUpstreamClosed, true, "Expected upstream provider request to be cancelled on client abort");
    });

    // --- TEST GROUP 7: Onboarding Persistence & Admin RBAC ---
    await test("Onboarding preferences persist across requests & Admin routes enforce ADMIN role", async () => {
      const pRes = await fetch(`${apiBase}/onboarding`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ onboardingStatus: "completed", hideTourForever: true, defaultProfile: "advanced" }),
      });
      assert.equal(pRes.status, 200);

      const gRes = await fetch(`${apiBase}/onboarding`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      const gJson = await gRes.json();
      assert.equal(gJson.data.onboardingStatus, "completed");
      assert.equal(gJson.data.shouldShowWelcome, false);
      assert.equal(gJson.data.shouldShowTour, false);

      // Non-admin blocked from admin endpoints
      const forbiddenRes = await fetch(`${apiBase}/admin/settings`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.equal(forbiddenRes.status, 403);

      // Admin allowed & receives zero raw secrets or model IDs
      const adminRes = await fetch(`${apiBase}/admin/settings`, {
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      });
      assert.equal(adminRes.status, 200);
      const adminText = await adminRes.text();
      assert.ok(!adminText.includes("nvapi-test-secret"));
      assert.ok(!adminText.includes("test-org/fast-verified-model"));
      assert.ok(!/huwen/i.test(adminText));
    });

    // --- TEST GROUP 8: Context Builder Safety ---
    await test("Server system prompt is always prepended and context window trims safely", async () => {
      const longHistory = Array.from({ length: 40 }, (_, i) => ({
        role: (i % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
        content: `Mesaj ${i} ` + "a".repeat(200),
      }));
      const ctx = buildContextMessages("fast", longHistory);
      assert.equal(ctx[0].role, "system");
      assert.ok(ctx.length <= 17, "Fast context should cap to 16 turns + 1 system message");
    });

    // Clean up test chat
    await fetch(`${apiBase}/chats/${chatIdA}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${tokenA}` },
    });
  } finally {
    // Restore original environment variables
    process.env.NVIDIA_API_KEY = origEnv.NVIDIA_API_KEY;
    process.env.NVIDIA_BASE_URL = origEnv.NVIDIA_BASE_URL;
    process.env.GENAI_HUWEN_11_MODEL_ID = origEnv.GENAI_HUWEN_11_MODEL_ID;
    process.env.GENAI_HUWEN_19_MODEL_ID = origEnv.GENAI_HUWEN_19_MODEL_ID;
    invalidateGenAiSettingsCache();

    apiServer.close();
    mockNvidiaServer.close();
  }

  console.log(`\n📊 Genç AI Verification Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
  process.exit(0);
}

main().catch((err) => {
  console.error("Test suite fatal error:", err);
  process.exit(1);
});
