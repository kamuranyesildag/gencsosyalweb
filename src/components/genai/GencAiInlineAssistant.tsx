import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Link } from "react-router";
import {
  AlertCircle,
  Check,
  Hash,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import { cn } from "../../lib/utils";
import {
  getHuwenModelMeta,
  requestGenAiAssist,
  type GenAiApiError,
  type GenAiAssistAction,
  type GenAiAssistRequest,
  type GenAiAssistResult,
  type GenAiAssistTone,
  type GenAiModelProfile,
  type GenAiRewriteMode,
} from "../../lib/genaiApi";
import { useGenAiAvailability } from "../../hooks/useGenAiAvailability";
import { GencAiBrandMark } from "./GencAiBrandMark";

export type GencAiInlineContext = "post" | "story" | "bio";

export interface GencAiInlineAssistantProps {
  open: boolean;
  onClose: () => void;
  context: GencAiInlineContext;
  currentText: string;
  maxLength?: number;
  initialPromptHint?: string;
  onApplyText: (text: string) => void;
  onAppendText?: (text: string) => void;
  onApplyHashtags?: (hashtags: string[]) => void;
}

const TONE_OPTIONS: Array<{ id: GenAiAssistTone; label: string }> = [
  { id: "samimi", label: "Samimi" },
  { id: "mizahi", label: "Mizahi" },
  { id: "bilgilendirici", label: "Bilgilendirici" },
  { id: "duyuru", label: "Duyuru" },
  { id: "profesyonel", label: "Profesyonel" },
];

const REWRITE_QUICK_ACTIONS: Array<{
  id: string;
  label: string;
  action: GenAiAssistAction;
  rewriteMode?: GenAiRewriteMode;
}> = [
  { id: "fix_grammar", label: "İmlayı Düzelt", action: "rewrite_post", rewriteMode: "fix_grammar" },
  { id: "improve", label: "Daha Akıcı Yap", action: "rewrite_post", rewriteMode: "improve" },
  { id: "make_funny", label: "Mizahi Yap", action: "rewrite_post", rewriteMode: "make_funny" },
  { id: "shorten", label: "Kısalt", action: "rewrite_post", rewriteMode: "shorten" },
  { id: "suggest_hashtags", label: "Etiket (#) Öner", action: "suggest_hashtags" },
];

const CONTEXT_COPY: Record<
  GencAiInlineContext,
  {
    title: string;
    subtitle: string;
    placeholder: string;
    primaryCta: string;
  }
> = {
  post: {
    title: "Genç AI ile Yaz",
    subtitle: "Gönderi metnini saniyeler içinde oluştur veya geliştir",
    placeholder: "Örn. Bitlis'te akşam yürüyüşü ve kahve, yeni proje fikrim...",
    primaryCta: "Metin Üret",
  },
  story: {
    title: "AI Söz & Başlık Öner",
    subtitle: "Hikâyen için 1–2 satırlık akıcı ve dikkat çekici söz üret",
    placeholder: "Örn. Gün batımı, kampüs kahvesi, sınav sonrası rahatlama...",
    primaryCta: "Söz / Başlık Öner",
  },
  bio: {
    title: "AI ile Biyo Yaz",
    subtitle: "İlgi alanlarına uygun özlü ve doğal profil biyografisi oluştur",
    placeholder: "Örn. Yazılım öğrencisi, fotoğrafçılık, teknoloji ve kahve tutkunu...",
    primaryCta: "Biyografi Üret",
  },
};

export interface GencAiTriggerButtonProps {
  onClick: () => void;
  label?: string;
  variant?: "default" | "compact" | "glass";
  className?: string;
  title?: string;
  disabled?: boolean;
}

export function GencAiTriggerButton({
  onClick,
  label = "Genç AI ile Yaz",
  variant = "default",
  className,
  title,
  disabled,
}: GencAiTriggerButtonProps) {
  const { isVisible } = useGenAiAvailability();
  if (!isVisible) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title || `${label} (Huwen 1.1 / 1.9)`}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 font-semibold transition-all select-none active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none",
        variant === "default" &&
          "h-9 px-3 rounded-xl text-[12.5px] bg-[var(--md-sys-color-primary)]/10 text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-primary)]/20 hover:bg-[var(--md-sys-color-primary)]/16",
        variant === "compact" &&
          "h-8 px-2.5 rounded-lg text-[12px] bg-[var(--md-sys-color-primary)]/10 text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-primary)]/20 hover:bg-[var(--md-sys-color-primary)]/16",
        variant === "glass" &&
          "h-9 px-3 rounded-full text-[12px] bg-blue-600/85 hover:bg-blue-500 text-white border border-white/25 backdrop-blur-md shadow-sm",
        className
      )}
    >
      <Sparkles className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  );
}

export function GencAiInlineAssistant({
  open,
  onClose,
  context,
  currentText,
  maxLength,
  initialPromptHint,
  onApplyText,
  onAppendText,
  onApplyHashtags,
}: GencAiInlineAssistantProps) {
  const prefersReducedMotion = useReducedMotion();
  const availability = useGenAiAvailability();

  const [postMode, setPostMode] = useState<"generate" | "rewrite">("generate");
  const [promptInput, setPromptInput] = useState("");
  const [tone, setTone] = useState<GenAiAssistTone>("samimi");
  const [modelProfile, setModelProfile] = useState<GenAiModelProfile>("huwen-1.1");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<GenAiAssistResult | null>(null);
  const [selectedHashtags, setSelectedHashtags] = useState<string[]>([]);
  const [lastRequest, setLastRequest] = useState<GenAiAssistRequest | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  // Sync defaults when opening
  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      setLoading(false);
      return;
    }

    setErrorMsg(null);
    if (context === "post") {
      setPostMode(currentText.trim().length >= 8 ? "rewrite" : "generate");
    }
    if (context === "bio" && !promptInput.trim() && initialPromptHint?.trim()) {
      setPromptInput(initialPromptHint.trim());
    }
    if (!availability.huwen11Available && availability.huwen19Available) {
      setModelProfile("huwen-1.9");
    }
  }, [open, context]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const copy = CONTEXT_COPY[context];
  const toneList = useMemo(() => {
    if (context === "bio") {
      return TONE_OPTIONS.filter((t) => t.id !== "duyuru");
    }
    return TONE_OPTIONS;
  }, [context]);

  const executeAssist = async (payload: GenAiAssistRequest) => {
    if (availability.config && !availability.isOperational) {
      setErrorMsg(
        availability.maintenanceMessage ||
          "Genç AI şu anda geçici olarak bakım modunda. Lütfen daha sonra tekrar dene."
      );
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setErrorMsg(null);
    setLastRequest(payload);

    try {
      const response = await requestGenAiAssist(payload, controller.signal);
      setResult(response);
      setSelectedHashtags(response.hashtags || []);
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === "AbortError") {
        return;
      }
      const apiErr = err as GenAiApiError;
      setErrorMsg(
        apiErr?.message ||
          "Metin üretilirken bir sorun oluştu. Lütfen tekrar dene."
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setLoading(false);
    }
  };

  const handleCancelGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
  };

  const handleGeneratePrimary = () => {
    const cleanPrompt = promptInput.trim();
    const cleanCurrent = currentText.trim();

    if (context === "post") {
      if (!cleanPrompt && !cleanCurrent) {
        setErrorMsg("Lütfen kısa bir konu veya fikir yaz.");
        return;
      }
      executeAssist({
        action: "generate_post",
        prompt: cleanPrompt || cleanCurrent,
        tone,
        modelProfile,
      });
      return;
    }

    if (context === "story") {
      executeAssist({
        action: "story_caption",
        prompt: cleanPrompt || cleanCurrent || "Günlük anı paylaşımı için kısa, estetik bir söz",
        currentText: cleanCurrent || undefined,
        tone,
        modelProfile,
      });
      return;
    }

    if (context === "bio") {
      if (!cleanPrompt && !cleanCurrent) {
        setErrorMsg("İlgi alanların, bölümün veya kendinle ilgili birkaç kelime yaz.");
        return;
      }
      executeAssist({
        action: "generate_bio",
        prompt: cleanPrompt || undefined,
        currentText: cleanCurrent || undefined,
        tone,
        modelProfile,
      });
    }
  };

  const handleQuickRewrite = (
    action: GenAiAssistAction,
    rewriteMode?: GenAiRewriteMode
  ) => {
    const sourceText = currentText.trim() || promptInput.trim();
    if (!sourceText) {
      setErrorMsg("Düzenlemek için önce gönderi alanına biraz metin yaz.");
      return;
    }

    executeAssist({
      action,
      currentText: sourceText,
      prompt: promptInput.trim() || undefined,
      tone,
      rewriteMode,
      modelProfile,
    });
  };

  const toggleHashtag = (tag: string) => {
    setSelectedHashtags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const composeFinalText = (includeTagsInText: boolean): string => {
    if (!result) return "";
    let out = result.text.trim();
    if (includeTagsInText && selectedHashtags.length > 0) {
      const missing = selectedHashtags.filter(
        (tag) => !out.toLowerCase().includes(tag.toLowerCase())
      );
      if (missing.length > 0) {
        out = out ? `${out}\n\n${missing.join(" ")}` : missing.join(" ");
      }
    }
    if (maxLength && out.length > maxLength) {
      out = out.slice(0, maxLength).trimEnd();
    }
    return out;
  };

  const isHashtagOnlyResult =
    lastRequest?.action === "suggest_hashtags" &&
    (!result?.text?.trim() || (result?.hashtags?.length || 0) > 0);

  const handleApplyPrimary = () => {
    if (!result) return;

    if (isHashtagOnlyResult && selectedHashtags.length > 0) {
      if (onApplyHashtags) {
        onApplyHashtags(selectedHashtags);
      } else {
        const tagLine = selectedHashtags.join(" ");
        if (onAppendText) {
          onAppendText(tagLine);
        } else {
          const merged = currentText.trim()
            ? `${currentText.trim()}\n\n${tagLine}`
            : tagLine;
          onApplyText(maxLength ? merged.slice(0, maxLength) : merged);
        }
      }
      onClose();
      return;
    }

    if (onApplyHashtags && selectedHashtags.length > 0) {
      onApplyHashtags(selectedHashtags);
      onApplyText(composeFinalText(false));
    } else {
      onApplyText(composeFinalText(context === "post"));
    }
    onClose();
  };

  const handleAppend = () => {
    if (!result || !onAppendText) return;
    if (onApplyHashtags && selectedHashtags.length > 0) {
      onApplyHashtags(selectedHashtags);
      onAppendText(composeFinalText(false));
    } else {
      onAppendText(composeFinalText(context === "post"));
    }
    onClose();
  };

  const activeModelMeta = getHuwenModelMeta(modelProfile);
  const serviceUnavailable = Boolean(availability.config && !availability.isOperational);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[10050] flex items-end md:items-center justify-center md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={copy.title}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.08 : 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-sm"
          />

          {/* Responsive Surface: Mobile BottomSheet + Desktop Modal */}
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0.92, y: "100%", scale: 0.99 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0.7, y: "100%", scale: 0.99 }
            }
            transition={{
              type: "spring",
              damping: 32,
              stiffness: 360,
              mass: 0.85,
            }}
            className="relative z-10 w-full max-w-[540px] max-h-[88dvh] flex flex-col bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] rounded-t-[26px] md:rounded-[26px] border-t md:border border-[var(--md-sys-color-outline-variant)]/55 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Drag Handle */}
            <div className="flex justify-center pt-2.5 pb-1 md:hidden shrink-0">
              <div className="w-10 h-1 rounded-full bg-[var(--md-sys-color-on-surface-variant)]/25" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-2 md:pt-4 pb-3 border-b border-[var(--md-sys-color-outline-variant)]/40 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <GencAiBrandMark size="sm" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-[15px] font-bold tracking-tight truncate">
                      {copy.title}
                    </h2>
                    <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md bg-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-primary)] shrink-0">
                      {activeModelMeta.name}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                    {copy.subtitle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Asistanı kapat"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
              {/* Huwen 1.1 / Huwen 1.9 Quick Switcher */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                  Model Seçimi
                </span>
                <div
                  className="inline-flex items-center p-1 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/45"
                  role="radiogroup"
                  aria-label="Huwen model seçimi"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={modelProfile === "huwen-1.1"}
                    disabled={!availability.huwen11Available}
                    onClick={() => setModelProfile("huwen-1.1")}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-semibold transition-all min-h-[34px] disabled:opacity-40",
                      modelProfile === "huwen-1.1"
                        ? "bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-primary)] shadow-xs ring-1 ring-[var(--md-sys-color-outline-variant)]/40"
                        : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                    )}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Huwen 1.1</span>
                    <span className="text-[10px] opacity-75 hidden sm:inline">Hızlı</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={modelProfile === "huwen-1.9"}
                    disabled={!availability.huwen19Available}
                    onClick={() => setModelProfile("huwen-1.9")}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-semibold transition-all min-h-[34px] disabled:opacity-40",
                      modelProfile === "huwen-1.9"
                        ? "bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-primary)] shadow-xs ring-1 ring-[var(--md-sys-color-outline-variant)]/40"
                        : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                    )}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Huwen 1.9</span>
                    <span className="text-[10px] opacity-75 hidden sm:inline">Derin</span>
                  </button>
                </div>
              </div>

              {/* Maintenance / Unconfigured Notice */}
              {serviceUnavailable && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                  <div className="min-w-0 text-[13px] space-y-1">
                    <p className="font-semibold text-[var(--md-sys-color-on-surface)]">
                      Genç AI şu anda geçici olarak kullanım dışı
                    </p>
                    <p className="text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                      {availability.maintenanceMessage ||
                        "Servis bakım modunda veya model bağlantısı yapılandırılıyor. Kısa süre sonra tekrar deneyebilirsin."}
                    </p>
                  </div>
                </div>
              )}

              {/* Post Mode Switcher (Sıfırdan Yaz / Mevcut Metni Düzenle) */}
              {context === "post" && (
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/45">
                  <button
                    type="button"
                    onClick={() => setPostMode("generate")}
                    className={cn(
                      "min-h-[40px] rounded-xl text-[13px] font-semibold transition-all flex items-center justify-center gap-1.5",
                      postMode === "generate"
                        ? "bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] shadow-xs ring-1 ring-[var(--md-sys-color-outline-variant)]/45"
                        : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                    )}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Sıfırdan Yaz</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPostMode("rewrite")}
                    className={cn(
                      "min-h-[40px] rounded-xl text-[13px] font-semibold transition-all flex items-center justify-center gap-1.5",
                      postMode === "rewrite"
                        ? "bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] shadow-xs ring-1 ring-[var(--md-sys-color-outline-variant)]/45"
                        : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                    )}
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Mevcut Metni Düzenle</span>
                  </button>
                </div>
              )}

              {/* Mode A: Generate from Scratch (Post generate, Story, Bio) */}
              {(context !== "post" || postMode === "generate") && (
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="genai-inline-prompt"
                      className="block text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1.5"
                    >
                      {context === "bio"
                        ? "Kendinden kısaca bahset (ilgi alanları, bölüm, hedefler)"
                        : context === "story"
                          ? "Hikâyenin konusu veya havası"
                          : "Ne hakkında yazmak istiyorsun?"}
                    </label>
                    <textarea
                      id="genai-inline-prompt"
                      rows={3}
                      value={promptInput}
                      onChange={(e) => setPromptInput(e.target.value)}
                      maxLength={600}
                      placeholder={copy.placeholder}
                      disabled={loading || serviceUnavailable}
                      className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/55 px-3.5 py-2.5 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/65 focus:outline-none focus:border-[var(--md-sys-color-primary)] resize-none transition-colors"
                    />
                  </div>

                  {/* Tone Picker */}
                  <div>
                    <span className="block text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                      Üslup / Ton
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {toneList.map((item) => {
                        const active = tone === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={loading || serviceUnavailable}
                            onClick={() => setTone(item.id)}
                            className={cn(
                              "min-h-[36px] px-3 rounded-xl text-[12.5px] font-medium border transition-colors",
                              active
                                ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]"
                                : "bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)]/45 hover:text-[var(--md-sys-color-on-surface)]"
                            )}
                          >
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={loading || serviceUnavailable}
                    onClick={handleGeneratePrimary}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-semibold text-[14px] flex items-center justify-center gap-2 shadow-sm hover:brightness-105 active:scale-[0.99] transition-all disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{copy.primaryCta}</span>
                  </button>
                </div>
              )}

              {/* Mode B: Rewrite Existing Post */}
              {context === "post" && postMode === "rewrite" && (
                <div className="space-y-3">
                  <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/45 p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                        Mevcut Gönderi Metni
                      </span>
                      <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                        {currentText.trim().length} karakter
                      </span>
                    </div>
                    {currentText.trim() ? (
                      <p className="text-[13px] text-[var(--md-sys-color-on-surface)] line-clamp-3 whitespace-pre-wrap leading-relaxed">
                        {currentText.trim()}
                      </p>
                    ) : (
                      <p className="text-[12.5px] text-[var(--md-sys-color-on-surface-variant)] italic">
                        Editörde henüz metin yok. Önce metin yaz veya &ldquo;Sıfırdan Yaz&rdquo; sekmesini kullan.
                      </p>
                    )}
                  </div>

                  <div>
                    <span className="block text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-2">
                      Tek Tıkla Düzenle
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {REWRITE_QUICK_ACTIONS.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          disabled={loading || serviceUnavailable || !currentText.trim()}
                          onClick={() => handleQuickRewrite(item.action, item.rewriteMode)}
                          className="min-h-[42px] px-3 rounded-xl border border-[var(--md-sys-color-outline-variant)]/55 bg-[var(--md-sys-color-surface-container-low)] hover:border-[var(--md-sys-color-primary)]/50 hover:bg-[var(--md-sys-color-primary)]/8 text-[12.5px] font-semibold text-[var(--md-sys-color-on-surface)] flex items-center justify-center gap-1.5 transition-all disabled:opacity-45"
                        >
                          {item.action === "suggest_hashtags" ? (
                            <Hash className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
                          ) : (
                            <Wand2 className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
                          )}
                          <span className="truncate">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Loading Indicator with Cancel */}
              {loading && (
                <div className="rounded-2xl border border-[var(--md-sys-color-primary)]/30 bg-[var(--md-sys-color-primary)]/6 px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Loader2 className="w-4 h-4 text-[var(--md-sys-color-primary)] animate-spin shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)]">
                        Genç AI yazıyor...
                      </p>
                      <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)]">
                        {activeModelMeta.name} ({activeModelMeta.subtitle}) hazırlanıyor
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelGeneration}
                    className="min-h-[36px] px-3 rounded-xl text-[12px] font-semibold border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors shrink-0"
                  >
                    İptal
                  </button>
                </div>
              )}

              {/* Error Banner */}
              {errorMsg && !loading && (
                <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-3.5 py-3 flex items-start gap-2.5 text-[13px] text-red-600 dark:text-red-400">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMsg}</span>
                </div>
              )}

              {/* Result Preview Card */}
              {result && !loading && (
                <div className="rounded-2xl border border-[var(--md-sys-color-primary)]/30 bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                      <span className="text-[12px] font-bold text-[var(--md-sys-color-on-surface)]">
                        Önerilen Sonuç
                      </span>
                      <span className="text-[10.5px] font-medium px-1.5 py-0.5 rounded bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--md-sys-color-outline-variant)]/40">
                        {getHuwenModelMeta(result.modelProfile).name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      {maxLength && result.text && (
                        <span>
                          {result.text.length}/{maxLength}
                        </span>
                      )}
                      {typeof result.remainingDailyLimit === "number" && (
                        <span>Kalan: {result.remainingDailyLimit}</span>
                      )}
                    </div>
                  </div>

                  {result.text && (
                    <div className="rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)]/40 p-3 text-[14px] leading-relaxed whitespace-pre-wrap text-[var(--md-sys-color-on-surface)]">
                      {result.text}
                    </div>
                  )}

                  {result.hashtags.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="block text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                        Önerilen Etiketler (seçmek için dokun)
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {result.hashtags.map((tag) => {
                          const selected = selectedHashtags.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => toggleHashtag(tag)}
                              className={cn(
                                "min-h-[34px] px-2.5 rounded-xl text-[12px] font-semibold border transition-colors inline-flex items-center gap-1",
                                selected
                                  ? "bg-[var(--md-sys-color-primary)]/14 text-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)]/40"
                                  : "bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)]/45 opacity-65"
                              )}
                            >
                              {selected && <Check className="w-3 h-3" />}
                              <span>{tag}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Apply / Append / Regenerate Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleApplyPrimary}
                      className="flex-1 min-w-[140px] min-h-[44px] px-4 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-semibold text-[13.5px] flex items-center justify-center gap-1.5 hover:brightness-105 active:scale-[0.99] transition-all"
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        {isHashtagOnlyResult ? "Etiketleri Ekle" : "Metne Uygula"}
                      </span>
                    </button>

                    {onAppendText && currentText.trim().length > 0 && !isHashtagOnlyResult && (
                      <button
                        type="button"
                        onClick={handleAppend}
                        className="min-h-[44px] px-3.5 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] font-semibold text-[13px] flex items-center justify-center gap-1.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Altına Ekle</span>
                      </button>
                    )}

                    {lastRequest && (
                      <button
                        type="button"
                        onClick={() => executeAssist({ ...lastRequest, modelProfile })}
                        title="Yeniden Üret"
                        className="min-h-[44px] px-3 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] font-semibold text-[13px] flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <RefreshCw className="w-4 h-4" />
                        <span className="hidden sm:inline">Yeniden Üret</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Subtle Footer Link to Full Standalone Genç AI */}
            <div className="px-4 sm:px-5 py-2.5 pb-[calc(10px+env(safe-area-inset-bottom,0px))] md:pb-2.5 border-t border-[var(--md-sys-color-outline-variant)]/35 bg-[var(--md-sys-color-surface-container-low)]/60 flex items-center justify-between gap-2 text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] shrink-0">
              <span>Bu taslaklar Genç AI sohbet geçmişini kirletmez.</span>
              <Link
                to="/ai"
                onClick={onClose}
                className="font-semibold text-[var(--md-sys-color-primary)] hover:underline shrink-0"
              >
                Tam Genç AI’ı Aç →
              </Link>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
