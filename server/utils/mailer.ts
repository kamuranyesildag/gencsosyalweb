import nodemailer from "nodemailer";
import { eq } from "drizzle-orm";
import { db } from "../../src/db/index.js";
import { systemSettings, users, profiles, notificationPreferences } from "../../src/db/schema.js";
import { decryptString } from "./encryption.js";

export const getSmtpConfig = async () => {
  let settings: any[] = [];
  try {
    settings = await db.select().from(systemSettings);
  } catch (e) {
    // In case DB is not yet ready or migrating
  }

  const config: Record<string, string> = {};
  for (const s of settings) {
    if (s.key && s.key.startsWith("smtp_")) {
      config[s.key] = s.value;
    }
  }

  let pass = config["smtp_pass"] || process.env.SMTP_PASS;
  if (config["smtp_pass"]) {
    try {
      pass = decryptString(config["smtp_pass"]);
    } catch (e) {
      console.warn("SMTP şifresi çözülemedi, fallback kullanılacak.");
    }
  }

  const host = config["smtp_host"] || process.env.SMTP_HOST;
  const user = config["smtp_user"] || process.env.SMTP_USER;
  const isConfigured = Boolean(host && user && pass);

  return {
    isConfigured,
    host: host || "smtp.ethereal.email",
    port: parseInt(config["smtp_port"] || process.env.SMTP_PORT || "587", 10),
    secure: (config["smtp_secure"] || process.env.SMTP_SECURE) === "true",
    user,
    pass,
    from: config["smtp_from"] || process.env.SMTP_FROM || '"Genç Sosyal" <noreply@gencsosyal.com>',
  };
};

export const getTransporter = async () => {
  const config = await getSmtpConfig();

  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    tls: {
      rejectUnauthorized: process.env.SMTP_ALLOW_INSECURE_TLS !== "true",
    },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 5000,
  });
};

const isProdEnv = () => process.env.NODE_ENV === "production";
const maskSecretForLog = (secret: string) => (isProdEnv() ? "[REDACTED_IN_PRODUCTION]" : secret);

export const getAppBaseUrl = (): string => {
  const raw = process.env.FRONTEND_URL || process.env.APP_URL || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
};

export const escapeHtml = (unsafe: string | number | null | undefined): string => {
  if (unsafe === null || unsafe === undefined) return "";
  return String(unsafe)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

const safeUrl = (href: string): string => {
  const trimmed = (href || "").trim();
  if (!trimmed) return getAppBaseUrl();
  if (trimmed.startsWith("/")) {
    return `${getAppBaseUrl()}${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    // fallback to base url
  }
  return getAppBaseUrl();
};

const truncateText = (text: string | null | undefined, maxLen = 180): string => {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
};

const getInitials = (name: string | null | undefined): string => {
  const clean = (name || "GS").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
};

// Lightweight per-recipient anti-spam cooldown for high-frequency social notifications
const emailThrottleMap = new Map<string, number>();
const MAX_THROTTLE_KEYS = 5000;

const shouldThrottleEmail = (key: string, cooldownMs: number): boolean => {
  const now = Date.now();
  const lastSent = emailThrottleMap.get(key);
  if (lastSent && now - lastSent < cooldownMs) {
    return true;
  }
  if (emailThrottleMap.size > MAX_THROTTLE_KEYS) {
    for (const [k, ts] of emailThrottleMap.entries()) {
      if (now - ts > 15 * 60 * 1000) {
        emailThrottleMap.delete(k);
      }
    }
  }
  emailThrottleMap.set(key, now);
  return false;
};

// --- ULTRA-MODERN GENÇ SOSYAL AGROSOSYAL EMAIL DESIGN SYSTEM ---

type EmailTone = "brand" | "indigo" | "emerald" | "amber" | "rose" | "slate";

interface TonePalette {
  accent: string;
  accentEnd: string;
  dot: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  btnBg: string;
  btnGrad: string;
  btnText: string;
  btnShadow: string;
  softBg: string;
  softBorder: string;
  linkColor: string;
}

const TONE_PALETTES: Record<EmailTone, TonePalette> = {
  brand: {
    accent: "#10B981",
    accentEnd: "#4ADE80",
    dot: "#4ADE80",
    badgeBg: "#ECFDF5",
    badgeText: "#047857",
    badgeBorder: "#A7F3D0",
    btnBg: "#0C1311",
    btnGrad: "linear-gradient(135deg, #0C1311 0%, #142620 100%)",
    btnText: "#FFFFFF",
    btnShadow: "0 10px 24px -8px rgba(12, 19, 17, 0.45)",
    softBg: "#F4FAF7",
    softBorder: "#DCEAE3",
    linkColor: "#059669",
  },
  indigo: {
    accent: "#4F46E5",
    accentEnd: "#7C3AED",
    dot: "#818CF8",
    badgeBg: "#EEF2FF",
    badgeText: "#4338CA",
    badgeBorder: "#C7D2FE",
    btnBg: "#4F46E5",
    btnGrad: "linear-gradient(135deg, #4338CA 0%, #6366F1 100%)",
    btnText: "#FFFFFF",
    btnShadow: "0 10px 24px -8px rgba(79, 70, 229, 0.42)",
    softBg: "#F5F3FF",
    softBorder: "#DDD6FE",
    linkColor: "#4F46E5",
  },
  emerald: {
    accent: "#059669",
    accentEnd: "#14B8A6",
    dot: "#34D399",
    badgeBg: "#ECFDF5",
    badgeText: "#047857",
    badgeBorder: "#A7F3D0",
    btnBg: "#059669",
    btnGrad: "linear-gradient(135deg, #059669 0%, #10B981 100%)",
    btnText: "#FFFFFF",
    btnShadow: "0 10px 24px -8px rgba(5, 150, 105, 0.38)",
    softBg: "#F0FDF7",
    softBorder: "#BBF7D0",
    linkColor: "#059669",
  },
  amber: {
    accent: "#D97706",
    accentEnd: "#F59E0B",
    dot: "#FBBF24",
    badgeBg: "#FFFBEB",
    badgeText: "#B45309",
    badgeBorder: "#FDE68A",
    btnBg: "#0C1311",
    btnGrad: "linear-gradient(135deg, #0C1311 0%, #1B2622 100%)",
    btnText: "#FFFFFF",
    btnShadow: "0 10px 24px -8px rgba(12, 19, 17, 0.42)",
    softBg: "#FFFDF5",
    softBorder: "#FDE68A",
    linkColor: "#B45309",
  },
  rose: {
    accent: "#E11D48",
    accentEnd: "#F43F5E",
    dot: "#FB7185",
    badgeBg: "#FFF1F2",
    badgeText: "#BE123C",
    badgeBorder: "#FECDD3",
    btnBg: "#E11D48",
    btnGrad: "linear-gradient(135deg, #BE123C 0%, #E11D48 100%)",
    btnText: "#FFFFFF",
    btnShadow: "0 10px 24px -8px rgba(225, 29, 72, 0.4)",
    softBg: "#FFF5F6",
    softBorder: "#FECDD3",
    linkColor: "#BE123C",
  },
  slate: {
    accent: "#141D1A",
    accentEnd: "#10B981",
    dot: "#4ADE80",
    badgeBg: "#F1F5F3",
    badgeText: "#1E2D28",
    badgeBorder: "#D5E2DC",
    btnBg: "#0C1311",
    btnGrad: "linear-gradient(135deg, #0C1311 0%, #1B2622 100%)",
    btnText: "#FFFFFF",
    btnShadow: "0 10px 24px -8px rgba(12, 19, 17, 0.36)",
    softBg: "#F4FAF7",
    softBorder: "#DCEAE3",
    linkColor: "#059669",
  },
};

interface BaseTemplateOptions {
  title: string;
  preheader: string;
  eyebrow: string;
  tone?: EmailTone;
  content: string;
  footerNote?: string;
  showPreferencesLink?: boolean;
}

const renderCtaButton = (label: string, href: string, tone: EmailTone = "brand") => {
  const palette = TONE_PALETTES[tone];
  const targetUrl = escapeHtml(safeUrl(href));
  const isDarkPinePrimary = tone === "brand" || tone === "amber" || tone === "slate";
  const arrowTint = isDarkPinePrimary ? "#4ADE80" : "#FFFFFF";
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 28px 0 22px 0;">
      <tr>
        <td align="left">
          <a href="${targetUrl}" target="_blank" rel="noopener noreferrer" class="gs-btn${isDarkPinePrimary ? " gs-btn-primary" : ""}" style="display:inline-block;background-color:${palette.btnBg};background-image:${palette.btnGrad};color:${palette.btnText} !important;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14.5px;font-weight:700;line-height:1;text-decoration:none;padding:15px 28px;border-radius:999px;letter-spacing:-0.01em;border:1px solid rgba(74,222,128,0.22);box-shadow:${palette.btnShadow};">
            <span>${escapeHtml(label)}</span><span style="color:${arrowTint};margin-left:8px;">&rarr;</span>
          </a>
        </td>
      </tr>
    </table>
  `;
};

const renderInfoCard = (rows: { label: string; value: string }[], tone: EmailTone = "slate") => {
  const validRows = rows.filter((r) => r.value && r.value.trim().length > 0);
  if (validRows.length === 0) return "";
  const palette = TONE_PALETTES[tone];

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="gs-soft-card" style="background-color:${palette.softBg};border:1px solid ${palette.softBorder};border-radius:18px;margin:22px 0;">
      <tr>
        <td style="padding:18px 22px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            ${validRows
              .map(
                (row, idx) => `
              <tr>
                <td class="gs-muted gs-row-border" style="padding:${idx === 0 ? "0 14px 11px 0" : idx === validRows.length - 1 ? "11px 14px 0 0" : "11px 14px 11px 0"};font-size:12.5px;font-weight:600;color:#5A7168;vertical-align:top;width:38%;${idx < validRows.length - 1 ? "border-bottom:1px solid #E2ECE7;" : ""}">
                  ${escapeHtml(row.label)}
                </td>
                <td class="gs-strong gs-row-border" style="padding:${idx === 0 ? "0 0 11px 0" : idx === validRows.length - 1 ? "11px 0 0 0" : "11px 0 11px 0"};font-size:13px;font-weight:700;color:#0C1311;vertical-align:top;text-align:right;word-break:break-word;${idx < validRows.length - 1 ? "border-bottom:1px solid #E2ECE7;" : ""}">
                  ${escapeHtml(row.value)}
                </td>
              </tr>
            `
              )
              .join("")}
          </table>
        </td>
      </tr>
    </table>
  `;
};

const renderActorPreviewCard = (params: {
  actorName: string;
  actorUsername?: string;
  actionSummary: string;
  snippet?: string;
  meta?: string;
  tone?: EmailTone;
}) => {
  const palette = TONE_PALETTES[params.tone || "brand"];
  const initials = escapeHtml(getInitials(params.actorName || params.actorUsername || "GS"));
  const handleText = params.actorUsername ? `@${params.actorUsername}` : "";
  const safeSnippet = truncateText(params.snippet, 220);

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="gs-soft-card" style="background-color:#F4FAF7;border:1px solid #DCEAE3;border-radius:20px;margin:22px 0;">
      <tr>
        <td style="padding:22px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="50" valign="top" style="padding-right:14px;">
                <div style="width:44px;height:44px;border-radius:999px;background-color:#0C1311;background-image:linear-gradient(135deg, #0C1311 0%, ${palette.accent} 100%);border:2px solid rgba(74,222,128,0.35);color:#FFFFFF;font-size:15px;font-weight:800;line-height:40px;text-align:center;letter-spacing:-0.02em;box-sizing:border-box;">
                  ${initials}
                </div>
              </td>
              <td valign="middle">
                <div class="gs-strong" style="font-size:15.5px;font-weight:800;color:#0C1311;line-height:1.3;letter-spacing:-0.015em;">
                  ${escapeHtml(params.actorName)}
                  ${handleText ? `<span class="gs-muted" style="font-weight:600;color:#5A7168;font-size:13px;margin-left:5px;">${escapeHtml(handleText)}</span>` : ""}
                </div>
                <div class="gs-text" style="font-size:14px;color:#3E524B;margin-top:3px;line-height:1.45;">
                  ${escapeHtml(params.actionSummary)}
                </div>
              </td>
            </tr>
          </table>
          ${
            safeSnippet
              ? `
            <div class="gs-quote" style="margin-top:16px;padding:15px 18px;background-color:#FFFFFF;border:1px solid #E2ECE7;border-left:3.5px solid ${palette.accent};border-radius:14px;font-size:14px;line-height:1.65;color:#14221D;">
              &ldquo;${escapeHtml(safeSnippet)}&rdquo;
            </div>
          `
              : ""
          }
          ${
            params.meta
              ? `<div class="gs-muted" style="margin-top:12px;font-size:12px;font-weight:600;color:#5A7168;">${escapeHtml(params.meta)}</div>`
              : ""
          }
        </td>
      </tr>
    </table>
  `;
};

const renderLinkFallback = (href: string) => {
  const url = safeUrl(href);
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 0 0;">
      <tr>
        <td class="gs-row-border" style="padding-top:16px;border-top:1px solid #E6EFEA;">
          <p class="gs-muted" style="margin:0;font-size:12px;line-height:1.65;color:#627A71;">
            Buton çalışmıyorsa bağlantıyı tarayıcına yapıştırabilirsin:<br />
            <a href="${escapeHtml(url)}" class="gs-link" style="color:#059669;text-decoration:underline;word-break:break-all;font-weight:600;">${escapeHtml(url)}</a>
          </p>
        </td>
      </tr>
    </table>
  `;
};

const baseTemplate = ({
  title,
  preheader,
  eyebrow,
  tone = "brand",
  content,
  footerNote,
  showPreferencesLink = false,
}: BaseTemplateOptions) => {
  const palette = TONE_PALETTES[tone];
  const appUrl = getAppBaseUrl();
  const settingsUrl = `${appUrl}/settings`;
  const exploreUrl = `${appUrl}/explore`;
  const aiUrl = `${appUrl}/ai`;
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="tr" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root { color-scheme: light dark; supported-color-schemes: light dark; }
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #EEF4F1; font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color: #0C1311; -webkit-font-smoothing: antialiased; }
    .gs-btn:hover { opacity: 0.92 !important; }
    @media only screen and (max-width: 620px) {
      .gs-outer { padding: 18px 10px !important; }
      .gs-card-pad { padding: 28px 22px !important; }
      .gs-header-pad { padding: 22px 22px 18px 22px !important; }
      .gs-footer-pad { padding: 22px !important; }
      .gs-h1 { font-size: 22px !important; }
      .gs-otp { font-size: 30px !important; letter-spacing: 9px !important; }
    }
    @media (prefers-color-scheme: dark) {
      body, .gs-canvas { background-color: #070C0A !important; color: #F2F9F5 !important; }
      .gs-card { background-color: #0F1815 !important; border-color: #1F2E28 !important; box-shadow: 0 24px 54px -20px rgba(0, 0, 0, 0.72) !important; }
      .gs-header-border { border-bottom-color: #1C2A24 !important; }
      .gs-brand-name, .gs-h1, .gs-strong { color: #F4FAF7 !important; }
      .gs-text { color: #B4C8BF !important; }
      .gs-muted { color: #7F988E !important; }
      .gs-soft-card { background-color: #141F1B !important; border-color: #22332C !important; }
      .gs-row-border { border-color: #21312B !important; }
      .gs-quote { background-color: #0C1311 !important; border-color: #21312B !important; color: #E2F0E9 !important; }
      .gs-footer { background-color: #0B1210 !important; border-top-color: #1C2A24 !important; }
      .gs-btn-primary { background-color: #4ADE80 !important; background-image: linear-gradient(135deg, #4ADE80 0%, #5EEAD4 100%) !important; color: #062118 !important; border-color: transparent !important; }
      .gs-btn-primary span { color: #062118 !important; }
      .gs-link { color: #4ADE80 !important; }
      .gs-badge { background-color: #17241F !important; border-color: #263B33 !important; color: #4ADE80 !important; }
      .gs-step-num { background-color: #1B2B25 !important; color: #4ADE80 !important; border-color: #284037 !important; }
    }
    [data-ogsc] .gs-canvas { background-color: #070C0A !important; }
    [data-ogsc] .gs-card { background-color: #0F1815 !important; border-color: #1F2E28 !important; }
    [data-ogsc] .gs-brand-name, [data-ogsc] .gs-h1, [data-ogsc] .gs-strong { color: #F4FAF7 !important; }
    [data-ogsc] .gs-text { color: #B4C8BF !important; }
    [data-ogsc] .gs-muted { color: #7F988E !important; }
    [data-ogsc] .gs-soft-card { background-color: #141F1B !important; border-color: #22332C !important; }
    [data-ogsc] .gs-footer { background-color: #0B1210 !important; border-top-color: #1C2A24 !important; }
  </style>
</head>
<body class="gs-canvas" style="margin:0;padding:0;background-color:#EEF4F1;">
  <!-- Inbox Preheader -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:#EEF4F1;">
    ${escapeHtml(preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="gs-canvas" style="background-color:#EEF4F1;">
    <tr>
      <td align="center" class="gs-outer" style="padding:40px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;margin:0 auto;">

          <!-- Main Elevated AgroSosyal Email Card -->
          <tr>
            <td class="gs-card" style="background-color:#FFFFFF;border:1px solid #DCE7E2;border-radius:26px;overflow:hidden;box-shadow:0 24px 48px -28px rgba(12,19,17,0.22);">
              <!-- Hairline Mint-Emerald Brand Strip -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td height="4" style="height:4px;line-height:4px;font-size:0;background-color:${palette.accent};background-image:linear-gradient(90deg, #0C1311 0%, ${palette.accent} 48%, ${palette.accentEnd} 100%);">&nbsp;</td>
                </tr>
              </table>

              <!-- Card Header: Editorial Brand Lockup + Status Pill -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td class="gs-header-pad gs-header-border" style="padding:26px 34px 20px 34px;border-bottom:1px solid #EDF3F0;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td align="left" valign="middle">
                          <a href="${escapeHtml(appUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-block;">
                            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                              <tr>
                                <td valign="middle" style="padding-right:12px;">
                                  <div style="width:38px;height:38px;border-radius:12px;background-color:#0C1311;background-image:linear-gradient(145deg, #0C1311 0%, #162620 100%);border:1px solid rgba(74,222,128,0.34);color:#4ADE80;font-size:19px;font-weight:900;font-style:italic;line-height:36px;text-align:center;letter-spacing:-0.04em;box-sizing:border-box;">
                                    G
                                  </div>
                                </td>
                                <td valign="middle">
                                  <div class="gs-brand-name" style="font-size:17.5px;font-weight:800;font-style:italic;color:#0C1311;letter-spacing:-0.03em;line-height:1.1;">Genç Sosyal</div>
                                  <div class="gs-muted" style="font-size:11px;font-weight:600;color:#627A71;letter-spacing:0.01em;margin-top:2px;">gencsosyal.com</div>
                                </td>
                              </tr>
                            </table>
                          </a>
                        </td>
                        <td align="right" valign="middle">
                          <span class="gs-badge" style="display:inline-block;background-color:${palette.badgeBg};color:${palette.badgeText};border:1px solid ${palette.badgeBorder};font-size:10.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;padding:6px 12px;border-radius:999px;white-space:nowrap;">
                            <span style="color:${palette.dot};font-size:9px;vertical-align:middle;margin-right:5px;">&#9679;</span>${escapeHtml(eyebrow)}
                          </span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Card Body -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td class="gs-card-pad" style="padding:34px 34px 34px 34px;">
                    ${content}
                  </td>
                </tr>
              </table>

              <!-- Card Footer -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td class="gs-footer gs-footer-pad" style="background-color:#F6FAF8;border-top:1px solid #E5EFEA;padding:24px 34px;">
                    ${
                      footerNote
                        ? `<p class="gs-muted" style="margin:0 0 14px 0;font-size:12px;line-height:1.65;color:#5D746B;">${escapeHtml(footerNote)}</p>`
                        : ""
                    }
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td align="left" valign="middle" class="gs-muted" style="font-size:12px;color:#667E75;line-height:1.5;">
                          &copy; ${year} <strong class="gs-strong" style="color:#0C1311;">Genç Sosyal</strong>
                        </td>
                        <td align="right" valign="middle" style="font-size:12px;line-height:1.5;">
                          <a href="${escapeHtml(exploreUrl)}" target="_blank" rel="noopener noreferrer" class="gs-link" style="color:#059669;font-weight:600;text-decoration:none;">Keşfet</a>
                          <span class="gs-muted" style="color:#B0C2BA;margin:0 6px;">&middot;</span>
                          <a href="${escapeHtml(aiUrl)}" target="_blank" rel="noopener noreferrer" class="gs-link" style="color:#059669;font-weight:600;text-decoration:none;">Genç AI</a>
                          <span class="gs-muted" style="color:#B0C2BA;margin:0 6px;">&middot;</span>
                          ${
                            showPreferencesLink
                              ? `<a href="${escapeHtml(settingsUrl)}" target="_blank" rel="noopener noreferrer" class="gs-link" style="color:#059669;font-weight:600;text-decoration:none;">Tercihler</a>`
                              : `<a href="${escapeHtml(appUrl)}" target="_blank" rel="noopener noreferrer" class="gs-link" style="color:#059669;font-weight:600;text-decoration:none;">Platforma Git</a>`
                          }
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Sub-footer Brand Signature: "from Genç One" -->
          <tr>
            <td align="center" style="padding:22px 16px 6px 16px;">
              <div class="gs-muted" style="font-size:11px;font-weight:500;letter-spacing:0.05em;color:#7B9289;line-height:1.25;">from</div>
              <div style="font-size:14.5px;font-weight:800;letter-spacing:-0.02em;line-height:1.3;margin-top:2px;">
                <span class="gs-brand-name" style="color:#0C1311;">Genç</span>
                <span style="color:#10B981;margin-left:3px;">One</span>
              </div>
              <div class="gs-muted" style="font-size:11px;line-height:1.6;color:#8BA097;margin-top:8px;">
                Bu e-posta Genç Sosyal bildirim altyapısı tarafından otomatik olarak gönderilmiştir.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

const sendEmailSafely = async (params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  devLogLabel: string;
  devLogDetail?: string;
  throwOnUnconfigured?: boolean;
  throwOnError?: boolean;
}): Promise<{ sent: boolean }> => {
  const config = await getSmtpConfig();

  if (!config.isConfigured) {
    if (params.throwOnUnconfigured) {
      throw new Error(
        "SMTP ayarları henüz yapılandırılmamış. Lütfen Sunucu (Host), Kullanıcı ve Parola alanlarını doldurun."
      );
    }
    console.log(
      `\n📧 [GENÇ SOSYAL · ${params.devLogLabel}] Alıcı: ${params.to}${params.devLogDetail ? ` | ${params.devLogDetail}` : ""} (SMTP yapılandırılmadı)\n`
    );
    return { sent: false };
  }

  try {
    const transporter = await getTransporter();
    await transporter.sendMail({
      from: config.from,
      to: params.to,
      subject: params.subject,
      html: params.html,
      text: params.text,
    });
    return { sent: true };
  } catch (err: any) {
    if (params.throwOnError) {
      throw err;
    }
    console.warn(`[SMTP] ${params.devLogLabel} e-postası gönderilemedi (${err?.message || "Bilinmeyen hata"}).`);
    return { sent: false };
  }
};

// ============================================================================
// 1. TRANSACTIONAL & SECURITY EMAILS (UPGRADED MODERN TEMPLATES)
// ============================================================================

const buildOtpEmailHtml = (displayName: string, otpCode: string) =>
  baseTemplate({
    title: "E-posta Doğrulama Kodunuz",
    preheader: `Genç Sosyal doğrulama kodunuz: ${otpCode} (10 dakika geçerli)`,
    eyebrow: "Doğrulama",
    tone: "brand",
    content: `
      <h1 class="gs-h1" style="margin:0 0 12px 0;font-size:24px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;line-height:1.25;">
        E-posta doğrulama kodunuz hazır
      </h1>
      <p class="gs-text" style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#475569;">
        Merhaba <strong class="gs-strong" style="color:#0F172A;">${escapeHtml(displayName || "Kullanıcı")}</strong>,
      </p>
      <p class="gs-text" style="margin:0 0 24px 0;font-size:15px;line-height:1.65;color:#475569;">
        Genç Sosyal hesabınızı güvenle oluşturmak için aşağıdaki tek kullanımlık 6 haneli doğrulama kodunu ekrana girin:
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
        <tr>
          <td align="center" style="padding:28px 20px;background-color:#0C1311;background-image:linear-gradient(145deg, #0C1311 0%, #14241E 58%, #103227 100%);border:1px solid rgba(74,222,128,0.28);border-radius:22px;">
            <div style="font-size:10.5px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#4ADE80;margin-bottom:12px;">
              TEK KULLANIMLIK GÜVENLİK KODU
            </div>
            <div class="gs-otp" style="display:inline-block;background-color:rgba(255,255,255,0.06);border:1px solid rgba(74,222,128,0.28);border-radius:16px;padding:14px 26px 14px 36px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:36px;font-weight:800;letter-spacing:11px;color:#FFFFFF;line-height:1.15;">
              ${escapeHtml(otpCode)}
            </div>
            <div style="font-size:12px;font-weight:500;color:#92ABA1;margin-top:12px;">
              Kodu seçip tek dokunuşla kopyalayabilirsin &middot; 10 dk geçerli
            </div>
          </td>
        </tr>
      </table>
      ${renderInfoCard(
        [
          { label: "Geçerlilik Süresi", value: "10 Dakika" },
          { label: "Kullanım", value: "Tek seferlik doğrulama" },
          { label: "Güvenlik İpucu", value: "Bu kodu kimseyle paylaşmayın" },
        ],
        "brand"
      )}
      <p class="gs-muted" style="margin:18px 0 0 0;font-size:13px;line-height:1.6;color:#64748B;">
        Bu doğrulama işlemini siz başlatmadıysanız herhangi bir işlem yapmanıza gerek yoktur; bu e-postayı güvenle silebilirsiniz.
      </p>
    `,
    footerNote: "Genç Sosyal ekibi sizden hiçbir zaman doğrulama kodunuzu veya şifrenizi istemez.",
  });

export const sendOtpVerificationEmail = async (
  to: string,
  displayName: string,
  otpCode: string
): Promise<{ sent: boolean }> => {
  const html = buildOtpEmailHtml(displayName, otpCode);
  const text = `Genç Sosyal\n\nMerhaba ${displayName || "Kullanıcı"},\nE-posta Doğrulama Kodunuz: ${otpCode}\n\nBu kod 10 dakika boyunca geçerlidir. Güvenliğiniz için bu kodu kimseyle paylaşmayın.`;

  return sendEmailSafely({
    to,
    subject: `${otpCode} — Genç Sosyal Doğrulama Kodunuz`,
    html,
    text,
    devLogLabel: "OTP DOĞRULAMA",
    devLogDetail: `Kod: ${maskSecretForLog(otpCode)}`,
  });
};

const buildVerificationLinkHtml = (displayName: string, verifyLink: string) =>
  baseTemplate({
    title: "E-posta Adresinizi Doğrulayın",
    preheader: "Hesabınızı aktifleştirmek için tek tıkla e-posta adresinizi onaylayın.",
    eyebrow: "Hesap Onayı",
    tone: "brand",
    content: `
      <h1 class="gs-h1" style="margin:0 0 12px 0;font-size:24px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;line-height:1.25;">
        E-posta adresinizi onaylayın
      </h1>
      <p class="gs-text" style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#475569;">
        Merhaba <strong class="gs-strong" style="color:#0F172A;">${escapeHtml(displayName || "Kullanıcı")}</strong>,
      </p>
      <p class="gs-text" style="margin:0 0 8px 0;font-size:15px;line-height:1.65;color:#475569;">
        Genç Sosyal hesabınızın tüm güvenlik ve bildirim özelliklerini aktif hale getirmek için e-posta adresinizi doğrulamanız gerekiyor.
      </p>
      ${renderCtaButton("E-posta Adresimi Doğrula", verifyLink, "brand")}
      ${renderLinkFallback(verifyLink)}
    `,
    footerNote: "Bu hesabı siz oluşturmadıysanız bu e-postayı dikkate almayabilirsiniz.",
  });

export const sendVerificationEmail = async (to: string, displayName: string, verifyLink: string) => {
  const html = buildVerificationLinkHtml(displayName, verifyLink);
  const text = `Genç Sosyal\n\nMerhaba ${displayName},\nE-posta adresinizi doğrulamak için aşağıdaki bağlantıya tıklayın:\n${verifyLink}`;

  await sendEmailSafely({
    to,
    subject: "Genç Sosyal — E-posta Adresinizi Doğrulayın",
    html,
    text,
    devLogLabel: "E-POSTA DOĞRULAMA LİNKİ",
    devLogDetail: `Link: ${maskSecretForLog(verifyLink)}`,
  });
};

const buildPasswordResetHtml = (displayName: string, resetLink: string) =>
  baseTemplate({
    title: "Şifrenizi Sıfırlayın",
    preheader: "Genç Sosyal şifrenizi yenilemek için güvenli sıfırlama bağlantınız hazır.",
    eyebrow: "Şifre Sıfırlama",
    tone: "amber",
    content: `
      <h1 class="gs-h1" style="margin:0 0 12px 0;font-size:24px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;line-height:1.25;">
        Yeni bir şifre belirleyin
      </h1>
      <p class="gs-text" style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#475569;">
        Merhaba <strong class="gs-strong" style="color:#0F172A;">${escapeHtml(displayName || "Kullanıcı")}</strong>,
      </p>
      <p class="gs-text" style="margin:0 0 8px 0;font-size:15px;line-height:1.65;color:#475569;">
        Hesabınız için şifre sıfırlama talebi aldık. Aşağıdaki güvenli bağlantıya tıklayarak yeni şifrenizi hemen oluşturabilirsiniz.
      </p>
      ${renderCtaButton("Şifremi Sıfırla", resetLink, "amber")}
      ${renderInfoCard(
        [
          { label: "Bağlantı Süresi", value: "15 Dakika" },
          { label: "İşlem Tipi", value: "Tek kullanımlık şifre yenileme" },
        ],
        "amber"
      )}
      ${renderLinkFallback(resetLink)}
    `,
    footerNote: "Bu talebi siz yapmadıysanız hesabınız güvendedir; bu e-postayı dikkate almayabilirsiniz.",
  });

export const sendPasswordResetEmail = async (to: string, displayName: string, resetLink: string) => {
  const html = buildPasswordResetHtml(displayName, resetLink);
  const text = `Genç Sosyal\n\nMerhaba ${displayName},\nŞifrenizi sıfırlamak için aşağıdaki bağlantıya tıklayın (15 dakika geçerlidir):\n${resetLink}`;

  await sendEmailSafely({
    to,
    subject: "Genç Sosyal — Şifre Sıfırlama Talebi",
    html,
    text,
    devLogLabel: "ŞİFRE SIFIRLAMA",
    devLogDetail: `Link: ${maskSecretForLog(resetLink)}`,
  });
};

const buildSecurityAlertHtml = (
  displayName: string,
  action: string,
  date: string,
  device?: string,
  os?: string,
  browser?: string,
  ipAddress?: string
) => {
  const deviceSummary = [browser, os, device ? `(${device})` : ""].filter(Boolean).join(" · ");
  const rows = [
    { label: "İşlem", value: action || "Yeni oturum açıldı" },
    ...(deviceSummary ? [{ label: "Cihaz / Tarayıcı", value: deviceSummary }] : []),
    ...(ipAddress ? [{ label: "IP Adresi", value: ipAddress }] : []),
    { label: "Tarih & Saat", value: date },
  ];

  return baseTemplate({
    title: "Güvenlik Bildirimi",
    preheader: `Hesabınızda yeni bir güvenlik hareketi algılandı: ${action}`,
    eyebrow: "Güvenlik Uyarısı",
    tone: "amber",
    content: `
      <h1 class="gs-h1" style="margin:0 0 12px 0;font-size:24px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;line-height:1.25;">
        Hesabınızda yeni bir güvenlik hareketi
      </h1>
      <p class="gs-text" style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#475569;">
        Merhaba <strong class="gs-strong" style="color:#0F172A;">${escapeHtml(displayName || "Kullanıcı")}</strong>,
      </p>
      <p class="gs-text" style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#475569;">
        Hesabınızı korumak için önemli bir güvenlik olayını sizinle paylaşıyoruz. Aşağıdaki bilgileri inceleyin:
      </p>
      ${renderInfoCard(rows, "amber")}
      <p class="gs-text" style="margin:16px 0 4px 0;font-size:14px;line-height:1.65;color:#475569;">
        Bu işlem size aitse ek bir şey yapmanıza gerek yoktur. Size ait değilse derhal şifrenizi yenileyin ve açık oturumlarınızı sonlandırın.
      </p>
      ${renderCtaButton("Güvenlik Ayarlarını Kontrol Et", "/settings", "amber")}
    `,
    footerNote: "Güvenlik bildirimleri hesap emniyetiniz için her zaman gönderilir.",
  });
};

export const sendSecurityAlertEmail = async (
  to: string,
  displayName: string,
  action: string,
  date: string,
  device?: string,
  os?: string,
  browser?: string,
  ipAddress?: string
) => {
  const html = buildSecurityAlertHtml(displayName, action, date, device, os, browser, ipAddress);
  const text = `Genç Sosyal - Güvenlik Bildirimi\n\nMerhaba ${displayName},\nİşlem: ${action}\nTarih: ${date}${ipAddress ? `\nIP: ${ipAddress}` : ""}\n\nBu işlem size ait değilse lütfen derhal şifrenizi değiştirin.`;

  await sendEmailSafely({
    to,
    subject: "Genç Sosyal — Güvenlik Bildirimi",
    html,
    text,
    devLogLabel: "GÜVENLİK UYARISI",
    devLogDetail: `${action} (${date})`,
  });
};

const buildVerificationStatusHtml = (displayName: string, status: "approved" | "rejected") => {
  const isApproved = status === "approved";
  const title = isApproved ? "Mavi Tik başvurunuz onaylandı" : "Mavi Tik başvurunuz sonuçlandı";

  return baseTemplate({
    title,
    preheader: isApproved
      ? "Tebrikler! Genç Sosyal hesabınız artık onaylı (Mavi Tik) rozetine sahip."
      : "Genç Sosyal onaylı hesap başvurunuz incelendi.",
    eyebrow: isApproved ? "Onaylı Hesap" : "Başvuru Sonucu",
    tone: isApproved ? "emerald" : "slate",
    content: `
      <h1 class="gs-h1" style="margin:0 0 12px 0;font-size:24px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;line-height:1.25;">
        ${isApproved ? "Tebrikler, hesabınız onaylandı!" : "Doğrulama başvurunuz incelendi"}
      </h1>
      <p class="gs-text" style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#475569;">
        Merhaba <strong class="gs-strong" style="color:#0F172A;">${escapeHtml(displayName || "Kullanıcı")}</strong>,
      </p>
      <p class="gs-text" style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#475569;">
        ${
          isApproved
            ? "Mavi Tik (Onaylı Hesap) başvurunuz inceleme ekibimiz tarafından onaylandı. Onay rozetiniz artık profilinizde, gönderilerinizde ve arama sonuçlarında gururla görünecek."
            : "Mavi Tik (Onaylı Hesap) başvurunuz değerlendirme ekibimiz tarafından incelendi ancak şu an için doğrulama kriterlerimizi tam olarak karşılamadığı tespit edildi."
        }
      </p>
      ${renderInfoCard(
        [
          { label: "Başvuru Durumu", value: isApproved ? "Onaylandı ✓" : "Onaylanamadı" },
          {
            label: "Sonraki Adım",
            value: isApproved
              ? "Rozetiniz profilinizde aktif edildi"
              : "Profilinizi güçlendirip tekrar başvurabilirsiniz",
          },
        ],
        isApproved ? "emerald" : "slate"
      )}
      ${renderCtaButton(isApproved ? "Profilimi Görüntüle" : "Başvuru Detaylarına Bak", "/settings", isApproved ? "emerald" : "brand")}
    `,
    footerNote: "Genç Sosyal topluluğunun bir parçası olduğunuz için teşekkür ederiz.",
  });
};

export const sendVerificationStatusEmail = async (
  to: string,
  displayName: string,
  status: "approved" | "rejected"
) => {
  const isApproved = status === "approved";
  const html = buildVerificationStatusHtml(displayName, status);
  const title = isApproved ? "Doğrulama Başvurunuz Onaylandı" : "Doğrulama Başvurunuz Sonuçlandı";
  const text = `Genç Sosyal\n\n${title}\n\nMerhaba ${displayName},\n${
    isApproved
      ? "Tebrikler! Mavi Tik başvurunuz onaylandı ve profilinizde aktif edildi."
      : "Mavi Tik başvurunuz şu an için onaylanamadı. İlerleyen dönemlerde yeniden başvurabilirsiniz."
  }`;

  await sendEmailSafely({
    to,
    subject: `Genç Sosyal — ${title}`,
    html,
    text,
    devLogLabel: "DOĞRULAMA DURUMU",
    devLogDetail: status,
  });
};

const buildSmtpTestHtml = (config: { host?: string; port?: number; secure?: boolean; from?: string }) =>
  baseTemplate({
    title: "Genç Sosyal SMTP Bağlantı Testi",
    preheader: "SMTP e-posta sunucunuz başarıyla doğrulandı ve yeni tasarım aktif.",
    eyebrow: "SMTP Testi",
    tone: "emerald",
    content: `
      <h1 class="gs-h1" style="margin:0 0 12px 0;font-size:24px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;line-height:1.25;">
        SMTP bağlantınız kusursuz çalışıyor
      </h1>
      <p class="gs-text" style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#475569;">
        Bu e-postayı okuyorsanız, Genç Sosyal Admin Paneli üzerinden yapılandırılan SMTP sunucusu ve yeni nesil HTML bildirim şablonları başarıyla aktif edilmiştir.
      </p>
      ${renderInfoCard(
        [
          { label: "SMTP Sunucusu", value: config.host || "smtp.gencsosyal.com" },
          { label: "Port", value: String(config.port || 587) },
          { label: "SSL / TLS", value: config.secure ? "SSL (Aktif)" : "STARTTLS" },
          { label: "Gönderici", value: config.from || "Genç Sosyal" },
          { label: "Test Zamanı", value: new Date().toLocaleString("tr-TR") },
        ],
        "emerald"
      )}
      ${renderCtaButton("Admin Paneline Dön", "/admin", "emerald")}
    `,
    footerNote: "Bu mesaj Admin Paneli SMTP testi kapsamında gönderilmiştir.",
  });

export const sendSmtpTestEmail = async (to: string) => {
  const config = await getSmtpConfig();
  const html = buildSmtpTestHtml(config);
  const text = `Genç Sosyal SMTP Testi\n\nSMTP sunucu yapılandırmanız başarıyla test edildi.\nSunucu: ${config.host}:${config.port}`;

  await sendEmailSafely({
    to,
    subject: "Genç Sosyal — SMTP Bağlantı Testi Başarılı",
    html,
    text,
    devLogLabel: "SMTP TEST",
    throwOnUnconfigured: true,
    throwOnError: true,
  });
};

// ============================================================================
// 2. NEW NOTIFICATION & ENGAGEMENT EMAILS
// ============================================================================

const buildWelcomeEmailHtml = (displayName: string, username: string) =>
  baseTemplate({
    title: "Genç Sosyal'e Hoş Geldin!",
    preheader: `Merhaba ${displayName}, hesabın hazır! Profilini özelleştir, Genç Quiz'e katıl ve topluluğu keşfet.`,
    eyebrow: "Hoş Geldin",
    tone: "brand",
    showPreferencesLink: true,
    content: `
      <h1 class="gs-h1" style="margin:0 0 12px 0;font-size:26px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;line-height:1.22;">
        Genç Sosyal'e hoş geldin, ${escapeHtml(displayName || username)}!
      </h1>
      <p class="gs-text" style="margin:0 0 22px 0;font-size:15px;line-height:1.68;color:#475569;">
        <strong class="gs-strong" style="color:#0F172A;">@${escapeHtml(username)}</strong> hesabın başarıyla oluşturuldu. Fikirlerini paylaşabileceğin, projelerini sergileyebileceğin ve yeni arkadaşlarla bilgi yarışmalarında yarışabileceğin modern topluluğumuza katıldın.
      </p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 24px 0;">
        <tr>
          <td class="gs-soft-card" style="padding:20px 22px;background-color:#F4FAF7;border:1px solid #DCEAE3;border-radius:20px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="38" valign="top" class="gs-row-border" style="padding:0 12px 14px 0;border-bottom:1px solid #E2ECE7;">
                  <div class="gs-step-num" style="width:28px;height:28px;border-radius:10px;background-color:#E2F7EC;border:1px solid #A7F3D0;color:#047857;font-size:12px;font-weight:800;line-height:26px;text-align:center;">01</div>
                </td>
                <td valign="top" class="gs-row-border" style="padding:0 0 14px 0;border-bottom:1px solid #E2ECE7;">
                  <div class="gs-strong" style="font-size:14.5px;font-weight:800;color:#0C1311;">Profilini Kişiselleştir</div>
                  <div class="gs-muted" style="font-size:13px;color:#5A7168;margin-top:3px;line-height:1.5;">Tema rengini seç, kapak fotoğrafını ekle ve üretim vitrinini oluştur.</div>
                </td>
              </tr>
              <tr>
                <td width="38" valign="top" class="gs-row-border" style="padding:14px 12px 14px 0;border-bottom:1px solid #E2ECE7;">
                  <div class="gs-step-num" style="width:28px;height:28px;border-radius:10px;background-color:#E2F7EC;border:1px solid #A7F3D0;color:#047857;font-size:12px;font-weight:800;line-height:26px;text-align:center;">02</div>
                </td>
                <td valign="top" class="gs-row-border" style="padding:14px 0;border-bottom:1px solid #E2ECE7;">
                  <div class="gs-strong" style="font-size:14.5px;font-weight:800;color:#0C1311;">Genç AI &amp; Genç Quiz'i Keşfet</div>
                  <div class="gs-muted" style="font-size:13px;color:#5A7168;margin-top:3px;line-height:1.5;">Huwen yapay zekâ asistanıyla üret, canlı bilgi odalarında arkadaşlarınla yarış.</div>
                </td>
              </tr>
              <tr>
                <td width="38" valign="top" style="padding:14px 12px 0 0;">
                  <div class="gs-step-num" style="width:28px;height:28px;border-radius:10px;background-color:#E2F7EC;border:1px solid #A7F3D0;color:#047857;font-size:12px;font-weight:800;line-height:26px;text-align:center;">03</div>
                </td>
                <td valign="top" style="padding:14px 0 0 0;">
                  <div class="gs-strong" style="font-size:14.5px;font-weight:800;color:#0C1311;">Topluluklara &amp; Takımlara Katıl</div>
                  <div class="gs-muted" style="font-size:13px;color:#5A7168;margin-top:3px;line-height:1.5;">TEKNOFEST projelerinde ekip kur, açık kaynak paylaşımlar yap ve etkileşime geç.</div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      ${renderCtaButton("Profilime Git ve Başla", `/profile/${encodeURIComponent(username)}`, "brand")}
    `,
    footerNote: "E-posta bildirimlerini dilediğin zaman Ayarlar > Bildirimler bölümünden yönetebilirsin.",
  });

export const sendWelcomeEmail = async (to: string, displayName: string, username: string) => {
  const html = buildWelcomeEmailHtml(displayName, username);
  const text = `Genç Sosyal'e Hoş Geldin ${displayName || username}!\n\n@${username} hesabın başarıyla oluşturuldu. Profilini özelleştirmek ve topluluğu keşfetmek için: ${getAppBaseUrl()}/profile/${encodeURIComponent(username)}`;

  await sendEmailSafely({
    to,
    subject: `Genç Sosyal'e Hoş Geldin, ${displayName || username}!`,
    html,
    text,
    devLogLabel: "HOŞ GELDİN",
    devLogDetail: `@${username}`,
  });
};

export type SocialNotificationEmailType =
  | "follow"
  | "follow_request"
  | "follow_accepted"
  | "like"
  | "reaction"
  | "comment"
  | "comment_reply"
  | "mention"
  | "repost"
  | "post_collaborator_invite"
  | "post_collaborator_accepted"
  | "post_collaborator_rejected"
  | "project_collaborator_invite"
  | "project_collaborator_accepted"
  | "project_collaborator_rejected"
  | "system";

export interface SocialNotificationEmailPayload {
  to: string;
  recipientName: string;
  type: SocialNotificationEmailType | string;
  actorName: string;
  actorUsername: string;
  snippet?: string;
  ctaPath?: string;
}

const getSocialNotificationMeta = (type: string, actorName: string, actorUsername: string) => {
  switch (type) {
    case "follow":
      return {
        eyebrow: "Yeni Takipçi",
        tone: "brand" as EmailTone,
        subject: `${actorName} (@${actorUsername}) seni takip etmeye başladı`,
        heading: "Yeni bir takipçin var!",
        actionSummary: "seni Genç Sosyal'de takip etmeye başladı.",
        ctaLabel: "Profilini İncele",
        defaultPath: `/profile/${encodeURIComponent(actorUsername)}`,
      };
    case "follow_request":
      return {
        eyebrow: "Takip İsteği",
        tone: "indigo" as EmailTone,
        subject: `${actorName} sana takip isteği gönderdi`,
        heading: "Yeni bir takip isteğin var",
        actionSummary: "gizli hesabını takip etmek için istek gönderdi.",
        ctaLabel: "İsteği Görüntüle",
        defaultPath: "/notifications",
      };
    case "follow_accepted":
      return {
        eyebrow: "İstek Onaylandı",
        tone: "emerald" as EmailTone,
        subject: `${actorName} takip isteğini kabul etti`,
        heading: "Takip isteğin kabul edildi",
        actionSummary: "takip isteğini onayladı. Artık paylaşımlarını görebilirsin.",
        ctaLabel: "Profiline Git",
        defaultPath: `/profile/${encodeURIComponent(actorUsername)}`,
      };
    case "like":
    case "reaction":
      return {
        eyebrow: "Yeni Etkileşim",
        tone: "rose" as EmailTone,
        subject: `${actorName} paylaşımını beğendi`,
        heading: "Paylaşımın ilgi görüyor!",
        actionSummary: "paylaşımına beğeni bıraktı.",
        ctaLabel: "Gönderiyi Gör",
        defaultPath: "/notifications",
      };
    case "comment":
      return {
        eyebrow: "Yeni Yorum",
        tone: "brand" as EmailTone,
        subject: `${actorName} gönderine yorum yaptı`,
        heading: "Gönderine yeni bir yorum var",
        actionSummary: "paylaşımına bir yorum bıraktı:",
        ctaLabel: "Yorumu Yanıtla",
        defaultPath: "/notifications",
      };
    case "comment_reply":
      return {
        eyebrow: "Yeni Yanıt",
        tone: "brand" as EmailTone,
        subject: `${actorName} yorumuna yanıt verdi`,
        heading: "Yorumuna yeni bir yanıt geldi",
        actionSummary: "yorumuna yanıt yazdı:",
        ctaLabel: "Sohbete Katıl",
        defaultPath: "/notifications",
      };
    case "mention":
      return {
        eyebrow: "Bahsedildin",
        tone: "indigo" as EmailTone,
        subject: `${actorName} bir paylaşımda senden bahsetti`,
        heading: "Bir paylaşımda senden bahsedildi",
        actionSummary: "seni bir gönderide veya yorumda etiketledi:",
        ctaLabel: "Paylaşımı Gör",
        defaultPath: "/notifications",
      };
    case "repost":
      return {
        eyebrow: "Yeniden Paylaşım",
        tone: "emerald" as EmailTone,
        subject: `${actorName} gönderini yeniden paylaştı`,
        heading: "Gönderin yeniden paylaşıldı!",
        actionSummary: "paylaşımını kendi takipçileriyle paylaştı.",
        ctaLabel: "Gönderiye Git",
        defaultPath: "/notifications",
      };
    case "post_collaborator_invite":
    case "project_collaborator_invite":
      return {
        eyebrow: "İş Birliği Daveti",
        tone: "indigo" as EmailTone,
        subject: `${actorName} seni ortak çalışmaya davet etti`,
        heading: "Ortak çalışma daveti aldın",
        actionSummary:
          type === "project_collaborator_invite"
            ? "seni bir projede ortak geliştirici olarak davet etti."
            : "seni bir gönderide ortak yazar olarak davet etti.",
        ctaLabel: "Daveti İncele",
        defaultPath: "/notifications",
      };
    case "post_collaborator_accepted":
    case "project_collaborator_accepted":
      return {
        eyebrow: "İş Birliği Onayı",
        tone: "emerald" as EmailTone,
        subject: `${actorName} iş birliği davetini kabul etti`,
        heading: "İş birliği davetin kabul edildi",
        actionSummary: "ortak çalışma davetini onayladı.",
        ctaLabel: "Detayları Gör",
        defaultPath: "/notifications",
      };
    default:
      return {
        eyebrow: "Yeni Bildirim",
        tone: "brand" as EmailTone,
        subject: "Genç Sosyal — Yeni bir bildirimin var",
        heading: "Yeni bir bildirimin var",
        actionSummary: "seninle yeni bir etkileşimde bulundu.",
        ctaLabel: "Bildirimleri Aç",
        defaultPath: "/notifications",
      };
  }
};

const buildSocialNotificationHtml = (payload: SocialNotificationEmailPayload) => {
  const meta = getSocialNotificationMeta(payload.type, payload.actorName, payload.actorUsername);
  const ctaHref = payload.ctaPath || meta.defaultPath;

  return baseTemplate({
    title: meta.heading,
    preheader: `${payload.actorName} ${meta.actionSummary}`,
    eyebrow: meta.eyebrow,
    tone: meta.tone,
    showPreferencesLink: true,
    content: `
      <h1 class="gs-h1" style="margin:0 0 10px 0;font-size:24px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;line-height:1.25;">
        ${escapeHtml(meta.heading)}
      </h1>
      <p class="gs-text" style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#475569;">
        Merhaba <strong class="gs-strong" style="color:#0F172A;">${escapeHtml(payload.recipientName || "Kullanıcı")}</strong>, Genç Sosyal'de yeni bir etkileşim seni bekliyor.
      </p>
      ${renderActorPreviewCard({
        actorName: payload.actorName,
        actorUsername: payload.actorUsername,
        actionSummary: meta.actionSummary,
        snippet: payload.snippet,
        tone: meta.tone,
      })}
      ${renderCtaButton(meta.ctaLabel, ctaHref, meta.tone)}
    `,
    footerNote: "Bu tür bildirim e-postalarını almak istemiyorsan Bildirim Tercihleri sayfasından kapatabilirsin.",
  });
};

export const sendSocialNotificationEmail = async (payload: SocialNotificationEmailPayload) => {
  const meta = getSocialNotificationMeta(payload.type, payload.actorName, payload.actorUsername);
  const html = buildSocialNotificationHtml(payload);
  const ctaUrl = safeUrl(payload.ctaPath || meta.defaultPath);
  const text = `Genç Sosyal\n\nMerhaba ${payload.recipientName},\n${payload.actorName} (@${payload.actorUsername}) ${meta.actionSummary}${payload.snippet ? `\n\n"${truncateText(payload.snippet, 160)}"` : ""}\n\nGörüntülemek için: ${ctaUrl}`;

  await sendEmailSafely({
    to: payload.to,
    subject: `Genç Sosyal — ${meta.subject}`,
    html,
    text,
    devLogLabel: `BİLDİRİM (${payload.type})`,
    devLogDetail: `@${payload.actorUsername} -> ${payload.to}`,
  });
};

// Direct Message Notification Email
export interface NewMessageEmailParams {
  recipientId?: number;
  to: string;
  recipientName: string;
  senderName: string;
  senderUsername: string;
  messagePreview?: string | null;
  hasMedia?: boolean;
  conversationId: number;
}

const buildNewMessageEmailHtml = (params: NewMessageEmailParams) => {
  const snippet = params.messagePreview?.trim()
    ? params.messagePreview
    : params.hasMedia
      ? "Sana bir medya dosyası gönderdi."
      : "Sana yeni bir direkt mesaj gönderdi.";

  return baseTemplate({
    title: `${params.senderName} sana yeni bir mesaj gönderdi`,
    preheader: `${params.senderName}: ${truncateText(snippet, 90)}`,
    eyebrow: "Yeni Mesaj",
    tone: "brand",
    showPreferencesLink: true,
    content: `
      <h1 class="gs-h1" style="margin:0 0 10px 0;font-size:24px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;line-height:1.25;">
        Yeni bir direkt mesajın var
      </h1>
      <p class="gs-text" style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#475569;">
        Merhaba <strong class="gs-strong" style="color:#0F172A;">${escapeHtml(params.recipientName || "Kullanıcı")}</strong>, gelen kutunda okunmamış yeni bir mesaj bulunuyor.
      </p>
      ${renderActorPreviewCard({
        actorName: params.senderName,
        actorUsername: params.senderUsername,
        actionSummary: "sana özel bir mesaj gönderdi:",
        snippet,
        tone: "brand",
      })}
      ${renderCtaButton("Mesajı Yanıtla", `/messages?conversation=${params.conversationId}`, "brand")}
    `,
    footerNote: "Direkt mesaj e-posta bildirimlerini Bildirim Tercihleri sayfasından düzenleyebilirsin.",
  });
};

export const sendNewMessageEmail = async (params: NewMessageEmailParams) => {
  // 2-minute anti-spam throttle per recipient + conversation
  if (params.recipientId) {
    const throttleKey = `dm:${params.recipientId}:${params.conversationId}`;
    if (shouldThrottleEmail(throttleKey, 2 * 60 * 1000)) {
      return;
    }
  }

  const html = buildNewMessageEmailHtml(params);
  const text = `Genç Sosyal — Yeni Mesaj\n\nMerhaba ${params.recipientName},\n${params.senderName} (@${params.senderUsername}) sana yeni bir mesaj gönderdi:\n"${truncateText(params.messagePreview || "Medya mesajı", 140)}"\n\nSohbeti aç: ${getAppBaseUrl()}/messages`;

  await sendEmailSafely({
    to: params.to,
    subject: `${params.senderName} sana yeni bir mesaj gönderdi — Genç Sosyal`,
    html,
    text,
    devLogLabel: "YENİ MESAJ",
    devLogDetail: `@${params.senderUsername} -> ${params.to}`,
  });
};

// Genç Quiz Room Invite Email
export interface QuizInviteEmailParams {
  to: string;
  recipientName: string;
  senderName: string;
  senderUsername: string;
  roomTitle: string;
  roomCode: string;
}

const buildQuizInviteEmailHtml = (params: QuizInviteEmailParams) =>
  baseTemplate({
    title: "Genç Quiz Odasına Davet Edildin!",
    preheader: `${params.senderName} seni "${params.roomTitle}" Genç Quiz odasına çağırıyor. Oda Kodu: ${params.roomCode}`,
    eyebrow: "Genç Quiz",
    tone: "indigo",
    showPreferencesLink: true,
    content: `
      <h1 class="gs-h1" style="margin:0 0 10px 0;font-size:24px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;line-height:1.25;">
        Genç Quiz meydan okumasına hazır mısın?
      </h1>
      <p class="gs-text" style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#475569;">
        Merhaba <strong class="gs-strong" style="color:#0F172A;">${escapeHtml(params.recipientName || "Kullanıcı")}</strong>, <strong class="gs-strong" style="color:#0F172A;">${escapeHtml(params.senderName)}</strong> (@${escapeHtml(params.senderUsername)}) seni canlı bilgi yarışmasına davet etti!
      </p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
        <tr>
          <td align="center" style="padding:28px 22px;background-color:#0C1311;background-image:linear-gradient(140deg, #0C1311 0%, #1B1D3B 55%, #312E81 100%);border:1px solid rgba(129,140,248,0.34);border-radius:22px;">
            <div style="font-size:10.5px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:#A5B4FC;margin-bottom:8px;">
              CANLI GENÇ QUİZ ODASI
            </div>
            <div style="font-size:20px;font-weight:800;color:#FFFFFF;margin-bottom:16px;line-height:1.3;letter-spacing:-0.02em;">
              ${escapeHtml(params.roomTitle)}
            </div>
            <div style="display:inline-block;background-color:rgba(255,255,255,0.08);border:1px solid rgba(74,222,128,0.42);border-radius:14px;padding:11px 24px 11px 29px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:23px;font-weight:800;letter-spacing:6px;color:#4ADE80;">
              ${escapeHtml(params.roomCode)}
            </div>
          </td>
        </tr>
      </table>

      ${renderCtaButton("Odaya Hemen Katıl", `/quiz/room/${encodeURIComponent(params.roomCode)}`, "indigo")}
    `,
    footerNote: "Oda başladığında geç kalmamak için bağlantıya hemen tıklayabilirsin.",
  });

export const sendQuizInviteEmail = async (params: QuizInviteEmailParams) => {
  const html = buildQuizInviteEmailHtml(params);
  const text = `Genç Sosyal — Genç Quiz Daveti\n\nMerhaba ${params.recipientName},\n${params.senderName} (@${params.senderUsername}) seni "${params.roomTitle}" Genç Quiz odasına davet etti!\nOda Kodu: ${params.roomCode}\n\nKatılmak için: ${getAppBaseUrl()}/quiz/room/${encodeURIComponent(params.roomCode)}`;

  await sendEmailSafely({
    to: params.to,
    subject: `${params.senderName} seni Genç Quiz'e davet etti! (${params.roomCode})`,
    html,
    text,
    devLogLabel: "QUIZ DAVETİ",
    devLogDetail: `Oda ${params.roomCode} -> ${params.to}`,
  });
};

// Account Moderation & Appeal Result Email
export interface AccountModerationEmailParams {
  to: string;
  displayName: string;
  action: "suspended" | "reactivated" | "appeal_approved" | "appeal_rejected";
  reason?: string | null;
  expiresAt?: Date | string | null;
  adminNote?: string | null;
}

const buildAccountModerationHtml = (params: AccountModerationEmailParams) => {
  const isPositive = params.action === "reactivated" || params.action === "appeal_approved";
  const tone: EmailTone = isPositive ? "emerald" : "rose";

  const copyMap = {
    suspended: {
      eyebrow: "Hesap Durumu",
      heading: "Hesabınız geçici veya kalıcı olarak askıya alındı",
      intro: "Topluluk kurallarımız kapsamında yapılan inceleme sonucunda hesabınıza erişim kısıtlaması uygulandı.",
      ctaLabel: "Durumu İncele ve İtiraz Et",
      ctaHref: "/account-suspended",
    },
    reactivated: {
      eyebrow: "Hesap Aktif",
      heading: "Hesabınız yeniden aktifleştirildi",
      intro: "Hesabınızdaki kısıtlama yönetici ekibimiz tarafından kaldırıldı. Genç Sosyal'i tekrar kullanmaya başlayabilirsiniz.",
      ctaLabel: "Genç Sosyal'e Giriş Yap",
      ctaHref: "/login",
    },
    appeal_approved: {
      eyebrow: "İtiraz Onaylandı",
      heading: "İtirazınız onaylandı ve hesabınız açıldı",
      intro: "Gönderdiğiniz itiraz ekibimiz tarafından detaylı şekilde incelendi, haklı bulundu ve hesabınız yeniden aktif edildi.",
      ctaLabel: "Hesabıma Dön",
      ctaHref: "/login",
    },
    appeal_rejected: {
      eyebrow: "İtiraz Sonucu",
      heading: "İtirazınız değerlendirildi",
      intro: "Gönderdiğiniz itiraz ekibimiz tarafından incelendi ancak mevcut kısıtlama kararının devam etmesine karar verildi.",
      ctaLabel: "Detayları Görüntüle",
      ctaHref: "/account-suspended",
    },
  }[params.action];

  const expiryText = params.expiresAt
    ? new Date(params.expiresAt).toLocaleString("tr-TR")
    : params.action === "suspended"
      ? "Kalıcı / İncelemeye Tabi"
      : "";

  const rows = [
    { label: "Hesap Durumu", value: isPositive ? "Aktif ✓" : "Kısıtlı / Askıda" },
    ...(params.reason ? [{ label: "Gerekçe", value: params.reason }] : []),
    ...(expiryText ? [{ label: "Kısıtlama Süresi", value: expiryText }] : []),
    ...(params.adminNote ? [{ label: "Ekip Notu", value: params.adminNote }] : []),
  ];

  return baseTemplate({
    title: copyMap.heading,
    preheader: copyMap.intro,
    eyebrow: copyMap.eyebrow,
    tone,
    content: `
      <h1 class="gs-h1" style="margin:0 0 12px 0;font-size:24px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;line-height:1.25;">
        ${escapeHtml(copyMap.heading)}
      </h1>
      <p class="gs-text" style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#475569;">
        Merhaba <strong class="gs-strong" style="color:#0F172A;">${escapeHtml(params.displayName || "Kullanıcı")}</strong>,
      </p>
      <p class="gs-text" style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#475569;">
        ${escapeHtml(copyMap.intro)}
      </p>
      ${renderInfoCard(rows, tone)}
      ${renderCtaButton(copyMap.ctaLabel, copyMap.ctaHref, tone)}
    `,
    footerNote: "Hesap güvenliği ve topluluk standartları ile ilgili bilgilendirmeler zorunlu sistem bildirimidir.",
  });
};

export const sendAccountModerationEmail = async (params: AccountModerationEmailParams) => {
  const html = buildAccountModerationHtml(params);
  const subjectMap = {
    suspended: "Genç Sosyal — Hesap Durumu Bilgilendirmesi",
    reactivated: "Genç Sosyal — Hesabınız Yeniden Aktifleştirildi",
    appeal_approved: "Genç Sosyal — İtirazınız Onaylandı",
    appeal_rejected: "Genç Sosyal — İtiraz İnceleme Sonucu",
  };
  const text = `${subjectMap[params.action]}\n\nMerhaba ${params.displayName},${params.reason ? `\nGerekçe: ${params.reason}` : ""}${params.adminNote ? `\nNot: ${params.adminNote}` : ""}\n\nDetaylar için: ${getAppBaseUrl()}`;

  await sendEmailSafely({
    to: params.to,
    subject: subjectMap[params.action],
    html,
    text,
    devLogLabel: `HESAP DURUMU (${params.action})`,
  });
};

// Support Ticket Confirmation / Reply Email
export interface SupportTicketEmailParams {
  to: string;
  displayName: string;
  ticketId: number;
  subject: string;
  category?: string;
  mode: "created" | "replied" | "resolved";
  messagePreview?: string;
}

const buildSupportTicketEmailHtml = (params: SupportTicketEmailParams) => {
  const isResolved = params.mode === "resolved";
  const tone: EmailTone = isResolved ? "emerald" : "brand";
  const heading =
    params.mode === "created"
      ? "Destek talebiniz bize ulaştı"
      : params.mode === "replied"
        ? "Destek talebinize yeni yanıt geldi"
        : "Destek talebiniz çözümlendi";

  const intro =
    params.mode === "created"
      ? "Destek ekibimiz talebinizi kayda aldı. En kısa sürede inceleyip size geri dönüş yapacağız."
      : params.mode === "replied"
        ? "Genç Sosyal destek ekibi talebinize yeni bir yanıt ekledi."
        : "Destek talebiniz başarıyla sonuçlandırıldı ve kapatıldı.";

  return baseTemplate({
    title: heading,
    preheader: `Talep #${params.ticketId} — ${params.subject}`,
    eyebrow: `Destek #${params.ticketId}`,
    tone,
    content: `
      <h1 class="gs-h1" style="margin:0 0 12px 0;font-size:24px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;line-height:1.25;">
        ${escapeHtml(heading)}
      </h1>
      <p class="gs-text" style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#475569;">
        Merhaba <strong class="gs-strong" style="color:#0F172A;">${escapeHtml(params.displayName || "Kullanıcı")}</strong>,
      </p>
      <p class="gs-text" style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#475569;">
        ${escapeHtml(intro)}
      </p>
      ${renderInfoCard(
        [
          { label: "Talep Numarası", value: `#${params.ticketId}` },
          { label: "Konu", value: params.subject },
          ...(params.category ? [{ label: "Kategori", value: params.category }] : []),
          {
            label: "Durum",
            value: params.mode === "created" ? "İnceleniyor" : params.mode === "replied" ? "Yanıtlandı" : "Çözümlendi ✓",
          },
        ],
        tone
      )}
      ${
        params.messagePreview
          ? `<div class="gs-quote" style="margin:20px 0;padding:16px 18px;background-color:#F4FAF7;border:1px solid #DCEAE3;border-left:3.5px solid ${TONE_PALETTES[tone].accent};border-radius:14px;font-size:14px;line-height:1.65;color:#14221D;">${escapeHtml(truncateText(params.messagePreview, 240))}</div>`
          : ""
      }
      ${renderCtaButton("Destek Talebini Görüntüle", "/support", tone)}
    `,
    footerNote: "Ek bilgi eklemek isterseniz Destek Merkezi üzerinden talebinize yanıt verebilirsiniz.",
  });
};

export const sendSupportTicketEmail = async (params: SupportTicketEmailParams) => {
  const html = buildSupportTicketEmailHtml(params);
  const text = `Genç Sosyal Destek (#${params.ticketId})\n\nMerhaba ${params.displayName},\nKonu: ${params.subject}\n${params.messagePreview ? `\nMesaj: ${truncateText(params.messagePreview, 180)}` : ""}\n\nTakip için: ${getAppBaseUrl()}/support`;

  await sendEmailSafely({
    to: params.to,
    subject: `Genç Sosyal Destek #${params.ticketId} — ${params.subject}`,
    html,
    text,
    devLogLabel: `DESTEK (${params.mode})`,
    devLogDetail: `#${params.ticketId}`,
  });
};

// Platform Broadcast / Newsletter Announcement Email
export interface PlatformAnnouncementEmailParams {
  to: string;
  displayName: string;
  title: string;
  message: string;
}

const buildPlatformAnnouncementHtml = (params: PlatformAnnouncementEmailParams) =>
  baseTemplate({
    title: params.title || "Genç Sosyal Duyurusu",
    preheader: truncateText(params.message, 110),
    eyebrow: "Topluluk Duyurusu",
    tone: "brand",
    showPreferencesLink: true,
    content: `
      <h1 class="gs-h1" style="margin:0 0 12px 0;font-size:24px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;line-height:1.25;">
        ${escapeHtml(params.title || "Genç Sosyal'den Yeni Duyuru")}
      </h1>
      <p class="gs-text" style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#475569;">
        Merhaba <strong class="gs-strong" style="color:#0F172A;">${escapeHtml(params.displayName || "Kullanıcı")}</strong>,
      </p>
      <div class="gs-soft-card" style="padding:22px 24px;background-color:#F4FAF7;border:1px solid #DCEAE3;border-radius:20px;font-size:15px;line-height:1.72;color:#14221D;white-space:pre-line;">
        ${escapeHtml(params.message)}
      </div>
      ${renderCtaButton("Genç Sosyal'de Keşfet", "/", "brand")}
    `,
    footerNote: "Topluluk duyuruları ve bülten e-postalarını Bildirim Tercihleri sayfasından dilediğin zaman kapatabilirsin.",
  });

export const sendPlatformAnnouncementEmail = async (params: PlatformAnnouncementEmailParams) => {
  const html = buildPlatformAnnouncementHtml(params);
  const text = `${params.title || "Genç Sosyal Duyurusu"}\n\nMerhaba ${params.displayName},\n\n${params.message}\n\n${getAppBaseUrl()}`;

  await sendEmailSafely({
    to: params.to,
    subject: `Genç Sosyal — ${params.title || "Yeni Topluluk Duyurusu"}`,
    html,
    text,
    devLogLabel: "PLATFORM DUYURUSU",
  });
};

// Emergency Security / Cyber Incident Alert Email (Mandatory Safety Notice)
export type EmergencyAlertSeverity = "CRITICAL" | "HIGH" | "ELEVATED";
export type EmergencyAlertCategory =
  | "CYBER_ATTACK"
  | "DATA_SECURITY"
  | "PHISHING"
  | "SERVICE_OUTAGE"
  | "MAINTENANCE"
  | "OTHER";

export interface EmergencySecurityAlertEmailParams {
  to: string;
  displayName: string;
  incidentCode: string;
  title: string;
  message: string;
  recommendedAction?: string | null;
  severity: EmergencyAlertSeverity;
  category: EmergencyAlertCategory;
  actionLabel?: string | null;
  actionUrl?: string | null;
  issuedAt?: Date;
  throwOnUnconfigured?: boolean;
  throwOnError?: boolean;
}

const EMERGENCY_SEVERITY_META: Record<
  EmergencyAlertSeverity,
  { label: string; eyebrow: string; subjectPrefix: string; tone: EmailTone }
> = {
  CRITICAL: {
    label: "Kritik Seviye",
    eyebrow: "Acil Güvenlik Uyarısı",
    subjectPrefix: "[ACİL GÜVENLİK UYARISI]",
    tone: "rose",
  },
  HIGH: {
    label: "Yüksek Öncelik",
    eyebrow: "Önemli Güvenlik Bildirimi",
    subjectPrefix: "[ÖNEMLİ GÜVENLİK UYARISI]",
    tone: "amber",
  },
  ELEVATED: {
    label: "Bilgilendirme",
    eyebrow: "Sistem & Güvenlik Duyurusu",
    subjectPrefix: "[GÜVENLİK BİLGİLENDİRMESİ]",
    tone: "slate",
  },
};

const EMERGENCY_CATEGORY_LABELS: Record<EmergencyAlertCategory, string> = {
  CYBER_ATTACK: "Siber Saldırı / Güvenlik Olayı",
  DATA_SECURITY: "Hesap & Veri Güvenliği",
  PHISHING: "Oltalama (Phishing) Uyarısı",
  SERVICE_OUTAGE: "Acil Hizmet Kesintisi",
  MAINTENANCE: "Acil Güvenlik Bakımı",
  OTHER: "Acil Platform Bildirimi",
};

export const buildEmergencyAlertEmailHtml = (params: EmergencySecurityAlertEmailParams): string => {
  const sevMeta = EMERGENCY_SEVERITY_META[params.severity] || EMERGENCY_SEVERITY_META.CRITICAL;
  const catLabel = EMERGENCY_CATEGORY_LABELS[params.category] || EMERGENCY_CATEGORY_LABELS.OTHER;
  const palette = TONE_PALETTES[sevMeta.tone];
  const issuedStr = (params.issuedAt || new Date()).toLocaleString("tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const actionSteps = (params.recommendedAction || "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);

  const stepsHtml =
    actionSteps.length > 0
      ? `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="gs-soft-card" style="background-color:${palette.softBg};border:1px solid ${palette.softBorder};border-radius:18px;margin:20px 0;">
          <tr>
            <td style="padding:20px 22px;">
              <div style="font-size:12px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:${palette.badgeText};margin:0 0 14px 0;">
                Önerilen Güvenlik Adımları
              </div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                ${actionSteps
                  .map(
                    (step, i) => `
                  <tr>
                    <td style="padding:${i === 0 ? "0 12px 10px 0" : i === actionSteps.length - 1 ? "0 12px 0 0" : "0 12px 10px 0"};vertical-align:top;width:32px;">
                      <div style="width:24px;height:24px;border-radius:8px;background-color:${palette.badgeBg};border:1px solid ${palette.badgeBorder};color:${palette.badgeText};font-size:11px;font-weight:800;line-height:22px;text-align:center;">${String(i + 1).padStart(2, "0")}</div>
                    </td>
                    <td class="gs-strong" style="padding:${i === 0 ? "1px 0 10px 0" : i === actionSteps.length - 1 ? "1px 0 0 0" : "1px 0 10px 0"};font-size:14px;line-height:1.58;color:#0C1311;vertical-align:top;">
                      ${escapeHtml(step)}
                    </td>
                  </tr>
                `
                  )
                  .join("")}
              </table>
            </td>
          </tr>
        </table>
      `
      : "";

  const ctaHref = params.actionUrl && params.actionUrl.trim() ? params.actionUrl.trim() : "/settings?tab=security";
  const ctaLabel =
    params.actionLabel && params.actionLabel.trim() ? params.actionLabel.trim() : "Güvenlik Ayarlarını Kontrol Et";

  return baseTemplate({
    title: params.title,
    preheader: `${sevMeta.eyebrow}: ${truncateText(params.message, 110)}`,
    eyebrow: `${sevMeta.eyebrow} · ${params.incidentCode}`,
    tone: sevMeta.tone,
    showPreferencesLink: false,
    content: `
      <h1 class="gs-h1" style="margin:0 0 12px 0;font-size:24px;font-weight:800;letter-spacing:-0.03em;color:#0F172A;line-height:1.25;">
        ${escapeHtml(params.title)}
      </h1>
      <p class="gs-text" style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#475569;">
        Merhaba <strong class="gs-strong" style="color:#0F172A;">${escapeHtml(params.displayName || "Değerli Üyemiz")}</strong>,
      </p>
      ${renderInfoCard(
        [
          { label: "Olay Referans Kodu", value: params.incidentCode },
          { label: "Kategori", value: catLabel },
          { label: "Öncelik Seviyesi", value: sevMeta.label },
          { label: "Bildirim Zamanı", value: issuedStr },
        ],
        sevMeta.tone
      )}
      <div class="gs-soft-card" style="padding:22px 24px;background-color:#FFFFFF;border:1px solid #DCEAE3;border-radius:18px;font-size:15px;line-height:1.72;color:#14221D;white-space:pre-line;margin:18px 0;">
        ${escapeHtml(params.message)}
      </div>
      ${stepsHtml}
      ${renderCtaButton(ctaLabel, ctaHref, sevMeta.tone)}
      <p class="gs-muted" style="margin:12px 0 0 0;font-size:12.5px;line-height:1.6;color:#64748B;">
        <strong>Önemli Hatırlatma:</strong> Genç Sosyal ekibi hiçbir zaman sizden şifrenizi, tek kullanımlık doğrulama kodunuzu veya kart bilgilerinizi e-posta ya da mesaj yoluyla talep etmez.
      </p>
    `,
    footerNote:
      "Bu e-posta, Genç Sosyal hesap ve platform güvenliğini korumak amacıyla gönderilen zorunlu acil durum bilgilendirmesidir.",
  });
};

export const sendEmergencySecurityAlertEmail = async (
  params: EmergencySecurityAlertEmailParams
): Promise<{ sent: boolean }> => {
  const sevMeta = EMERGENCY_SEVERITY_META[params.severity] || EMERGENCY_SEVERITY_META.CRITICAL;
  const html = buildEmergencyAlertEmailHtml(params);
  const actionUrl = safeUrl(
    params.actionUrl && params.actionUrl.trim() ? params.actionUrl.trim() : "/settings?tab=security"
  );
  const text = [
    `${sevMeta.subjectPrefix} ${params.title}`,
    `Referans Kodu: ${params.incidentCode}`,
    "",
    `Merhaba ${params.displayName || "Değerli Üyemiz"},`,
    "",
    params.message,
    params.recommendedAction ? `\nÖnerilen Güvenlik Adımları:\n${params.recommendedAction}` : "",
    `\nGüvenlik Merkezi: ${actionUrl}`,
    "\nGenç Sosyal ekibi sizden hiçbir zaman şifrenizi veya doğrulama kodunuzu istemez.",
  ]
    .filter(Boolean)
    .join("\n");

  return sendEmailSafely({
    to: params.to,
    subject: `${sevMeta.subjectPrefix} Genç Sosyal — ${params.title}`,
    html,
    text,
    devLogLabel: `ACİL GÜVENLİK (${params.incidentCode})`,
    devLogDetail: params.severity,
    throwOnUnconfigured: params.throwOnUnconfigured,
    throwOnError: params.throwOnError,
  });
};

// ============================================================================
// 3. PREFERENCE-AWARE RECIPIENT HELPER
// ============================================================================

export type PreferenceCategory =
  | "likes"
  | "comments"
  | "mentions"
  | "follows"
  | "messages"
  | "newsletters"
  | "general";

export const getEmailRecipientIfAllowed = async (
  recipientId: number,
  category: PreferenceCategory
): Promise<{ email: string; displayName: string; username: string } | null> => {
  try {
    const [recipient] = await db
      .select({
        email: users.email,
        username: users.username,
        isActive: users.isActive,
        displayName: profiles.displayName,
        emailEnabled: notificationPreferences.emailEnabled,
        likes: notificationPreferences.likes,
        comments: notificationPreferences.comments,
        mentions: notificationPreferences.mentions,
        follows: notificationPreferences.follows,
        messages: notificationPreferences.messages,
        newsletters: notificationPreferences.newsletters,
      })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .leftJoin(notificationPreferences, eq(users.id, notificationPreferences.userId))
      .where(eq(users.id, recipientId))
      .limit(1);

    if (!recipient || !recipient.email || !recipient.isActive) {
      return null;
    }

    // Default values mirror SettingsNotifications & notifications.ts
    const emailEnabled = recipient.emailEnabled ?? true;
    if (!emailEnabled) return null;

    if (category === "likes" && !(recipient.likes ?? true)) return null;
    if (category === "comments" && !(recipient.comments ?? true)) return null;
    if (category === "mentions" && !(recipient.mentions ?? true)) return null;
    if (category === "follows" && !(recipient.follows ?? true)) return null;
    if (category === "messages" && !(recipient.messages ?? true)) return null;
    if (category === "newsletters" && !(recipient.newsletters ?? false)) return null;

    return {
      email: recipient.email,
      displayName: recipient.displayName || recipient.username,
      username: recipient.username,
    };
  } catch (err) {
    console.warn("[Mailer] Kullanıcı bildirim tercihi okunamadı:", err);
    return null;
  }
};

export const checkSocialEmailThrottle = (recipientId: number, categoryKey: string, cooldownMs = 120_000): boolean => {
  return shouldThrottleEmail(`social:${recipientId}:${categoryKey}`, cooldownMs);
};

// ============================================================================
// 4. ADMIN TEMPLATE GALLERY & LIVE PREVIEW CATALOG
// ============================================================================

export interface EmailTemplateDescriptor {
  id: string;
  name: string;
  category: "Güvenlik & Hesap" | "Sosyal Bildirimler" | "Topluluk & Quiz";
  description: string;
  subject: string;
  isNew?: boolean;
}

export const EMAIL_TEMPLATE_CATALOG: EmailTemplateDescriptor[] = [
  {
    id: "welcome",
    name: "Hoş Geldin E-postası",
    category: "Güvenlik & Hesap",
    description: "Yeni kayıt olan üyelere gönderilen ilk karşılama ve başlangıç rehberi.",
    subject: "Genç Sosyal'e Hoş Geldin, Zeynep!",
    isNew: true,
  },
  {
    id: "otp",
    name: "6 Haneli OTP Doğrulama",
    category: "Güvenlik & Hesap",
    description: "Kayıt ve e-posta onayında gönderilen tek kullanımlık doğrulama kodu.",
    subject: "482916 — Genç Sosyal Doğrulama Kodunuz",
  },
  {
    id: "password_reset",
    name: "Şifre Sıfırlama",
    category: "Güvenlik & Hesap",
    description: "15 dakika geçerli güvenli şifre yenileme bağlantısı.",
    subject: "Genç Sosyal — Şifre Sıfırlama Talebi",
  },
  {
    id: "security_alert",
    name: "Güvenlik & Yeni Giriş Uyarısı",
    category: "Güvenlik & Hesap",
    description: "Yeni cihaz, IP adresi veya şifre değişikliklerinde giden güvenlik bildirimi.",
    subject: "Genç Sosyal — Güvenlik Bildirimi",
  },
  {
    id: "emergency_alert",
    name: "Acil Durum & Siber Saldırı Uyarısı",
    category: "Güvenlik & Hesap",
    description: "Siber saldırı, oltalama veya kritik platform güvenlik olaylarında tüm üyelere gönderilen resmi uyarı.",
    subject: "[ACİL GÜVENLİK UYARISI] Genç Sosyal — Olağan Dışı Güvenlik Uyarısı",
    isNew: true,
  },
  {
    id: "verification_approved",
    name: "Mavi Tik Onay Bildirimi",
    category: "Güvenlik & Hesap",
    description: "Onaylı hesap başvurusu kabul edildiğinde gönderilen tebrik maili.",
    subject: "Genç Sosyal — Doğrulama Başvurunuz Onaylandı",
  },
  {
    id: "social_follow",
    name: "Yeni Takipçi Bildirimi",
    category: "Sosyal Bildirimler",
    description: "Biri kullanıcıyı takip ettiğinde veya takip isteği gönderdiğinde gider.",
    subject: "Genç Sosyal — Kerem Kaya (@keremkaya) seni takip etmeye başladı",
    isNew: true,
  },
  {
    id: "social_comment",
    name: "Yeni Yorum & Bahsedilme",
    category: "Sosyal Bildirimler",
    description: "Gönderiye yorum yapıldığında, yanıt verildiğinde veya @etiketleme olduğunda gider.",
    subject: "Genç Sosyal — Elif Demir gönderine yorum yaptı",
    isNew: true,
  },
  {
    id: "social_like",
    name: "Beğeni & Yeniden Paylaşım",
    category: "Sosyal Bildirimler",
    description: "Gönderiler beğeni veya repost aldığında (anti-spam korumalı) gönderilir.",
    subject: "Genç Sosyal — Arda Yılmaz paylaşımını beğendi",
    isNew: true,
  },
  {
    id: "new_message",
    name: "Yeni Direkt Mesaj",
    category: "Sosyal Bildirimler",
    description: "Özel mesaj geldiğinde önizleme kartıyla birlikte gönderilir.",
    subject: "Selin Aksoy sana yeni bir mesaj gönderdi — Genç Sosyal",
    isNew: true,
  },
  {
    id: "quiz_invite",
    name: "Genç Quiz Oda Daveti",
    category: "Topluluk & Quiz",
    description: "Bir arkadaş canlı Genç Quiz odasına davet ettiğinde oda koduyla birlikte gider.",
    subject: "Mert Öztürk seni Genç Quiz'e davet etti! (QZ84K2)",
    isNew: true,
  },
  {
    id: "support_ticket",
    name: "Destek Talebi Bildirimi",
    category: "Topluluk & Quiz",
    description: "Destek talebi oluşturulduğunda veya yanıtlandığında gönderilen takip maili.",
    subject: "Genç Sosyal Destek #1042 — Profil tema ayarları hakkında",
    isNew: true,
  },
  {
    id: "account_moderation",
    name: "Hesap Durumu / İtiraz Sonucu",
    category: "Güvenlik & Hesap",
    description: "Askıya alma, aktif etme ve itiraz sonuçları için resmi bilgilendirme.",
    subject: "Genç Sosyal — İtirazınız Onaylandı",
    isNew: true,
  },
  {
    id: "announcement",
    name: "Topluluk Duyuru Bülteni",
    category: "Topluluk & Quiz",
    description: "Admin panelinden bülten izni olan üyelere gönderilen platform duyurusu.",
    subject: "Genç Sosyal — Yeni Genç Quiz Sezonu Başladı!",
    isNew: true,
  },
  {
    id: "smtp_test",
    name: "SMTP Bağlantı Testi",
    category: "Güvenlik & Hesap",
    description: "Admin panelinden SMTP yapılandırmasını doğrulamak için kullanılan test şablonu.",
    subject: "Genç Sosyal — SMTP Bağlantı Testi Başarılı",
  },
];

export const renderEmailTemplatePreview = async (
  templateId: string
): Promise<{ descriptor: EmailTemplateDescriptor; html: string; text: string }> => {
  const descriptor =
    EMAIL_TEMPLATE_CATALOG.find((t) => t.id === templateId) || EMAIL_TEMPLATE_CATALOG[0];
  const appUrl = getAppBaseUrl();

  switch (descriptor.id) {
    case "welcome":
      return {
        descriptor,
        html: buildWelcomeEmailHtml("Zeynep Aydın", "zeynep"),
        text: "Genç Sosyal'e Hoş Geldin Zeynep!",
      };
    case "otp":
      return {
        descriptor,
        html: buildOtpEmailHtml("Zeynep Aydın", "482916"),
        text: "Genç Sosyal Doğrulama Kodunuz: 482916",
      };
    case "password_reset":
      return {
        descriptor,
        html: buildPasswordResetHtml("Zeynep Aydın", `${appUrl}/reset-password?token=ornek-guvenli-token`),
        text: "Genç Sosyal şifre sıfırlama bağlantınız.",
      };
    case "security_alert":
      return {
        descriptor,
        html: buildSecurityAlertHtml(
          "Zeynep Aydın",
          "Yeni Cihazdan Giriş Yapıldı",
          new Date().toLocaleString("tr-TR"),
          "MacBook Pro",
          "macOS 15",
          "Chrome 134",
          "88.241.12.45"
        ),
        text: "Genç Sosyal Güvenlik Bildirimi",
      };
    case "emergency_alert":
      return {
        descriptor,
        html: buildEmergencyAlertEmailHtml({
          to: "ornek@gencsosyal.com",
          displayName: "Zeynep Aydın",
          incidentCode: "GS-SEC-2026-ORNEK",
          title: "Olağan Dışı Güvenlik Aktivitesi ve Önlem Uyarısı",
          message:
            "Platformumuzda tespit edilen şüpheli trafik nedeniyle ek güvenlik katmanları devreye alınmıştır. Hesabınızın güvenliği için aktif oturumlarınızı kontrol etmenizi öneririz.",
          recommendedAction:
            "Ayarlar > Güvenlik & Oturumlar bölümünden tanımadığınız cihazları sonlandırın.\nGüçlü ve benzersiz bir şifre kullandığınızdan emin olun.\nResmi olmayan bağlantılara şifrenizi girmeyin.",
          severity: "CRITICAL",
          category: "CYBER_ATTACK",
          actionLabel: "Güvenlik Ayarlarını Kontrol Et",
          actionUrl: "/settings?tab=security",
        }),
        text: "[ACİL GÜVENLİK UYARISI] Genç Sosyal güvenlik bildirimi.",
      };
    case "verification_approved":
      return {
        descriptor,
        html: buildVerificationStatusHtml("Zeynep Aydın", "approved"),
        text: "Tebrikler, Mavi Tik başvurunuz onaylandı!",
      };
    case "social_follow":
      return {
        descriptor,
        html: buildSocialNotificationHtml({
          to: "ornek@gencsosyal.com",
          recipientName: "Zeynep",
          type: "follow",
          actorName: "Kerem Kaya",
          actorUsername: "keremkaya",
          snippet: "Tasarım ve yazılım projelerini ilgiyle takip ediyorum!",
        }),
        text: "Kerem Kaya seni takip etmeye başladı.",
      };
    case "social_comment":
      return {
        descriptor,
        html: buildSocialNotificationHtml({
          to: "ornek@gencsosyal.com",
          recipientName: "Zeynep",
          type: "comment",
          actorName: "Elif Demir",
          actorUsername: "elifdemir",
          snippet: "Yeni profil tasarımın harika olmuş! Özellikle arka plan ve renk geçişi çok şık duruyor.",
          ctaPath: "/notifications",
        }),
        text: "Elif Demir gönderine yorum yaptı.",
      };
    case "social_like":
      return {
        descriptor,
        html: buildSocialNotificationHtml({
          to: "ornek@gencsosyal.com",
          recipientName: "Zeynep",
          type: "like",
          actorName: "Arda Yılmaz",
          actorUsername: "ardayilmaz",
          snippet: "Bugün Genç Quiz'de 10/10 seri yaptım, yeni tasarım müthiş akıcı!",
          ctaPath: "/notifications",
        }),
        text: "Arda Yılmaz paylaşımını beğendi.",
      };
    case "new_message":
      return {
        descriptor,
        html: buildNewMessageEmailHtml({
          to: "ornek@gencsosyal.com",
          recipientName: "Zeynep",
          senderName: "Selin Aksoy",
          senderUsername: "selinaksoy",
          messagePreview: "Selam! Bu akşamki Genç Quiz turnuvası için aynı odada buluşalım mı?",
          conversationId: 12,
        }),
        text: "Selin Aksoy sana yeni bir mesaj gönderdi.",
      };
    case "quiz_invite":
      return {
        descriptor,
        html: buildQuizInviteEmailHtml({
          to: "ornek@gencsosyal.com",
          recipientName: "Zeynep",
          senderName: "Mert Öztürk",
          senderUsername: "mertozturk",
          roomTitle: "Teknoloji & Genel Kültür Maratonu",
          roomCode: "QZ84K2",
        }),
        text: "Mert Öztürk seni Genç Quiz odasına davet etti (QZ84K2).",
      };
    case "support_ticket":
      return {
        descriptor,
        html: buildSupportTicketEmailHtml({
          to: "ornek@gencsosyal.com",
          displayName: "Zeynep Aydın",
          ticketId: 1042,
          subject: "Profil tema ayarları hakkında",
          category: "Hesap & Profil",
          mode: "replied",
          messagePreview:
            "Merhaba Zeynep, profil kişiselleştirme merkezinden arka plan ve vurgu rengini kaydedip anında tüm ziyaretçilerle paylaşabilirsin.",
        }),
        text: "Destek talebiniz #1042 yanıtlandı.",
      };
    case "account_moderation":
      return {
        descriptor,
        html: buildAccountModerationHtml({
          to: "ornek@gencsosyal.com",
          displayName: "Zeynep Aydın",
          action: "appeal_approved",
          adminNote: "İtirazınız incelendi ve hesabınızdaki tüm kısıtlamalar kaldırıldı.",
        }),
        text: "İtirazınız onaylandı ve hesabınız aktif edildi.",
      };
    case "announcement":
      return {
        descriptor,
        html: buildPlatformAnnouncementHtml({
          to: "ornek@gencsosyal.com",
          displayName: "Zeynep",
          title: "Yeni Genç Quiz Sezonu ve Profil Temaları Yayında!",
          message:
            "Merhaba Genç Sosyal ailesi!\n\nYepyeni Profil Kişiselleştirme Merkezi ve baştan tasarlanan Genç Quiz deneyimi artık yayında. Profilini dilediğin gibi tasarla, arkadaşlarınla canlı bilgi yarışmalarına katıl ve haftalık liderlik tablosunda yerini al!",
        }),
        text: "Yeni Genç Quiz Sezonu Yayında!",
      };
    case "smtp_test":
    default: {
      const config = await getSmtpConfig();
      return {
        descriptor,
        html: buildSmtpTestHtml(config),
        text: "Genç Sosyal SMTP Testi başarılı.",
      };
    }
  }
};

export const sendPreviewTemplateTestEmail = async (to: string, templateId?: string) => {
  if (!templateId || templateId === "smtp_test") {
    return sendSmtpTestEmail(to);
  }
  const { descriptor, html, text } = await renderEmailTemplatePreview(templateId);
  await sendEmailSafely({
    to,
    subject: `[Önizleme] ${descriptor.subject}`,
    html,
    text,
    devLogLabel: `ŞABLON TEST (${descriptor.id})`,
    throwOnUnconfigured: true,
    throwOnError: true,
  });
};
