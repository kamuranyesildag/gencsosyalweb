import React, { useCallback, useEffect, useState } from "react";
import {
  ShieldAlert,
  AlertTriangle,
  RefreshCw,
  Gavel,
  CheckCircle2,
  XCircle,
  UserX,
  Clock,
} from "lucide-react";
import { adminApi } from "./adminApi";
import type {
  AdminActorProfile,
  ModerationActionItem,
  ModerationQueueItem,
} from "./types";

interface ModerationSectionProps {
  actor: AdminActorProfile;
}

const RULE_CODES = [
  { code: "TR-CS-15", label: "TR-CS-15 · Çocuk Güvenliği / 15 Yaş Altı İhlali" },
  { code: "TR-5651-8", label: "TR-5651-8 · 5651 Sayılı Kanun Katalog İhlali" },
  { code: "GS-HARASS", label: "GS-HARASS · Zorbalık, Taciz veya Nefret Söylemi" },
  { code: "GS-SPAM", label: "GS-SPAM · Spam, Bot veya Dolandırıcılık" },
  { code: "GS-NSFW", label: "GS-NSFW · Müstehcen veya Şiddet İçerikli Paylaşım" },
  { code: "GS-KVKK", label: "GS-KVKK · Kişisel Verilerin İzinsiz Paylaşımı" },
];

const ACTION_LABELS: Record<ModerationActionItem["actionType"], string> = {
  warn: "Uyarı",
  mute: "Susturma",
  suspend: "Askıya Alma",
  ban: "Kalıcı Yasak",
};

const APPEAL_LABELS: Record<ModerationActionItem["appealStatus"], string> = {
  none: "İtiraz Yok",
  pending: "İncelemede",
  approved: "Onaylandı",
  rejected: "Reddedildi",
};

export function ModerationSection({ actor }: ModerationSectionProps) {
  const [subTab, setSubTab] = useState<"queue" | "history">("queue");
  const [statusFilter, setStatusFilter] = useState<"PENDING" | "RESOLVED" | "DISMISSED" | "ALL">("PENDING");
  const [queue, setQueue] = useState<ModerationQueueItem[]>([]);
  const [childSafetyCount, setChildSafetyCount] = useState(0);
  const [actions, setActions] = useState<ModerationActionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Selected item for graduated sanction modal
  const [selectedReport, setSelectedReport] = useState<ModerationQueueItem | null>(null);
  const [actionType, setActionType] = useState<"warn" | "mute" | "suspend" | "ban">("warn");
  const [durationHours, setDurationHours] = useState<string>("24");
  const [ruleCode, setRuleCode] = useState<string>("GS-HARASS");
  const [reason, setReason] = useState<string>("");
  const [removeContent, setRemoveContent] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [qRes, aRes] = await Promise.all([
        adminApi.getModerationQueue(statusFilter),
        adminApi.getModerationActions(),
      ]);
      if (qRes.success && qRes.data) {
        setQueue(qRes.data.items);
        setChildSafetyCount(qRes.data.childSafetyCount);
      }
      if (aRes.success && aRes.data) {
        setActions(aRes.data);
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Moderasyon verileri yüklenemedi." });
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openSanctionDrawer = (item: ModerationQueueItem) => {
    setSelectedReport(item);
    setActionType(item.isChildSafety ? "suspend" : "warn");
    setRuleCode(item.isChildSafety ? "TR-CS-15" : "GS-HARASS");
    setDurationHours(item.isChildSafety ? "168" : "24");
    setRemoveContent(item.targetType === "post" || item.targetType === "comment");
    setReason("");
  };

  const handleSubmitSanction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport || !selectedReport.targetUserId) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await adminApi.issueSanction({
        userId: selectedReport.targetUserId,
        actionType,
        durationHours:
          actionType === "mute" || actionType === "suspend" ? Number(durationHours) || 24 : null,
        ruleCode,
        reason: reason.trim(),
        reportId: selectedReport.id,
        removeContent,
        targetContentType:
          selectedReport.targetType === "post" || selectedReport.targetType === "comment"
            ? selectedReport.targetType
            : null,
        targetContentId: selectedReport.targetId,
      });
      if (res.success) {
        setFeedback({
          type: "ok",
          text: `Yaptırım (${ACTION_LABELS[actionType]}) uygulandı, kullanıcıya gerekçeli bildirim iletildi ve denetim izine işlendi.`,
        });
        setSelectedReport(null);
        loadData();
      } else {
        setFeedback({ type: "err", text: res.error?.message || "Yaptırım uygulanamadı." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Yaptırım uygulanırken hata oluştu." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDismiss = async (item: ModerationQueueItem) => {
    setFeedback(null);
    try {
      const res = await adminApi.dismissReport(item.id, "İnceleme sonucu kural ihlali tespit edilmedi.");
      if (res.success) {
        setFeedback({ type: "ok", text: `Bildirim #${item.id} kapatıldı ve denetim izine kaydedildi.` });
        loadData();
      } else {
        setFeedback({ type: "err", text: res.error?.message || "Bildirim kapatılamadı." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "İşlem başarısız." });
    }
  };

  const handleAppealDecision = async (
    action: ModerationActionItem,
    decision: "approved" | "rejected"
  ) => {
    setFeedback(null);
    try {
      const res = await adminApi.updateAppealStatus(
        action.id,
        decision,
        decision === "approved"
          ? "İtiraz değerlendirmesi sonucunda yaptırım kaldırıldı."
          : "İtiraz incelendi, kural ihlali tespiti geçerliliğini koruyor."
      );
      if (res.success) {
        setFeedback({
          type: "ok",
          text: `Yaptırım #${action.id} itirazı ${decision === "approved" ? "onaylandı" : "reddedildi"}.`,
        });
        loadData();
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "İtiraz güncellenemedi." });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Segmented Switch */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
            Moderasyon & Kademeli Yaptırım
          </h1>
          <p className="mt-1 text-sm text-[var(--md-sys-color-on-surface-variant)]">
            15 yaş altı çocuk güvenliği bildirimleri otomatik olarak kuyruğun en üstüne sabitlenir
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full bg-[var(--md-sys-color-surface-container-high)] p-1">
            <button
              type="button"
              onClick={() => setSubTab("queue")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                subTab === "queue"
                  ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                  : "text-[var(--md-sys-color-on-surface-variant)]"
              }`}
            >
              Bildirim Kuyruğu ({queue.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("history")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                subTab === "history"
                  ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                  : "text-[var(--md-sys-color-on-surface-variant)]"
              }`}
            >
              Yaptırım Geçmişi ({actions.length})
            </button>
          </div>

          <button
            type="button"
            onClick={loadData}
            className="p-2.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-surface)] transition-colors"
            aria-label="Yenile"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-[20px] px-4 py-3 text-sm flex items-center justify-between gap-3 ${
            feedback.type === "ok"
              ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
              : "bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]"
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline shrink-0">
            Kapat
          </button>
        </div>
      )}

      {/* Child Safety Priority Banner */}
      {childSafetyCount > 0 && subTab === "queue" && (
        <div className="rounded-[24px] bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] px-5 py-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <div className="text-sm">
            <span className="font-bold">Öncelikli Çocuk Güvenliği Kuyruğu: </span>
            {childSafetyCount} adet 15 yaş altı / reşit olmayan kullanıcı veya çocuk güvenliği bildirimi en üst sırada inceleme bekliyor.
          </div>
        </div>
      )}

      {subTab === "queue" ? (
        <div className="space-y-4">
          {/* Status filter bar */}
          <div className="flex flex-wrap items-center gap-2">
            {(["PENDING", "RESOLVED", "DISMISSED", "ALL"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  statusFilter === st
                    ? "bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-transparent"
                    : "border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]"
                }`}
              >
                {st === "PENDING"
                  ? "Bekleyenler"
                  : st === "RESOLVED"
                  ? "Çözülenler"
                  : st === "DISMISSED"
                  ? "Reddedilenler"
                  : "Tümü"}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-32 rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] animate-pulse"
                />
              ))}
            </div>
          ) : queue.length === 0 ? (
            <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] p-10 text-center border border-[var(--md-sys-color-outline-variant)]/50">
              <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600 dark:text-emerald-400" />
              <div className="mt-3 font-medium text-[var(--md-sys-color-on-surface)]">
                Bu filtrede bekleyen bildirim bulunmuyor
              </div>
              <p className="mt-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                Yeni bildirimler geldiğinde çocuk güvenliği kayıtları otomatik olarak en üstte görünecektir.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {queue.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-[24px] p-5 border transition-colors ${
                    item.isChildSafety
                      ? "bg-[var(--md-sys-color-error-container)]/35 border-[var(--md-sys-color-error)]/40"
                      : "bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)]/50"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums">
                        {item.isChildSafety && (
                          <span className="inline-flex items-center gap-1 font-bold text-[var(--md-sys-color-error)] uppercase tracking-wide">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Çocuk Güvenliği Öncelikli
                          </span>
                        )}
                        <span className="font-mono font-semibold text-[var(--md-sys-color-on-surface)]">
                          Rapor #{item.id}
                        </span>
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">
                          Hedef: {item.targetType} #{item.targetId}
                        </span>
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">
                          Bildiren: @{item.reporterUsername || item.reporterId}
                        </span>
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">
                          {new Date(item.createdAt).toLocaleString("tr-TR")}
                        </span>
                      </div>

                      <div className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                        Bildirim Gerekçesi: {item.reason}
                      </div>

                      {item.contentPreview && (
                        <div className="mt-2 rounded-2xl bg-[var(--md-sys-color-surface)] px-4 py-3 text-sm text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]/40">
                          {item.contentPreview}
                        </div>
                      )}

                      {item.targetUser && (
                        <div className="pt-1 text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                          Hedef Hesap: <strong className="text-[var(--md-sys-color-on-surface)]">@{item.targetUser.username}</strong>
                          {" · "}
                          {item.targetUser.isMinor ? "18 Yaş Altı Hesap" : "Yetişkin"}
                          {" · "}
                          Yaş Durumu: {item.targetUser.ageVerificationStatus}
                          {" · "}
                          Önceki Yaptırım: {item.priorSanctionsCount}
                        </div>
                      )}
                    </div>

                    {actor.permissions.canModerate && item.status === "PENDING" && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {item.targetUserId && (
                          <button
                            type="button"
                            onClick={() => openSanctionDrawer(item)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold hover:opacity-95 transition-opacity"
                          >
                            <Gavel className="w-3.5 h-3.5" />
                            Yaptırım Uygula
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDismiss(item)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-surface)] text-xs font-medium transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          İhlal Yok
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Sanctions History & Appeals */
        <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/50 overflow-hidden">
          {actions.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
              Henüz kayıtlı kademeli yaptırım bulunmuyor.
            </div>
          ) : (
            <div className="divide-y divide-[var(--md-sys-color-outline-variant)]/40">
              {actions.map((act) => (
                <div
                  key={act.id}
                  className="p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs tabular-nums">
                      <span
                        className={`font-bold uppercase ${
                          act.actionType === "ban" || act.actionType === "suspend"
                            ? "text-[var(--md-sys-color-error)]"
                            : "text-[var(--md-sys-color-primary)]"
                        }`}
                      >
                        {ACTION_LABELS[act.actionType]}
                      </span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                      <span className="font-mono text-[var(--md-sys-color-on-surface)]">
                        {act.ruleCode}
                      </span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                      <span className="font-medium text-[var(--md-sys-color-on-surface)]">
                        @{act.targetUsername || act.userId}
                      </span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)]">
                        İtiraz: {APPEAL_LABELS[act.appealStatus]}
                      </span>
                    </div>
                    <p className="text-sm text-[var(--md-sys-color-on-surface)]">{act.reason}</p>
                    <div className="flex flex-wrap items-center gap-x-3 text-xs text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                      <span>{new Date(act.createdAt).toLocaleString("tr-TR")}</span>
                      {act.expiresAt && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Bitiş: {new Date(act.expiresAt).toLocaleString("tr-TR")}
                        </span>
                      )}
                    </div>
                  </div>

                  {actor.permissions.canModerate &&
                    (act.appealStatus === "pending" || act.appealStatus === "none") &&
                    (act.actionType === "suspend" || act.actionType === "ban") && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleAppealDecision(act, "approved")}
                          className="px-3.5 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold hover:opacity-95"
                        >
                          Yaptırımı Kaldır
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAppealDecision(act, "rejected")}
                          className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-xs font-medium"
                        >
                          İtirazı Reddet
                        </button>
                      </div>
                    )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Graduated Sanction Modal */}
      {selectedReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setSelectedReport(null)}
        >
          <form
            onSubmit={handleSubmitSanction}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[28px] bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--md-sys-color-on-surface)]">
                  Kademeli Yaptırım Uygula
                </h2>
                <p className="mt-0.5 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Hedef: @{selectedReport.targetUser?.username || selectedReport.targetUserId} · Rapor #{selectedReport.id}
                </p>
              </div>
              <UserX className="w-5 h-5 text-[var(--md-sys-color-error)]" />
            </div>

            {/* Action Type Segmented Row */}
            <div>
              <label className="block text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-2">
                Yaptırım Kademesi
              </label>
              <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-[var(--md-sys-color-surface)] p-1">
                {(["warn", "mute", "suspend", "ban"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setActionType(t)}
                    className={`py-2 rounded-xl text-xs font-semibold transition-colors ${
                      actionType === t
                        ? t === "ban" || t === "suspend"
                          ? "bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)]"
                          : "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                        : "text-[var(--md-sys-color-on-surface-variant)]"
                    }`}
                  >
                    {ACTION_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                  Kural Kodu
                </label>
                <select
                  value={ruleCode}
                  onChange={(e) => setRuleCode(e.target.value)}
                  className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 text-sm text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                >
                  {RULE_CODES.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              {(actionType === "mute" || actionType === "suspend") && (
                <div>
                  <label className="block text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                    Süre (Saat)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={8760}
                    value={durationHours}
                    onChange={(e) => setDurationHours(e.target.value)}
                    className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 text-sm font-mono tabular-nums text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                Gerekçeli Bildirim Metni (Kullanıcıya İletilir ve Denetim İzine İşlenir)
              </label>
              <textarea
                rows={3}
                required
                minLength={5}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Örn: 15 yaş altı kullanıcı güvenliği kurallarına aykırı paylaşım nedeniyle içerik kaldırıldı..."
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 text-sm text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            {(selectedReport.targetType === "post" || selectedReport.targetType === "comment") && (
              <label className="flex items-center gap-2.5 text-xs text-[var(--md-sys-color-on-surface)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={removeContent}
                  onChange={(e) => setRemoveContent(e.target.checked)}
                  className="w-4 h-4 rounded accent-[var(--md-sys-color-primary)]"
                />
                <span>İçeriği yayından kaldır ve orijinal halini şifreli delil olarak arşivle</span>
              </label>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="px-4 py-2 rounded-full text-sm font-medium text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface)]"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={submitting || reason.trim().length < 5}
                className="px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-sm font-semibold disabled:opacity-50"
              >
                {submitting ? "Uygulanıyor..." : "Yaptırımı Onayla"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
