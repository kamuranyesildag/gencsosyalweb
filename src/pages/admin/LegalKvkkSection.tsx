import React, { useCallback, useEffect, useState } from "react";
import {
  Scale,
  Plus,
  Download,
  Lock,
  FileText,
  Clock,
  RefreshCw,
  ShieldCheck,
  UserMinus,
  Eye,
  X,
} from "lucide-react";
import { adminApi } from "./adminApi";
import type {
  AdminActorProfile,
  LegalRequestItem,
  UserConsentItem,
} from "./types";

interface LegalKvkkSectionProps {
  actor: AdminActorProfile;
}

const LEGAL_TYPE_LABELS: Record<LegalRequestItem["type"], string> = {
  "5651_takedown": "5651 İçerik Kaldırma",
  kvkk_export: "KVKK Veri Erişimi",
  kvkk_erasure: "KVKK Silme / Anonimleştirme",
  child_safety: "15 Yaş Altı Çocuk Güvenliği",
  copyright: "5846 Telif Hakkı",
};

const LEGAL_STATUS_LABELS: Record<LegalRequestItem["status"], string> = {
  open: "Açık",
  in_review: "İncelemede",
  resolved: "Çözüldü",
  rejected: "Reddedildi",
};

function formatSlaCountdown(dueAtIso: string, status: LegalRequestItem["status"]): {
  label: string;
  overdue: boolean;
} {
  if (status === "resolved" || status === "rejected") {
    return { label: "Tamamlandı", overdue: false };
  }
  const diffMs = new Date(dueAtIso).getTime() - Date.now();
  const absMins = Math.floor(Math.abs(diffMs) / 60000);
  const days = Math.floor(absMins / (60 * 24));
  const hours = Math.floor((absMins % (60 * 24)) / 60);
  const mins = absMins % 60;
  const parts = days > 0 ? `${days}g ${hours}s` : hours > 0 ? `${hours}s ${mins}dk` : `${mins}dk`;
  if (diffMs < 0) return { label: `SLA Aşıldı (-${parts})`, overdue: true };
  return { label: `Kalan: ${parts}`, overdue: false };
}

export function LegalKvkkSection({ actor }: LegalKvkkSectionProps) {
  const [subTab, setSubTab] = useState<"cases" | "consents" | "export">("cases");
  const [requests, setRequests] = useState<LegalRequestItem[]>([]);
  const [consents, setConsents] = useState<UserConsentItem[]>([]);
  const [consentSummary, setConsentSummary] = useState<
    Array<{ policyType: string; policyVersion: string; count: number }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newType, setNewType] = useState<LegalRequestItem["type"]>("5651_takedown");
  const [newTargetType, setNewTargetType] = useState<"post" | "comment" | "user" | "community" | "content">("post");
  const [newTargetRef, setNewTargetRef] = useState("");
  const [newRequester, setNewRequester] = useState("");
  const [newBasis, setNewBasis] = useState("");
  const [savingCase, setSavingCase] = useState(false);

  // Resolve / Takedown modal
  const [activeCase, setActiveCase] = useState<LegalRequestItem | null>(null);
  const [resStatus, setResStatus] = useState<LegalRequestItem["status"]>("resolved");
  const [resNote, setResNote] = useState("");
  const [executeTakedown, setExecuteTakedown] = useState(true);

  // Encrypted Snapshot viewer modal
  const [snapshotView, setSnapshotView] = useState<{
    requestCode: string;
    verified: boolean;
    sha256: string;
    archivedAt: string;
    payload: Record<string, unknown>;
  } | null>(null);

  // Legal Export state
  const [exportScope, setExportScope] = useState<"all" | "audit" | "legal" | "moderation" | "consents">("all");
  const [exportFrom, setExportFrom] = useState("");
  const [exportTo, setExportTo] = useState("");
  const [exporting, setExporting] = useState(false);
  const [lastExportDigest, setLastExportDigest] = useState<{ filename: string; sha256: string } | null>(null);

  // KVKK quick anonymizer
  const [anonUserId, setAnonUserId] = useState("");
  const [anonReason, setAnonReason] = useState("");
  const [anonLoading, setAnonLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [reqRes, conRes] = await Promise.all([
        adminApi.getLegalRequests(),
        actor.permissions.canManageLegal
          ? adminApi.getUserConsents()
          : Promise.resolve({ success: true, data: { items: [], summary: [] } }),
      ]);
      if (reqRes.success && reqRes.data) setRequests(reqRes.data);
      if (conRes.success && conRes.data) {
        setConsents(conRes.data.items);
        setConsentSummary(conRes.data.summary);
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Hukuki veriler yüklenemedi." });
    } finally {
      setLoading(false);
    }
  }, [actor.permissions.canManageLegal]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCase(true);
    setFeedback(null);
    try {
      const res = await adminApi.createLegalRequest({
        type: newType,
        targetType: newTargetType,
        targetRef: newTargetRef.trim(),
        requesterInfo: newRequester.trim(),
        legalBasis: newBasis.trim(),
      });
      if (res.success && res.data) {
        setFeedback({ type: "ok", text: `Hukuki dosya ${res.data.requestCode} oluşturuldu.` });
        setCreateOpen(false);
        setNewTargetRef("");
        setNewRequester("");
        setNewBasis("");
        loadData();
      } else {
        setFeedback({ type: "err", text: res.error?.message || "Dosya oluşturulamadı." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "İşlem başarısız." });
    } finally {
      setSavingCase(false);
    }
  };

  const handleResolveCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase) return;
    setSavingCase(true);
    setFeedback(null);
    try {
      const res = await adminApi.updateLegalRequest(activeCase.id, {
        status: resStatus,
        resolutionNote: resNote.trim(),
        executeTakedown,
      });
      if (res.success) {
        setFeedback({
          type: "ok",
          text: executeTakedown
            ? `${activeCase.requestCode} için içerik kaldırıldı ve orijinal delil AES-256-GCM şifreli snapshotJson olarak arşivlendi.`
            : `${activeCase.requestCode} dosya durumu güncellendi.`,
        });
        setActiveCase(null);
        loadData();
      } else {
        setFeedback({ type: "err", text: res.error?.message || "Dosya güncellenemedi." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "İşlem başarısız." });
    } finally {
      setSavingCase(false);
    }
  };

  const handleOpenSnapshot = async (id: number) => {
    setFeedback(null);
    try {
      const res = await adminApi.getLegalSnapshot(id);
      if (res.success && res.data) {
        setSnapshotView(res.data);
      } else {
        setFeedback({ type: "err", text: res.error?.message || "Delil arşivi çözümlenemedi." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Delil arşivi açılamadı." });
    }
  };

  const handleExport = async (format: "json" | "csv") => {
    setExporting(true);
    setFeedback(null);
    try {
      const res = await adminApi.downloadLegalExport({
        format,
        scope: exportScope,
        from: exportFrom || undefined,
        to: exportTo || undefined,
      });
      setLastExportDigest(res);
      setFeedback({
        type: "ok",
        text: `${res.filename} indirildi ve SHA-256 doğrulama özeti oluşturuldu.`,
      });
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Rapor dışa aktarılamadı." });
    } finally {
      setExporting(false);
    }
  };

  const handleKvkkAnonymize = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = Number(anonUserId);
    if (!Number.isSafeInteger(uid) || uid <= 0) {
      setFeedback({ type: "err", text: "Geçerli bir sayısal kullanıcı ID girin." });
      return;
    }
    setAnonLoading(true);
    setFeedback(null);
    try {
      const res = await adminApi.anonymizeKvkkUser(uid, anonReason.trim());
      if (res.success && res.data) {
        setFeedback({
          type: "ok",
          text: `Kullanıcı #${uid} KVKK Madde 7 kapsamında ${res.data.anonymizedUsername} olarak anonimleştirildi.`,
        });
        setAnonUserId("");
        setAnonReason("");
      } else {
        setFeedback({ type: "err", text: res.error?.message || "Anonimleştirme başarısız." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Anonimleştirme hatası." });
    } finally {
      setAnonLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
            Hukuk & KVKK Uyum Merkezi
          </h1>
          <p className="mt-1 text-sm text-[var(--md-sys-color-on-surface-variant)]">
            5651 sayılı Kanun, 6698 sayılı KVKK onay kayıtları, şifreli delil arşivi ve SHA-256 doğrulamalı dışa aktarım
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-[var(--md-sys-color-surface-container-high)] p-1">
            {(
              [
                { id: "cases", label: `Resmî Talepler (${requests.length})` },
                { id: "consents", label: "KVKK Onay Sürümleri" },
                { id: "export", label: "Rapor & Anonimleştirme" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  subTab === t.id
                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                    : "text-[var(--md-sys-color-on-surface-variant)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {actor.permissions.canManageLegal && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              Yeni Hukuki Dosya
            </button>
          )}

          <button
            type="button"
            onClick={loadData}
            className="p-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)]"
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

      {/* TAB 1: Legal Requests & 5651 Takedown Queue */}
      {subTab === "cases" && (
        <div className="space-y-3">
          {loading ? (
            <div className="h-36 rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] animate-pulse" />
          ) : requests.length === 0 ? (
            <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] p-10 text-center border border-[var(--md-sys-color-outline-variant)]/50">
              <Scale className="w-8 h-8 mx-auto text-[var(--md-sys-color-primary)]" />
              <div className="mt-3 font-medium text-[var(--md-sys-color-on-surface)]">
                Kayıtlı hukuki başvuru bulunmuyor
              </div>
              <p className="mt-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                5651 içerik kaldırma, BTK/mahkeme bildirimi veya KVKK talebi geldiğinde &ldquo;Yeni Hukuki Dosya&rdquo; ile SLA takibini başlatabilirsiniz.
              </p>
            </div>
          ) : (
            requests.map((lr) => {
              const sla = formatSlaCountdown(lr.dueAt, lr.status);
              return (
                <div
                  key={lr.id}
                  className={`rounded-[24px] p-5 border ${
                    sla.overdue
                      ? "bg-[var(--md-sys-color-error-container)]/30 border-[var(--md-sys-color-error)]/40"
                      : "bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)]/50"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs tabular-nums">
                        <span className="font-mono font-bold text-[var(--md-sys-color-primary)]">
                          {lr.requestCode}
                        </span>
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                        <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                          {LEGAL_TYPE_LABELS[lr.type]}
                        </span>
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">
                          Durum: {LEGAL_STATUS_LABELS[lr.status]}
                        </span>
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                        <span
                          className={`inline-flex items-center gap-1 font-mono font-semibold ${
                            sla.overdue
                              ? "text-[var(--md-sys-color-error)]"
                              : "text-[var(--md-sys-color-on-surface-variant)]"
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          {sla.label}
                        </span>
                      </div>

                      <div className="text-sm font-medium text-[var(--md-sys-color-on-surface)]">
                        Hedef ({lr.targetType}): <span className="font-mono">{lr.targetRef}</span>
                      </div>
                      <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                        Başvuran: {lr.requesterInfo} · Hukuki Dayanak: {lr.legalBasis}
                      </div>
                      {lr.resolutionNote && (
                        <div className="text-xs text-emerald-700 dark:text-emerald-300 pt-1">
                          Sonuç Notu: {lr.resolutionNote}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {lr.hasSnapshot && actor.permissions.canManageLegal && (
                        <button
                          type="button"
                          onClick={() => handleOpenSnapshot(lr.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-xs font-medium hover:bg-[var(--md-sys-color-secondary-container)]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Şifreli Delil
                        </button>
                      )}
                      {actor.permissions.canManageLegal && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveCase(lr);
                            setResStatus(lr.status === "open" ? "resolved" : lr.status);
                            setResNote(lr.resolutionNote || "");
                            setExecuteTakedown(
                              lr.type === "5651_takedown" || lr.type === "copyright" || lr.type === "child_safety"
                            );
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold"
                        >
                          İşlem Yap
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: User Consents */}
      {subTab === "consents" && (
        <div className="space-y-4">
          {consentSummary.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {consentSummary.map((s, idx) => (
                <div
                  key={`${s.policyType}-${s.policyVersion}-${idx}`}
                  className="rounded-[20px] bg-[var(--md-sys-color-surface-container-low)] p-4 border border-[var(--md-sys-color-outline-variant)]/50"
                >
                  <div className="text-xs uppercase font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                    {s.policyType} · v{s.policyVersion}
                  </div>
                  <div className="mt-2 font-display text-2xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                    {s.count.toLocaleString("tr-TR")} onay
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/50 overflow-hidden">
            {consents.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
                Henüz kayıtlı politika onay geçmişi bulunmuyor. Yeni kullanıcı kayıtlarında otomatik işlenir.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--md-sys-color-outline-variant)]/50 text-xs uppercase text-[var(--md-sys-color-on-surface-variant)]">
                      <th className="px-5 py-3 font-semibold">Kullanıcı</th>
                      <th className="px-5 py-3 font-semibold">Metin</th>
                      <th className="px-5 py-3 font-semibold">Sürüm</th>
                      <th className="px-5 py-3 font-semibold">IP (CF)</th>
                      <th className="px-5 py-3 font-semibold">Onay Tarihi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--md-sys-color-outline-variant)]/40">
                    {consents.map((c) => (
                      <tr key={c.id}>
                        <td className="px-5 py-3 font-medium text-[var(--md-sys-color-on-surface)]">
                          @{c.username || c.userId}
                        </td>
                        <td className="px-5 py-3 uppercase font-mono text-xs">{c.policyType}</td>
                        <td className="px-5 py-3 font-mono text-xs">v{c.policyVersion}</td>
                        <td className="px-5 py-3 font-mono text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          {c.ipAddress || "—"}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                          {new Date(c.acceptedAt).toLocaleString("tr-TR")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SHA-256 Legal Report Export + KVKK Anonymization */}
      {subTab === "export" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* SHA-256 Export Card */}
          <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] p-6 border border-[var(--md-sys-color-outline-variant)]/50 space-y-4">
            <div className="flex items-center gap-2.5">
              <FileText className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
              <h2 className="font-display text-base font-bold text-[var(--md-sys-color-on-surface)]">
                SHA-256 Doğrulamalı Resmî Rapor Dışa Aktarımı
              </h2>
            </div>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              Tarih aralığına göre filtrelenmiş denetim izi, 5651/KVKK talepleri, yaptırım geçmişi ve kullanıcı onay kayıtlarını sonunda kriptografik SHA-256 özeti ile JSON veya CSV olarak indirin.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                  Kapsam
                </label>
                <select
                  value={exportScope}
                  onChange={(e) => setExportScope(e.target.value as any)}
                  className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-sm text-[var(--md-sys-color-on-surface)]"
                >
                  <option value="all">Tüm Kayıtlar</option>
                  <option value="audit">Denetim İzi</option>
                  <option value="legal">Hukuki Talepler</option>
                  <option value="moderation">Yaptırımlar</option>
                  <option value="consents">KVKK Onayları</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                  Başlangıç
                </label>
                <input
                  type="date"
                  value={exportFrom}
                  onChange={(e) => setExportFrom(e.target.value)}
                  className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-sm text-[var(--md-sys-color-on-surface)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                  Bitiş
                </label>
                <input
                  type="date"
                  value={exportTo}
                  onChange={(e) => setExportTo(e.target.value)}
                  className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-sm text-[var(--md-sys-color-on-surface)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={exporting || !actor.permissions.canExportLegal}
                onClick={() => handleExport("json")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                JSON İndir (SHA-256)
              </button>
              <button
                type="button"
                disabled={exporting || !actor.permissions.canExportLegal}
                onClick={() => handleExport("csv")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-surface)] text-xs font-semibold disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                CSV İndir (SHA-256)
              </button>
            </div>

            {lastExportDigest && (
              <div className="rounded-2xl bg-[var(--md-sys-color-surface)] p-3.5 border border-[var(--md-sys-color-outline-variant)]/50 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4" />
                  Son İndirilen Dosya Doğrulama Özeti
                </div>
                <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                  {lastExportDigest.filename}
                </div>
                <div className="font-mono text-[11px] break-all text-[var(--md-sys-color-on-surface)]">
                  SHA-256: {lastExportDigest.sha256}
                </div>
              </div>
            )}
          </div>

          {/* KVKK Madde 7 User Anonymization Card */}
          <form
            onSubmit={handleKvkkAnonymize}
            className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] p-6 border border-[var(--md-sys-color-outline-variant)]/50 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <UserMinus className="w-5 h-5 text-[var(--md-sys-color-error)]" />
              <h2 className="font-display text-base font-bold text-[var(--md-sys-color-on-surface)]">
                KVKK Madde 7 · Kullanıcı Anonimleştirme
              </h2>
            </div>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              Kullanıcının tüm kişisel verilerini (e-posta, kullanıcı adı, profil, doğum tarihi, aktif oturumlar ve push abonelikleri) geri döndürülemez biçimde temizler; 5651 ve denetim izi referans bütünlüğünü korur.
            </p>

            <div>
              <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                Hedef Kullanıcı ID
              </label>
              <input
                type="number"
                required
                min={1}
                value={anonUserId}
                onChange={(e) => setAnonUserId(e.target.value)}
                placeholder="Örn: 42"
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 text-sm font-mono tabular-nums text-[var(--md-sys-color-on-surface)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                Hukuki Dayanak / Başvuru Numarası
              </label>
              <textarea
                rows={2}
                required
                minLength={5}
                value={anonReason}
                onChange={(e) => setAnonReason(e.target.value)}
                placeholder="Örn: 6698 KVKK Madde 7 silme/anonimleştirme başvurusu #HUK-2026-..."
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 text-sm text-[var(--md-sys-color-on-surface)]"
              />
            </div>

            <button
              type="submit"
              disabled={anonLoading || !actor.permissions.canAnonymizeKvkk}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)] text-xs font-semibold disabled:opacity-50"
            >
              <Lock className="w-3.5 h-3.5" />
              {anonLoading ? "Anonimleştiriliyor..." : "Kullanıcıyı Kalıcı Anonimleştir"}
            </button>
          </form>
        </div>
      )}

      {/* Create Legal Case Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onSubmit={handleCreateCase}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[28px] bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] p-6 space-y-4 shadow-2xl"
          >
            <h2 className="font-display text-lg font-bold text-[var(--md-sys-color-on-surface)]">
              Yeni 5651 / KVKK Hukuki Dosya
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                  Talep Türü
                </label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as any)}
                  className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2.5 text-sm text-[var(--md-sys-color-on-surface)]"
                >
                  {Object.entries(LEGAL_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                  Hedef Türü
                </label>
                <select
                  value={newTargetType}
                  onChange={(e) => setNewTargetType(e.target.value as any)}
                  className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2.5 text-sm text-[var(--md-sys-color-on-surface)]"
                >
                  <option value="post">Gönderi (ID veya URL)</option>
                  <option value="comment">Yorum (ID)</option>
                  <option value="user">Kullanıcı (ID)</option>
                  <option value="community">Topluluk</option>
                  <option value="content">Genel İçerik</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                Hedef Referans (ID veya URL)
              </label>
              <input
                type="text"
                required
                value={newTargetRef}
                onChange={(e) => setNewTargetRef(e.target.value)}
                placeholder="Örn: 145 veya https://gencsosyal.com/post/145"
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 text-sm text-[var(--md-sys-color-on-surface)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                Başvuran Kurum / Kişi Bilgisi
              </label>
              <input
                type="text"
                required
                value={newRequester}
                onChange={(e) => setNewRequester(e.target.value)}
                placeholder="Örn: Ankara 4. Sulh Ceza Hâkimliği / Veri Sahibi Başvurusu"
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 text-sm text-[var(--md-sys-color-on-surface)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                Hukuki Dayanak & Karar Özeti
              </label>
              <textarea
                rows={3}
                required
                value={newBasis}
                onChange={(e) => setNewBasis(e.target.value)}
                placeholder="Örn: 5651 sayılı Kanun Madde 9 uyarınca kişilik hakları ihlali gerekçeli karar..."
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 text-sm text-[var(--md-sys-color-on-surface)]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 rounded-full text-sm text-[var(--md-sys-color-on-surface-variant)]"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={savingCase}
                className="px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-sm font-semibold disabled:opacity-50"
              >
                {savingCase ? "Kaydediliyor..." : "Dosya Aç"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Resolve / Execute 5651 Takedown Modal */}
      {activeCase && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setActiveCase(null)}
        >
          <form
            onSubmit={handleResolveCase}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[28px] bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] p-6 space-y-4 shadow-2xl"
          >
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--md-sys-color-on-surface)]">
                {activeCase.requestCode} · Dosya İşlemi
              </h2>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                {LEGAL_TYPE_LABELS[activeCase.type]} · Hedef: {activeCase.targetRef}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                Yeni Durum
              </label>
              <select
                value={resStatus}
                onChange={(e) => setResStatus(e.target.value as any)}
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2.5 text-sm text-[var(--md-sys-color-on-surface)]"
              >
                <option value="in_review">İncelemede</option>
                <option value="resolved">Çözüldü</option>
                <option value="rejected">Reddedildi</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                Karar / Uygulama Notu
              </label>
              <textarea
                rows={3}
                value={resNote}
                onChange={(e) => setResNote(e.target.value)}
                placeholder="Uygulanan işlem ve hukuki değerlendirme notu..."
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 text-sm text-[var(--md-sys-color-on-surface)]"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[var(--md-sys-color-on-surface)] cursor-pointer">
              <input
                type="checkbox"
                checked={executeTakedown}
                onChange={(e) => setExecuteTakedown(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded accent-[var(--md-sys-color-primary)]"
              />
              <span>
                Hedef içeriği yayından kaldır ve orijinal halini AES-256-GCM şifreli delil arşivi (snapshotJson) olarak sakla
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveCase(null)}
                className="px-4 py-2 rounded-full text-sm text-[var(--md-sys-color-on-surface-variant)]"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={savingCase}
                className="px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-sm font-semibold disabled:opacity-50"
              >
                {savingCase ? "Uygulanıyor..." : "Kaydet ve Uygula"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Encrypted Snapshot Viewer Modal */}
      {snapshotView && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setSnapshotView(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[28px] bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] p-6 space-y-4 shadow-2xl max-h-[85vh] flex flex-col"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--md-sys-color-on-surface)]">
                  Şifreli Delil Arşivi · {snapshotView.requestCode}
                </h2>
                <div className="mt-1 text-xs font-mono text-[var(--md-sys-color-on-surface-variant)]">
                  Bütünlük: {snapshotView.verified ? "SHA-256 Doğrulandı" : "Uyuşmazlık"} ·{" "}
                  {snapshotView.archivedAt ? new Date(snapshotView.archivedAt).toLocaleString("tr-TR") : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSnapshotView(null)}
                className="p-1.5 rounded-full hover:bg-[var(--md-sys-color-surface)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="font-mono text-[11px] break-all rounded-2xl bg-[var(--md-sys-color-surface)] px-3.5 py-2.5 border border-[var(--md-sys-color-outline-variant)]/50">
              SHA-256: {snapshotView.sha256}
            </div>

            <pre className="flex-1 overflow-auto rounded-2xl bg-[var(--md-sys-color-surface)] p-4 text-xs font-mono text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]/50">
              {JSON.stringify(snapshotView.payload, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
