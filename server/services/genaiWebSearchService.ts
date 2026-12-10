import { GoogleGenAI } from "@google/genai";
import type { ConversationTurn } from "./genaiNvidiaService.js";

export interface GenAiWebSource {
  title: string;
  url: string;
  domain: string;
  snippet?: string;
  publishedAt?: string;
}

export interface GenAiWebSearchResult {
  used: boolean;
  query: string;
  sources: GenAiWebSource[];
  contextPromptBlock: string;
}

const SEARCH_CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes cache for live web search
const searchCache = new Map<string, { expiresAt: number; result: GenAiWebSearchResult }>();

const HTML_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&#x27;": "'",
  "&#x2F;": "/",
  "&ndash;": "–",
  "&mdash;": "—",
  "&rsquo;": "’",
  "&lsquo;": "‘",
  "&rdquo;": "”",
  "&ldquo;": "“",
};

function decodeHtmlEntities(input: string): string {
  if (!input) return "";
  return input
    .replace(/&(amp|lt|gt|quot|apos|nbsp|ndash|mdash|rsquo|lsquo|rdquo|ldquo|#39|#x27|#x2F);/gi, (m) => {
      const lower = m.toLowerCase();
      return HTML_ENTITIES[lower] ?? m;
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : "";
    });
}

function stripHtmlTags(raw: string): string {
  if (!raw) return "";
  return decodeHtmlEntities(
    raw
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
  ).trim();
}

function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "web";
  }
}

/**
 * Strict SSRF guard: only allow public HTTP/HTTPS URLs; block localhost, loopback,
 * link-local, RFC1918 private networks, and internal hostnames.
 */
export function isSafePublicWebUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (!host || !host.includes(".")) return false;
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.endsWith(".localhost") ||
      host === "::1" ||
      host.startsWith("fe80:") ||
      host.startsWith("fc00:") ||
      host.startsWith("fd00:")
    ) {
      return false;
    }
    const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
      if (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 100 && b >= 64 && b <= 127)
      ) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Determines whether a user prompt requires live web search when in automatic mode
 * or when explicitly requested by the user.
 */
export function shouldTriggerWebSearch(
  userMessage: string,
  options?: { webSearch?: boolean; mode?: string }
): boolean {
  if (options?.webSearch === false) return false;
  if (options?.webSearch === true || options?.mode === "web") return true;

  const text = (userMessage || "").trim();
  if (text.length < 4) return false;

  // Check if message contains a public URL
  if (/https?:\/\/[^\s<>()]+/i.test(text)) {
    return true;
  }

  // Detect live / current-events / temporal / factual search intent in Turkish & English
  const liveIntentPattern =
    /\b(bugün|dün|yarın|bu hafta|bu ay|bu yıl|son dakika|güncel|şu an|şimdi|2024|2025|2026|2027|hava durumu|kaç tl|dolar|euro|altın|gram altın|bitcoin|kripto|borsa|bist|faiz|enflasyon|asgari ücret|fiyatı|fiyatları|ne kadar|ne zaman|tarihi|sonuçları|sonucu|kim kazandı|puan durumu|fikstür|maç sonucu|haber|haberler|haberleri|duyuru|başvuru tarih|teknofest|yks|ösym|kpss|lgs|tübitak|burs|araştır|webde ara|web'de ara|internette ara|internetten bak|kaynak bul|link ver|latest|news|today|current|weather|price of)\b/i;

  return liveIntentPattern.test(text);
}

/**
 * Builds a clean, focused search query from the user's message and recent conversation context.
 */
export function buildWebSearchQuery(
  userMessage: string,
  history: ConversationTurn[] = []
): string {
  let raw = (userMessage || "")
    .replace(/https?:\/\/[^\s<>()]+/gi, " ")
    .replace(/[#*_`>~]/g, " ")
    .replace(
      /\b(lütfen|bana|acaba|sence|biraz|hakkında|konusunda|internetten|internette|webde|web'de|webden|web'den|güncel olarak|araştırıp|araştırır mısın|araştır|bulur musun|söyler misin|anlatır mısın|nedir|nelerdir|var mı|bilgi verir misin)\b/gi,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();

  if (raw.length < 5 && history.length >= 2) {
    const prevUserTurns = history.filter((h) => h.role === "user" && h.content.trim().length > 3);
    const prev = prevUserTurns[prevUserTurns.length - 2]?.content || "";
    if (prev) {
      raw = `${prev.slice(0, 80)} ${raw}`.replace(/\s+/g, " ").trim();
    }
  }

  if (!raw) {
    raw = (userMessage || "").replace(/\s+/g, " ").trim();
  }

  return raw.slice(0, 140);
}

function extractUrlsFromText(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>()"']+/gi) || [];
  const valid: string[] = [];
  const seen = new Set<string>();
  for (const m of matches) {
    const cleaned = m.replace(/[.,;:!?)]+$/, "");
    if (isSafePublicWebUrl(cleaned) && !seen.has(cleaned)) {
      seen.add(cleaned);
      valid.push(cleaned);
      if (valid.length >= 2) break;
    }
  }
  return valid;
}

async function fetchDirectUrlContext(url: string, signal?: AbortSignal): Promise<GenAiWebSource | null> {
  if (!isSafePublicWebUrl(url)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; GencSosyalBot/1.0; +https://gencsosyal.com)",
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
        "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7",
      },
      signal: controller.signal,
    });

    if (!res.ok) return null;
    if (res.url && !isSafePublicWebUrl(res.url)) return null;

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      return null;
    }

    const html = (await res.text()).slice(0, 180_000);
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? stripHtmlTags(titleMatch[1]).slice(0, 140) : extractDomain(url);
    const bodyText = stripHtmlTags(html).slice(0, 1800);

    if (!bodyText) return null;
    return {
      title: title || extractDomain(url),
      url: res.url || url,
      domain: extractDomain(res.url || url),
      snippet: bodyText,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/**
 * Fetches live news and current-event results via Google News RSS (TR).
 */
async function searchGoogleNewsRss(query: string, signal?: AbortSignal): Promise<GenAiWebSource[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=tr&gl=TR&ceid=TR:tr`;
    const res = await fetch(rssUrl, {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GencSosyalSearch/1.0; +https://gencsosyal.com)",
        Accept: "application/rss+xml, application/xml, text/xml",
      },
      signal: controller.signal,
    });

    if (!res.ok) return [];
    const xml = await res.text();
    const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
    const results: GenAiWebSource[] = [];

    for (const itemXml of items.slice(0, 5)) {
      const titleMatch = itemXml.match(/<title>([\s\S]*?)<\/title>/i);
      const linkMatch = itemXml.match(/<link>([\s\S]*?)<\/link>/i);
      const pubDateMatch = itemXml.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
      const sourceMatch = itemXml.match(/<source[^>]*url=["']([^"']+)["'][^>]*>([\s\S]*?)<\/source>/i);
      const descMatch = itemXml.match(/<description>([\s\S]*?)<\/description>/i);

      const rawTitle = titleMatch ? stripHtmlTags(titleMatch[1].replace(/<!\[CDATA\[|\]\]>/g, "")) : "";
      const rawLink = linkMatch ? linkMatch[1].trim() : "";
      const sourceUrl = sourceMatch?.[1]?.trim() || "";
      const sourceName = sourceMatch?.[2] ? stripHtmlTags(sourceMatch[2]) : "";
      const pubDateRaw = pubDateMatch ? pubDateMatch[1].trim() : "";
      const descText = descMatch ? stripHtmlTags(descMatch[1].replace(/<!\[CDATA\[|\]\]>/g, "")) : "";

      const finalUrl = isSafePublicWebUrl(rawLink)
        ? rawLink
        : isSafePublicWebUrl(sourceUrl)
        ? sourceUrl
        : "";
      if (!rawTitle || !finalUrl) continue;

      const domain = sourceUrl ? extractDomain(sourceUrl) : extractDomain(finalUrl);
      let formattedDate = "";
      if (pubDateRaw) {
        const d = new Date(pubDateRaw);
        if (!Number.isNaN(d.getTime())) {
          formattedDate = d.toLocaleDateString("tr-TR", {
            day: "numeric",
            month: "short",
            year: "numeric",
          });
        }
      }

      results.push({
        title: rawTitle.slice(0, 160),
        url: finalUrl,
        domain: sourceName ? `${sourceName} (${domain})` : domain,
        snippet: (descText && descText !== rawTitle ? descText : `${rawTitle}${sourceName ? ` — Kaynak: ${sourceName}` : ""}`).slice(0, 380),
        publishedAt: formattedDate || undefined,
      });
    }

    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/**
 * Fetches live organic web search results from DuckDuckGo HTML Lite + Instant Answer API.
 */
async function searchDuckDuckGo(query: string, signal?: AbortSignal): Promise<GenAiWebSource[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });

  const results: GenAiWebSource[] = [];

  try {
    const htmlUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}&kl=tr-tr`;
    const res = await fetch(htmlUrl, {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7",
      },
      signal: controller.signal,
    });

    if (res.ok) {
      const html = await res.text();
      const blockRegex =
        /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>|<div[^>]*class="[^"]*result__snippet[^"]*"[^>]*>)([\s\S]*?)(?:<\/a>|<\/div>)/gi;

      let match: RegExpExecArray | null;
      while ((match = blockRegex.exec(html)) !== null && results.length < 6) {
        let rawHref = decodeHtmlEntities(match[1].trim());
        if (rawHref.startsWith("//")) rawHref = `https:${rawHref}`;
        if (rawHref.includes("uddg=")) {
          try {
            const u = new URL(rawHref, "https://duckduckgo.com");
            const uddg = u.searchParams.get("uddg");
            if (uddg) rawHref = decodeURIComponent(uddg);
          } catch {
            // Keep rawHref
          }
        }

        if (!isSafePublicWebUrl(rawHref) || rawHref.includes("duckduckgo.com/y.js")) {
          continue;
        }

        const title = stripHtmlTags(match[2]).slice(0, 160);
        const snippet = stripHtmlTags(match[3]).slice(0, 420);
        if (!title) continue;

        results.push({
          title,
          url: rawHref,
          domain: extractDomain(rawHref),
          snippet: snippet || undefined,
        });
      }
    }
  } catch {
    // Fallback to instant answer API below
  }

  // Also check DuckDuckGo Instant Answer JSON API if HTML returned few results
  if (results.length < 3) {
    try {
      const iaUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
      const iaRes = await fetch(iaUrl, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (iaRes.ok) {
        const data = (await iaRes.json()) as Record<string, any>;
        if (data?.AbstractText && data?.AbstractURL && isSafePublicWebUrl(String(data.AbstractURL))) {
          results.push({
            title: String(data.Heading || query).slice(0, 140),
            url: String(data.AbstractURL),
            domain: extractDomain(String(data.AbstractURL)),
            snippet: String(data.AbstractText).slice(0, 450),
          });
        }
        const related = Array.isArray(data?.RelatedTopics) ? data.RelatedTopics : [];
        for (const item of related.slice(0, 3)) {
          if (item?.Text && item?.FirstURL && isSafePublicWebUrl(String(item.FirstURL))) {
            results.push({
              title: String(item.Text).slice(0, 110),
              url: String(item.FirstURL),
              domain: extractDomain(String(item.FirstURL)),
              snippet: String(item.Text).slice(0, 360),
            });
          }
        }
      }
    } catch {
      // Ignore instant answer error
    }
  }

  clearTimeout(timer);
  signal?.removeEventListener("abort", onAbort);
  return results;
}

/**
 * Fetches authoritative Turkish & English Wikipedia articles for factual grounding.
 */
async function searchWikipedia(query: string, signal?: AbortSignal): Promise<GenAiWebSource[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const apiUrl = `https://tr.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      query
    )}&utf8=1&format=json&srlimit=2`;
    const res = await fetch(apiUrl, {
      headers: {
        "User-Agent": "GencSosyalAI/1.0 (https://gencsosyal.com)",
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as any;
    const searchItems = Array.isArray(data?.query?.search) ? data.query.search : [];
    const sources: GenAiWebSource[] = [];

    for (const item of searchItems) {
      const title = typeof item?.title === "string" ? item.title.trim() : "";
      const snippet = typeof item?.snippet === "string" ? stripHtmlTags(item.snippet) : "";
      if (!title) continue;
      const articleUrl = `https://tr.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, "_"))}`;
      sources.push({
        title: `${title} — Vikipedi`,
        url: articleUrl,
        domain: "tr.wikipedia.org",
        snippet: snippet.slice(0, 380),
      });
    }

    return sources;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/**
 * Optional Google Gemini Search Grounding enrichment when GEMINI_API_KEY is available.
 */
async function searchWithGeminiGrounding(
  query: string,
  signal?: AbortSignal
): Promise<GenAiWebSource[]> {
  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!geminiKey || /^change_me|^placeholder|^<.*>$/i.test(geminiKey)) {
    return [];
  }

  try {
    const ai = new GoogleGenAI({
      apiKey: geminiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 6500));
    const genPromise = ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Kullanıcı sorusu: "${query}". Bu konuyla ilgili en güncel doğrulanmış web bilgilerini kısa maddeler halinde özetle.`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const response = await Promise.race([genPromise, timeoutPromise]);
    if (!response || signal?.aborted) return [];

    const sources: GenAiWebSource[] = [];
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const summaryText = (response.text || "").trim().slice(0, 600);

    for (const chunk of chunks) {
      const uri = chunk?.web?.uri;
      const title = chunk?.web?.title;
      if (uri && isSafePublicWebUrl(uri)) {
        sources.push({
          title: (title || extractDomain(uri)).slice(0, 150),
          url: uri,
          domain: extractDomain(uri),
          snippet: summaryText || undefined,
        });
      }
    }

    return sources;
  } catch {
    return [];
  }
}

function deduplicateSources(items: GenAiWebSource[], maxCount = 6): GenAiWebSource[] {
  const seenUrls = new Set<string>();
  const unique: GenAiWebSource[] = [];

  for (const item of items) {
    if (!item.url || !isSafePublicWebUrl(item.url)) continue;
    const normUrl = item.url.replace(/\/+$/, "").toLowerCase();
    if (seenUrls.has(normUrl)) continue;
    seenUrls.add(normUrl);
    unique.push(item);
    if (unique.length >= maxCount) break;
  }

  return unique;
}

export function getCurrentTurkeyDateTimeString(): string {
  try {
    return new Date().toLocaleString("tr-TR", {
      timeZone: "Europe/Istanbul",
      dateStyle: "full",
      timeStyle: "short",
    });
  } catch {
    return new Date().toISOString();
  }
}

/**
 * Performs live multi-source web search and formats grounded context + citations for Genç AI.
 */
export async function performGenAiWebSearch(params: {
  userMessage: string;
  history?: ConversationTurn[];
  webSearch?: boolean;
  mode?: string;
  signal?: AbortSignal;
}): Promise<GenAiWebSearchResult> {
  const nowStr = getCurrentTurkeyDateTimeString();

  // Do not hit external internet during local 127.0.0.1 unit tests unless explicitly forced
  const baseUrl = (process.env.NVIDIA_BASE_URL || "").trim();
  if (
    (baseUrl.includes("127.0.0.1") || baseUrl.includes("localhost")) &&
    params.webSearch !== true
  ) {
    return {
      used: false,
      query: "",
      sources: [],
      contextPromptBlock: `Güncel Türkiye Tarihi ve Saati: ${nowStr} (Europe/Istanbul).`,
    };
  }

  const shouldSearch = shouldTriggerWebSearch(params.userMessage, {
    webSearch: params.webSearch,
    mode: params.mode,
  });

  if (!shouldSearch) {
    return {
      used: false,
      query: "",
      sources: [],
      contextPromptBlock: `Güncel Türkiye Tarihi ve Saati: ${nowStr} (Europe/Istanbul).`,
    };
  }

  const query = buildWebSearchQuery(params.userMessage, params.history || []);
  const directUrls = extractUrlsFromText(params.userMessage);
  const cacheKey = `${query.toLowerCase()}|${directUrls.join(",")}`;

  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  const [directResults, ddgResults, newsResults, wikiResults, geminiResults] = await Promise.all([
    Promise.all(directUrls.map((u) => fetchDirectUrlContext(u, params.signal))),
    query ? searchDuckDuckGo(query, params.signal) : Promise.resolve([]),
    query ? searchGoogleNewsRss(query, params.signal) : Promise.resolve([]),
    query ? searchWikipedia(query, params.signal) : Promise.resolve([]),
    query ? searchWithGeminiGrounding(query, params.signal) : Promise.resolve([]),
  ]);

  const validDirect = directResults.filter((r): r is GenAiWebSource => Boolean(r));

  // Interleave organic web, live news, direct URLs, Gemini grounding, and Wikipedia for balanced coverage
  const merged = deduplicateSources(
    [
      ...validDirect,
      ...geminiResults,
      ...ddgResults.slice(0, 3),
      ...newsResults.slice(0, 3),
      ...wikiResults.slice(0, 2),
      ...ddgResults.slice(3),
      ...newsResults.slice(3),
    ],
    6
  );

  if (merged.length === 0) {
    return {
      used: false,
      query,
      sources: [],
      contextPromptBlock: [
        `Güncel Türkiye Tarihi ve Saati: ${nowStr} (Europe/Istanbul).`,
        "Not: Bu soru için canlı web araması denendi ancak doğrudan eşleşen bir harici sayfa bulunamadı; doğrulanmamış güncel sayı veya haber uydurma.",
      ].join("\n"),
    };
  }

  const formattedSources = merged
    .map((s, idx) => {
      const dateTag = s.publishedAt ? ` (${s.publishedAt})` : "";
      const snippetTag = s.snippet ? `\n   Özet: ${s.snippet}` : "";
      return `[${idx + 1}] ${s.title}${dateTag}\n   Kaynak: ${s.domain} — URL: ${s.url}${snippetTag}`;
    })
    .join("\n\n");

  const contextPromptBlock = [
    `Güncel Türkiye Tarihi ve Saati: ${nowStr} (Europe/Istanbul).`,
    `[CANLI WEB ARAMASI SONUÇLARI — Sorgu: "${query}"]`,
    "Aşağıdaki bilgiler kullanıcı sorusu için az önce canlı web ve haber kaynaklarından çekilmiştir:",
    formattedSources,
    "",
    "WEB ARAMASI YANIT KURALLARI:",
    "1. Yanıtını yukarıdaki güncel web arama bulgularına dayandır; eski eğitim kesim tarihini bahane ederek 'güncel bilgilere erişimim yok' DEME.",
    "2. Kullandığın gerçek bilgileri yanıtta doğal biçimde aktar ve ilgili cümlenin sonunda veya yanıt sonunda kaynakları `[Kaynak Adı](URL)` biçiminde markdown bağlantısı olarak göster.",
    "3. Arama sonuçlarında yer almayan kesin rakam veya tarihleri tahmin edip uydurma.",
  ].join("\n");

  const result: GenAiWebSearchResult = {
    used: true,
    query,
    sources: merged,
    contextPromptBlock,
  };

  searchCache.set(cacheKey, {
    expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
    result,
  });

  return result;
}
