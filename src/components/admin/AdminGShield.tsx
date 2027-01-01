import React, { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  FlaskConical,
  History,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Scale,
  Settings2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  UserX,
  X,
  XCircle,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { toast } from "../ui/Toast";
import { confirmDialog } from "../ui/ConfirmDialog";
import { pageInVariants } from "../../lib/motion";
import { cn } from "../../lib/utils";

type QueueTab = "review" | "blocked" | "critical" | "appeals" | "sandbox" | "settings";

interface GShieldMetrics {
  scannedToday: number;
  blockedToday: number;
  reviewPending: number;
  criticalAlerts: number;
  openAppeals: number;
  avgLatencyMs: number;
  fallbackRate: number;
}

interface GShieldConfigState {
  sensitivityPreset: "LOW" | "BALANCED" | "STRICT";
  warnThreshold: number;
  reviewThreshold: number;
  blockThreshold: number;
  aiTimeoutMs: number;
  failOpenEnabled: boolean;
  adminBypassEnabled: boolean;
  duplicateSpamWindowSec: number;
  duplicateSpamMaxRepeat: number;
  customBannedWords: string[];
  customWhitelistWords: string[];
  blockedDomains: string[];
}

interface QueueLogItem {
  id: number;
  userId: number | null;
  targetType: string;
  targetId: string | null;
  contentSnapshot: string;
  normalizedContent: string;
  riskScore: number;
  confidence: number;
  primaryCategory: string;
  categoryLabelTr: string;
  matchedCategories: string[];
  action: string;
  reasonTr: string;
  aiProvider: string;
  fallbackUsed: boolean;
  latencyMs: number;
  reviewStatus: string;
  createdAt: string;
  username: string | null;
  displayName: string | null;
}

interface AppealItem {
  id: number;
  userId: number;
  logId: number;
  userExplanation: string;
  status: string;
  adminNote: string | null;
  createdAt: string;
  username: string | null;
  displayName: string | null;
  contentSnapshot: string | null;
  riskScore: number | null;
  primaryCategory: string | null;
  reasonTr: string | null;
}

function TagEditor({
  label,
  placeholder,
  values,
  onChange,
}: {
  label: string;
  placeholder: string;
  values: string[];
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const addTag = () => {
    const clean = draft.trim().toLowerCase();
    if (clean.length < 2) return;
    if (!values.includes(clean)) {
      onChange([...values, clean]);
    }
    setDraft("");
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-zinc-200">{label}</label>
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addTag();
            }
          }}
          placeholder={placeholder}
          className="flex-1 h-9 px-3 rounded-xl bg-[#18181B] border border-zinc-800 text-xs text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
        />
        <button
          type="button"
          onClick={addTag}
          className="h-9 px-3 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Ekle</span>
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5 min-h-[28px]">
        {values.length === 0 ? (
          <span className="text-[11px] text-zinc-500">Henüz kayıt eklenmedi.</span>
        ) : (
          values.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#18181B] border border-zinc-700/80 text-[11px] font-medium text-zinc-200"
            >
              <span>{tag}</span>
              <button
                type="button"
                onClick={() => onChange(values.filter((v) => v !== tag))}
                className="text-zinc-400 hover:text-rose-400 cursor-pointer"
                aria-label={`${tag} sil`}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))
        )}
      </div>
    </div>
  );
}

export function AdminGShield() {
  const [activeTab, setActiveTab] = useState<QueueTab>("review");
  const [metrics, setMetrics] = useState<GShieldMetrics | null>(null);
  const [config, setConfig] = useState<GShieldConfigState | null>(null);
  const [queueItems, setQueueItems] = useState<QueueLogItem[]>([]);
  const [appeals, setAppeals] = useState<AppealItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);

  // User history modal
  const [historyModal, setHistoryModal] = useState<{
    username: string;
    data: any;
  } | null>(null);

  // Live Sandbox
  const [sandboxText, setSandboxText] = useState("");
  const [sandboxTarget, setSandboxTarget] = useState("POST");
  const [sandboxLoading, setSandboxLoading] = useState(false);
  const [sandboxResult, setSandboxResult] = useState<any>(null);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetchApi("/g-shield/admin/overview");
      const json = await res.json();
      if (json.success) {
        setMetrics(json.data.metrics);
        setConfig(json.data.config);
      }
    } catch (e) {
      console.error("G-Shield overview error:", e);
    }
  }, []);

  const loadTabData = useCallback(async (tab: QueueTab) => {
    if (tab === "sandbox" || tab === "settings") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (tab === "appeals") {
        const res = await fetchApi("/g-shield/admin/appeals");
        const json = await res.json();
        if (json.success) setAppeals(json.data || []);
      } else {
        const res = await fetchApi(`/g-shield/admin/queue?tab=${tab}&limit=60`);
        const json = await res.json();
        if (json.success) setQueueItems(json.data || []);
      }
    } catch (e) {
      console.error("G-Shield queue error:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadTabData(activeTab);
  }, [activeTab, loadTabData]);

  const handleLogAction = async (
    logId: number,
    action: "APPROVE_SAFE" | "REMOVE_AND_WARN" | "MUTE_1H" | "MUTE_24H" | "SUSPEND_7D",
    label: string
  ) => {
    const ok = await confirmDialog({
      title: `G-Shield İşlemi: ${label}`,
      message: `Kayıt #${logId} için "${label}" işlemini uygulamak istediğinize emin misiniz?`,
      confirmLabel: label,
      variant: action === "APPROVE_SAFE" ? "primary" : "danger",
    });
    if (!ok) return;

    try {
      const res = await fetchApi(`/g-shield/admin/logs/${logId}/action`, {
        method: "POST",
        data: { action },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        toast.success(json.data?.message || "İşlem uygulandı.");
        setQueueItems((prev) => prev.filter((item) => item.id !== logId));
        loadOverview();
      } else {
        toast.error(json.error?.message || "İşlem başarısız.");
      }
    } catch {
      toast.error("Bağlantı hatası.");
    }
  };

  const handleViewUserHistory = async (userId: number | null, username: string | null) => {
    if (!userId) return;
    try {
      const res = await fetchApi(`/g-shield/admin/users/${userId}/history`);
      const json = await res.json();
      if (json.success) {
        setHistoryModal({ username: username || `#${userId}`, data: json.data });
      }
    } catch {
      toast.error("Kullanıcı geçmişi alınamadı.");
    }
  };

  const handleResolveAppeal = async (
    appealId: number,
    status: "ACCEPTED" | "REJECTED"
  ) => {
    try {
      const res = await fetchApi(`/g-shield/admin/appeals/${appealId}/resolve`, {
        method: "POST",
        data: {
          status,
          adminNote:
            status === "ACCEPTED"
              ? "Yanlış pozitif doğrulandı, ceza kaldırıldı."
              : "Topluluk kuralları ihlali moderatör incelemesiyle onaylandı.",
        },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        toast.success(
          status === "ACCEPTED" ? "İtiraz kabul edildi." : "İtiraz reddedildi."
        );
        loadTabData("appeals");
        loadOverview();
      } else {
        toast.error(json.error?.message || "İşlem başarısız.");
      }
    } catch {
      toast.error("Bağlantı hatası.");
    }
  };

  const handleRunSandbox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sandboxText.trim()) return;
    setSandboxLoading(true);
    try {
      const res = await fetchApi("/g-shield/admin/test", {
        method: "POST",
        data: { content: sandboxText.trim(), targetType: sandboxTarget },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setSandboxResult(json.data);
      } else {
        toast.error(json.error?.message || "Test başarısız.");
      }
    } catch {
      toast.error("Bağlantı hatası.");
    } finally {
      setSandboxLoading(false);
    }
  };

  const handleApplyPreset = (preset: "LOW" | "BALANCED" | "STRICT") => {
    if (!config) return;
    const map = {
      LOW: { warnThreshold: 45, reviewThreshold: 68, blockThreshold: 88 },
      BALANCED: { warnThreshold: 35, reviewThreshold: 55, blockThreshold: 80 },
      STRICT: { warnThreshold: 25, reviewThreshold: 42, blockThreshold: 68 },
    }[preset];
    setConfig({ ...config, sensitivityPreset: preset, ...map });
  };

  const handleSaveConfig = async () => {
    if (!config) return;
    setSavingConfig(true);
    try {
      const res = await fetchApi("/g-shield/admin/config", {
        method: "PUT",
        data: config,
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setConfig(json.data);
        toast.success("G-Shield politika ayarları canlıya alındı.");
      } else {
        toast.error(json.error?.message || "Ayarlar kaydedilemedi.");
      }
    } catch {
      toast.error("Bağlantı hatası.");
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <motion.div
      variants={pageInVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6 text-zinc-100"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-[#4ADE80] flex items-center justify-center">
            <ShieldCheck className="w-5.5 h-5.5" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              G-Shield Komuta Merkezi
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Genç AI destekli 4 katmanlı moderasyon, kademeli uyarı ve itiraz
              yönetimi
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            loadOverview();
            loadTabData(activeTab);
          }}
          className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 cursor-pointer self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Yenile</span>
        </button>
      </div>

      {/* KPI Summary Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          {
            label: "Bugün Taranan",
            value: metrics?.scannedToday ?? 0,
            icon: Activity,
            accent: "text-[#4ADE80]",
          },
          {
            label: "Engellenen",
            value: metrics?.blockedToday ?? 0,
            icon: ShieldAlert,
            accent: "text-rose-400",
          },
          {
            label: "İnceleme Bekleyen",
            value: metrics?.reviewPending ?? 0,
            icon: AlertTriangle,
            accent: "text-amber-400",
          },
          {
            label: "Açık İtirazlar",
            value: metrics?.openAppeals ?? 0,
            icon: Scale,
            accent: "text-indigo-400",
          },
          {
            label: "Ort. AI Gecikmesi",
            value: `${metrics?.avgLatencyMs ?? 0} ms`,
            icon: Cpu,
            accent: "text-sky-400",
          },
          {
            label: "Fallback Oranı",
            value: `%${metrics?.fallbackRate ?? 0}`,
            icon: Clock,
            accent: "text-zinc-300",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl bg-[#09090B] border border-zinc-800 p-4 flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-400">
                  {kpi.label}
                </span>
                <Icon className={cn("w-4 h-4", kpi.accent)} />
              </div>
              <span className="text-xl font-extrabold text-white tabular-nums tracking-tight">
                {kpi.value}
              </span>
            </div>
          );
        })}
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-3">
        {[
          {
            id: "review" as QueueTab,
            label: "İnceleme Bekleyenler",
            badge: metrics?.reviewPending,
            icon: AlertTriangle,
          },
          { id: "blocked" as QueueTab, label: "Otomatik Engellenenler", icon: XCircle },
          {
            id: "critical" as QueueTab,
            label: "Kritik / Çocuk Güvenliği",
            badge: metrics?.criticalAlerts,
            danger: true,
            icon: AlertOctagon,
          },
          {
            id: "appeals" as QueueTab,
            label: "Kullanıcı İtirazları",
            badge: metrics?.openAppeals,
            icon: Scale,
          },
          { id: "sandbox" as QueueTab, label: "Canlı Test Kutusu", icon: FlaskConical },
          { id: "settings" as QueueTab, label: "Ayarlar & Kurallar", icon: Settings2 },
        ].map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={cn(
                "inline-flex items-center gap-2 h-9 px-3.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer",
                isActive
                  ? t.danger
                    ? "bg-rose-500/20 border-rose-500/40 text-rose-300"
                    : "bg-[#4ADE80]/15 border-[#4ADE80]/40 text-[#4ADE80]"
                  : "bg-[#09090B] border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700"
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {typeof t.badge === "number" && t.badge > 0 && (
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums",
                    t.danger
                      ? "bg-rose-500 text-white"
                      : "bg-zinc-800 text-zinc-200"
                  )}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT: QUEUES */}
      {(activeTab === "review" ||
        activeTab === "blocked" ||
        activeTab === "critical") && (
        <div className="space-y-3">
          {loading ? (
            <div className="p-10 text-center text-zinc-400 text-sm">
              Yükleniyor...
            </div>
          ) : queueItems.length === 0 ? (
            <div className="rounded-2xl bg-[#09090B] border border-zinc-800 p-10 text-center flex flex-col items-center">
              <ShieldCheck className="w-10 h-10 text-[#4ADE80] mb-3" />
              <h3 className="text-sm font-bold text-white">Kuyruk Tertemiz</h3>
              <p className="text-xs text-zinc-400 mt-1">
                Bu sekmede işlem bekleyen G-Shield kaydı bulunmuyor.
              </p>
            </div>
          ) : (
            queueItems.map((item) => {
              const isCritical =
                item.primaryCategory === "CHILD_SAFETY" ||
                item.primaryCategory === "SELF_HARM";
              return (
                <div
                  key={item.id}
                  className={cn(
                    "rounded-2xl bg-[#09090B] border p-4 sm:p-5 space-y-3",
                    isCritical
                      ? "border-rose-500/50 bg-rose-950/15"
                      : "border-zinc-800"
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-xs font-mono text-zinc-500">
                        #{item.id}
                      </span>
                      <span className="text-sm font-bold text-white">
                        {item.displayName || item.username || "Anonim"}
                      </span>
                      {item.username && (
                        <span className="text-xs text-zinc-400">
                          @{item.username}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-[10.5px] font-semibold text-zinc-300">
                        {item.targetType}
                      </span>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-md text-[10.5px] font-bold border",
                          isCritical || item.riskScore >= 80
                            ? "bg-rose-500/15 border-rose-500/35 text-rose-300"
                            : item.riskScore >= 55
                            ? "bg-amber-500/15 border-amber-500/35 text-amber-300"
                            : "bg-indigo-500/15 border-indigo-500/35 text-indigo-300"
                        )}
                      >
                        {item.categoryLabelTr} · Risk {item.riskScore}/100
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-500 tabular-nums">
                      {item.aiProvider}
                      {item.fallbackUsed ? " (Fallback)" : ""} · {item.latencyMs}ms ·{" "}
                      {new Date(item.createdAt).toLocaleString("tr-TR")}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#18181B] border border-zinc-800 p-3.5 text-sm text-zinc-100 whitespace-pre-wrap break-words">
                    {item.contentSnapshot || "(Boş metin)"}
                  </div>

                  <p className="text-xs text-zinc-400">
                    <strong className="text-zinc-300">G-Shield Gerekçesi:</strong>{" "}
                    {item.reasonTr}
                  </p>

                  <div className="pt-3 border-t border-zinc-800/80 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleLogAction(
                          item.id,
                          "APPROVE_SAFE",
                          "Onayla (Yanlış Pozitif)"
                        )
                      }
                      className="h-8 px-3 rounded-lg bg-[#4ADE80]/15 hover:bg-[#4ADE80]/25 border border-[#4ADE80]/30 text-[#4ADE80] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Onayla (Yanlış Pozitif)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleLogAction(
                          item.id,
                          "REMOVE_AND_WARN",
                          "İçeriği Kaldır & Uyar"
                        )
                      }
                      className="h-8 px-3 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold cursor-pointer"
                    >
                      İçeriği Kaldır & Uyar
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleLogAction(item.id, "MUTE_1H", "1s Sustur")
                      }
                      className="h-8 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold cursor-pointer"
                    >
                      1s Sustur
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleLogAction(item.id, "MUTE_24H", "24s Sustur")
                      }
                      className="h-8 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold cursor-pointer"
                    >
                      24s Sustur
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleLogAction(item.id, "SUSPEND_7D", "Hesabı Askıya Al")
                      }
                      className="h-8 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <UserX className="w-3.5 h-3.5" />
                      <span>Hesabı Askıya Al</span>
                    </button>
                    {item.userId && (
                      <button
                        type="button"
                        onClick={() =>
                          handleViewUserHistory(item.userId, item.username)
                        }
                        className="ml-auto h-8 px-3 rounded-lg bg-[#18181B] hover:bg-zinc-800 border border-zinc-700 text-zinc-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5" />
                        <span>Kullanıcı Geçmişi</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB CONTENT: APPEALS */}
      {activeTab === "appeals" && (
        <div className="space-y-3">
          {loading ? (
            <div className="p-10 text-center text-zinc-400 text-sm">
              Yükleniyor...
            </div>
          ) : appeals.length === 0 ? (
            <div className="rounded-2xl bg-[#09090B] border border-zinc-800 p-10 text-center">
              <Scale className="w-9 h-9 text-indigo-400 mx-auto mb-2.5" />
              <p className="text-sm font-bold text-white">Açık İtiraz Yok</p>
            </div>
          ) : (
            appeals.map((a) => (
              <div
                key={a.id}
                className="rounded-2xl bg-[#09090B] border border-zinc-800 p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">
                      {a.displayName || a.username || `Kullanıcı #${a.userId}`}
                    </span>
                    <span className="text-xs text-zinc-400">
                      Kayıt #{a.logId} · {a.primaryCategory} (Risk {a.riskScore})
                    </span>
                  </div>
                  <span
                    className={cn(
                      "px-2.5 py-0.5 rounded-full text-[11px] font-bold",
                      a.status === "PENDING"
                        ? "bg-amber-500/15 text-amber-300"
                        : a.status === "ACCEPTED"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-rose-500/15 text-rose-300"
                    )}
                  >
                    {a.status}
                  </span>
                </div>

                {a.contentSnapshot && (
                  <div className="rounded-xl bg-[#18181B] border border-zinc-800 p-3 text-xs text-zinc-400">
                    <strong className="text-zinc-300">İçerik:</strong>{" "}
                    {a.contentSnapshot}
                  </div>
                )}

                <div className="rounded-xl bg-indigo-500/10 border border-indigo-500/25 p-3 text-sm text-indigo-100">
                  <strong className="text-indigo-300 text-xs block mb-1">
                    Kullanıcı İtiraz Açıklaması:
                  </strong>
                  {a.userExplanation}
                </div>

                {a.status === "PENDING" && (
                  <div className="flex gap-2 justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => handleResolveAppeal(a.id, "REJECTED")}
                      className="h-8 px-3.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer"
                    >
                      İtirazı Reddet
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveAppeal(a.id, "ACCEPTED")}
                      className="h-8 px-3.5 rounded-lg bg-[#4ADE80] hover:bg-emerald-400 text-[#09090B] text-xs font-bold cursor-pointer"
                    >
                      Kabul Et & Cezayı Kaldır
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB CONTENT: LIVE SANDBOX TEST BOX */}
      {activeTab === "sandbox" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={handleRunSandbox}
            className="rounded-2xl bg-[#09090B] border border-zinc-800 p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4.5 h-4.5 text-[#4ADE80]" />
              <h3 className="text-sm font-bold text-white">
                Canlı G-Shield Test Kutusu (Sandbox)
              </h3>
            </div>
            <p className="text-xs text-zinc-400">
              Veritabanına ceza yazmadan Katman 1 yerel ön filtreyi ve Genç AI
              semantik moderasyonunu canlı test edin.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Hedef Türü
              </label>
              <select
                value={sandboxTarget}
                onChange={(e) => setSandboxTarget(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-[#18181B] border border-zinc-800 text-xs text-white"
              >
                <option value="POST">POST (Gönderi)</option>
                <option value="COMMENT">COMMENT (Yorum)</option>
                <option value="MESSAGE">MESSAGE (Mesaj)</option>
                <option value="STORY">STORY (Hikâye)</option>
                <option value="PROFILE_BIO">PROFILE_BIO (Biyografi)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Örnek Metin
              </label>
              <textarea
                rows={5}
                value={sandboxText}
                onChange={(e) => setSandboxText(e.target.value)}
                placeholder="Örn: 'Maçta rakibi fena ezdim!' veya 'a.m.k s1k1m'..."
                className="w-full rounded-xl bg-[#18181B] border border-zinc-800 focus:border-[#4ADE80] focus:outline-none p-3 text-sm text-white placeholder:text-zinc-500"
              />
            </div>

            <button
              type="submit"
              disabled={sandboxLoading || !sandboxText.trim()}
              className="w-full h-10 rounded-xl bg-[#4ADE80] hover:bg-emerald-400 text-[#09090B] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {sandboxLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Shield className="w-4 h-4" />
              )}
              <span>G-Shield ile Test Et</span>
            </button>
          </form>

          <div className="rounded-2xl bg-[#09090B] border border-zinc-800 p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">Analiz Sonucu & Önizleme</h3>
            {!sandboxResult ? (
              <p className="text-xs text-zinc-500">
                Test etmek için soldan bir metin girip butona basın.
              </p>
            ) : (
              <div className="space-y-3.5 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-[#18181B] border border-zinc-800 p-3">
                    <span className="text-zinc-400 block">Karar (Action)</span>
                    <span className="text-base font-extrabold text-[#4ADE80]">
                      {sandboxResult.action}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#18181B] border border-zinc-800 p-3">
                    <span className="text-zinc-400 block">Risk Skoru</span>
                    <span className="text-base font-extrabold text-white tabular-nums">
                      {sandboxResult.riskScore} / 100
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#18181B] border border-zinc-800 p-3">
                    <span className="text-zinc-400 block">Kategori</span>
                    <span className="font-bold text-white">
                      {sandboxResult.categoryLabelTr}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#18181B] border border-zinc-800 p-3">
                    <span className="text-zinc-400 block">Motor & Gecikme</span>
                    <span className="font-bold text-white tabular-nums">
                      {sandboxResult.aiProvider} · {sandboxResult.latencyMs} ms
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#18181B] border border-zinc-800 p-3 space-y-1">
                  <span className="text-zinc-400 font-semibold block">
                    Katman 1 Normalizasyon & Sinyaller
                  </span>
                  <code className="block text-[11px] text-emerald-300 break-all">
                    {sandboxResult.localFilter?.normalizedContent || "-"}
                  </code>
                  <span className="text-[11px] text-zinc-400 block">
                    Yerel Skor: {sandboxResult.localFilter?.riskScore} · Sinyaller:{" "}
                    {(sandboxResult.localFilter?.matchedSignals || []).join(", ") ||
                      "Yok"}
                  </span>
                </div>

                <div className="rounded-xl bg-[#18181B] border border-zinc-700 p-3.5 space-y-1">
                  <span className="text-[10.5px] uppercase tracking-wider text-zinc-400 font-bold">
                    Kullanıcı Uyarı Önizlemesi
                  </span>
                  <div className="text-sm font-bold text-white">
                    {sandboxResult.previewPayload?.title}
                  </div>
                  <p className="text-zinc-300 leading-relaxed">
                    {sandboxResult.previewPayload?.message}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT: SETTINGS & RULES */}
      {activeTab === "settings" && config && (
        <div className="rounded-2xl bg-[#09090B] border border-zinc-800 p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <Sliders className="w-4.5 h-4.5 text-[#4ADE80]" />
              <h3 className="text-sm font-bold text-white">
                Hassasiyet Profili & Karar Eşikleri
              </h3>
            </div>
            <div className="flex gap-2">
              {(["LOW", "BALANCED", "STRICT"] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className={cn(
                    "h-8 px-3 rounded-lg text-xs font-semibold border cursor-pointer",
                    config.sensitivityPreset === preset
                      ? "bg-[#4ADE80]/15 border-[#4ADE80]/40 text-[#4ADE80]"
                      : "bg-[#18181B] border-zinc-800 text-zinc-400"
                  )}
                >
                  {preset === "LOW"
                    ? "Düşük"
                    : preset === "BALANCED"
                    ? "Dengeli"
                    : "Sıkı"}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                key: "warnThreshold" as const,
                label: "Uyarı Eşiği (WARN)",
                min: 10,
                max: 65,
              },
              {
                key: "reviewThreshold" as const,
                label: "İnceleme Eşiği (REVIEW)",
                min: 25,
                max: 80,
              },
              {
                key: "blockThreshold" as const,
                label: "Engelleme Eşiği (BLOCK)",
                min: 45,
                max: 98,
              },
            ].map((s) => (
              <div
                key={s.key}
                className="rounded-xl bg-[#18181B] border border-zinc-800 p-4 space-y-2"
              >
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-zinc-300">{s.label}</span>
                  <span className="font-mono font-bold text-[#4ADE80]">
                    {config[s.key]}
                  </span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  value={config[s.key]}
                  onChange={(e) =>
                    setConfig({ ...config, [s.key]: Number(e.target.value) })
                  }
                  className="w-full accent-[#4ADE80]"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex items-center justify-between rounded-xl bg-[#18181B] border border-zinc-800 p-4 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-white block">
                  Fail-Open Koruması
                </span>
                <span className="text-[11px] text-zinc-400">
                  Genç AI zaman aşımında yerel Katman 1 motoruna düşer, sistemi
                  kilitlemez.
                </span>
              </div>
              <input
                type="checkbox"
                checked={config.failOpenEnabled}
                onChange={(e) =>
                  setConfig({ ...config, failOpenEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-[#4ADE80]"
              />
            </label>

            <div className="rounded-xl bg-[#18181B] border border-zinc-800 p-4 grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                  Spam Penceresi (sn)
                </label>
                <input
                  type="number"
                  min={15}
                  max={600}
                  value={config.duplicateSpamWindowSec}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      duplicateSpamWindowSec: Number(e.target.value) || 90,
                    })
                  }
                  className="w-full h-8 px-2.5 rounded-lg bg-[#09090B] border border-zinc-700 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                  Maks. Tekrar Sayısı
                </label>
                <input
                  type="number"
                  min={2}
                  max={10}
                  value={config.duplicateSpamMaxRepeat}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      duplicateSpamMaxRepeat: Number(e.target.value) || 3,
                    })
                  }
                  className="w-full h-8 px-2.5 rounded-lg bg-[#09090B] border border-zinc-700 text-xs text-white"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <TagEditor
              label="Özel Kara Liste Kelimeleri"
              placeholder="Kelime ekle..."
              values={config.customBannedWords}
              onChange={(next) =>
                setConfig({ ...config, customBannedWords: next })
              }
            />
            <TagEditor
              label="Beyaz Liste (Yanlış Pozitif Koruması)"
              placeholder="Masum kelime ekle..."
              values={config.customWhitelistWords}
              onChange={(next) =>
                setConfig({ ...config, customWhitelistWords: next })
              }
            />
            <TagEditor
              label="Engelli Alan Adları (Domain)"
              placeholder="Örn: spam-site.xyz"
              values={config.blockedDomains}
              onChange={(next) =>
                setConfig({ ...config, blockedDomains: next })
              }
            />
          </div>

          <div className="flex justify-end pt-3 border-t border-zinc-800">
            <button
              type="button"
              disabled={savingConfig}
              onClick={handleSaveConfig}
              className="h-10 px-5 rounded-xl bg-[#4ADE80] hover:bg-emerald-400 text-[#09090B] text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {savingConfig ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Politikayı Kaydet</span>
            </button>
          </div>
        </div>
      )}

      {/* USER HISTORY MODAL */}
      {historyModal && (
        <div className="fixed inset-0 z-[120] bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[80vh] overflow-y-auto rounded-2xl bg-[#09090B] border border-zinc-800 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h4 className="text-sm font-bold text-white">
                  @{historyModal.username} — G-Shield Geçmişi
                </h4>
                <p className="text-xs text-zinc-400">
                  Aktif Puan: {historyModal.data.status?.activeStrikePoints ?? 0} / 10 ·
                  Seviye {historyModal.data.status?.level ?? 0}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModal(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <h5 className="text-xs font-bold text-zinc-300">
                Uyarı & Ceza Kayıtları ({historyModal.data.strikes?.length ?? 0})
              </h5>
              {(historyModal.data.strikes || []).map((st: any) => (
                <div
                  key={st.id}
                  className="rounded-xl bg-[#18181B] border border-zinc-800 p-3 text-xs space-y-1"
                >
                  <div className="flex justify-between font-bold text-white">
                    <span>{st.warningTitle}</span>
                    <span className="text-amber-400">+{st.strikePoints} puan</span>
                  </div>
                  <p className="text-zinc-400">{st.warningMessage}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
