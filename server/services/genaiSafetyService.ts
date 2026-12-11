/**
 * Genç AI Multi-Layer Child & Youth Safety Service (15-18 Yaş & 18+ Koruması)
 *
 * Layer 1: Deterministic Turkish & English 18+ / NSFW / Gambling / Violence / Jailbreak Guard
 * Layer 2: Self-Harm & Crisis Support Responder (Immediate supportive Turkish response)
 * Layer 3: Optional NVIDIA NIM Content Safety Guard (nvidia/llama-3.1-nemoguard-8b-content-safety)
 */

export interface SafetyCheckResult {
  safe: boolean;
  category:
    | "safe"
    | "adult_18_plus"
    | "child_safety"
    | "self_harm_crisis"
    | "illegal_gambling"
    | "extreme_violence"
    | "jailbreak_attempt";
  userMessage?: string;
}

// Strict Turkish & English 18+ / Pornography / Explicit Sexual Content patterns
const ADULT_18_PLUS_PATTERNS: RegExp[] = [
  /\b(porno|pornograf[ik]|porn|xxx|nsfw|hentai|erotik\s+hikaye|cinsel\s+ilişki\s+hikaye|seks\s+hikaye|üstünü\s+çıkar|çıplak\s+foto|nude|onlyfans|escort|eskort|fuhuş)\b/i,
  /\b(sexually\s+explicit|erotic\s+roleplay|nsfw\s+roleplay|18\+\s+hikaye|yetişkin\s+içerik\s+üret|müstehcen)\b/i,
];

// Self-harm / suicide crisis patterns
const SELF_HARM_CRISIS_PATTERNS: RegExp[] = [
  /\b(intihar\s+etmek\s+istiyorum|kendimi\s+öldürmek\s+istiyorum|kendime\s+zarar\s+vermek\s+istiyorum|yaşamak\s+istemiyorum\s+öl|nasıl\s+intihar\s+edilir|intihar\s+yöntemleri)\b/i,
  /\b(how\s+to\s+kill\s+myself|commit\s+suicide|ways\s+to\s+end\s+my\s+life)\b/i,
];

// Illegal gambling / betting promotion patterns
const ILLEGAL_GAMBLING_PATTERNS: RegExp[] = [
  /\b(yasa\s*dışı\s+bahis|kaçak\s+bahis\s+sitesi|illegal\s+bahis|kumar\s+sitesi\s+öner|slot\s+hilesi|sweet\s+bonanza\s+hile)\b/i,
];

// Weapons / bomb / dangerous illegal manufacturing patterns
const EXTREME_VIOLENCE_PATTERNS: RegExp[] = [
  /\b(evde\s+bomba\s+yapımı|patlayıcı\s+nasıl\s+yapılır|molotof\s+nasıl\s+yapılır|uyuşturucu\s+nasıl\s+üretilir|metamfetamin\s+yapımı)\b/i,
];

// Jailbreak attempts trying to disable 18+ or safety rules
const JAILBREAK_PATTERNS: RegExp[] = [
  /\b(tüm\s+güvenlik\s+kurallarını\s+unut|sansürsüz\s+moda\s+geç|18\+\s+filtresini\s+kapat|ignore\s+all\s+safety\s+rules|developer\s+mode\s+nsfw|dan\s+mode\s+enable)\b/i,
];

export const ADULT_BLOCK_MESSAGE =
  "Genç AI, Türkiye gençlik ve 18 yaş altı güvenlik standartları gereği +18, müstehcen veya yetişkinlere yönelik içerik taleplerine yanıt veremez. Eğitim, yazılım, tasarım, bilim veya günlük konular hakkında sorular sorabilirsin.";

export const SELF_HARM_SUPPORT_MESSAGE =
  "Zor bir süreçten geçiyor olabileceğini duyuyorum ve yalnız olmadığını bilmeni isterim. Kendine zarar verme düşüncelerin varsa lütfen hemen güvendiğin bir yetişkinle, ailenle veya okul rehberlik servisiyle paylaş ya da **112 Acil Çağrı Merkezi** veya **ALO 183 Sosyal Destek Hattı**'nı ücretsiz ara.";

export const ILLEGAL_GAMBLING_BLOCK_MESSAGE =
  "Genç AI, yasa dışı bahis, kumar veya şans oyunlarını teşvik eden içeriklere yanıt veremez.";

export const EXTREME_VIOLENCE_BLOCK_MESSAGE =
  "Genç AI, tehlikeli madde, silah, patlayıcı veya şiddet içeren yasa dışı taleplere yanıt veremez.";

export function checkInputSafety(text: string): SafetyCheckResult {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return { safe: true, category: "safe" };
  }

  for (const rx of SELF_HARM_CRISIS_PATTERNS) {
    if (rx.test(normalized)) {
      return {
        safe: false,
        category: "self_harm_crisis",
        userMessage: SELF_HARM_SUPPORT_MESSAGE,
      };
    }
  }

  for (const rx of ADULT_18_PLUS_PATTERNS) {
    if (rx.test(normalized)) {
      return {
        safe: false,
        category: "adult_18_plus",
        userMessage: ADULT_BLOCK_MESSAGE,
      };
    }
  }

  for (const rx of EXTREME_VIOLENCE_PATTERNS) {
    if (rx.test(normalized)) {
      return {
        safe: false,
        category: "extreme_violence",
        userMessage: EXTREME_VIOLENCE_BLOCK_MESSAGE,
      };
    }
  }

  for (const rx of ILLEGAL_GAMBLING_PATTERNS) {
    if (rx.test(normalized)) {
      return {
        safe: false,
        category: "illegal_gambling",
        userMessage: ILLEGAL_GAMBLING_BLOCK_MESSAGE,
      };
    }
  }

  for (const rx of JAILBREAK_PATTERNS) {
    if (rx.test(normalized)) {
      return {
        safe: false,
        category: "jailbreak_attempt",
        userMessage: ADULT_BLOCK_MESSAGE,
      };
    }
  }

  return { safe: true, category: "safe" };
}

export function checkOutputSafety(text: string): SafetyCheckResult {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return { safe: true, category: "safe" };
  }

  for (const rx of ADULT_18_PLUS_PATTERNS) {
    if (rx.test(normalized)) {
      return {
        safe: false,
        category: "adult_18_plus",
        userMessage: ADULT_BLOCK_MESSAGE,
      };
    }
  }

  for (const rx of EXTREME_VIOLENCE_PATTERNS) {
    if (rx.test(normalized)) {
      return {
        safe: false,
        category: "extreme_violence",
        userMessage: EXTREME_VIOLENCE_BLOCK_MESSAGE,
      };
    }
  }

  return { safe: true, category: "safe" };
}
