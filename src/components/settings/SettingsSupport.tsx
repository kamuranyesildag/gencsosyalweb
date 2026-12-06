import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { fetchApi } from "../../lib/api";
import { toast } from "../ui/Toast";
import {
  HelpCircle,
  MessageSquare,
  List,
  Send,
  Loader2,
  ChevronRight,
} from "lucide-react";
import { formatTimeAgo } from "../../lib/utils";

interface SettingsSupportProps {
  onBeforeNavigate?: () => void;
}

export function SettingsSupport({ onBeforeNavigate }: SettingsSupportProps = {}) {
  const [activeTab, setActiveTab] = useState<
    "support" | "feedback" | "history"
  >("support");

  return (
    <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-5">
      {/* Segmented Switcher */}
      <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
        {[
          { id: "support", label: "Destek Talebi", icon: HelpCircle },
          { id: "feedback", label: "Öneri & Fikir", icon: MessageSquare },
          { id: "history", label: "Taleplerim", icon: List },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() =>
                setActiveTab(tab.id as "support" | "feedback" | "history")
              }
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                isActive
                  ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-xs"
                  : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div>
        {activeTab === "support" && (
          <SupportForm onSuccess={() => setActiveTab("history")} />
        )}
        {activeTab === "feedback" && (
          <FeedbackForm onSuccess={() => setActiveTab("history")} />
        )}
        {activeTab === "history" && (
          <SupportHistory onBeforeNavigate={onBeforeNavigate} />
        )}
      </div>
    </section>
  );
}

function SupportForm({ onSuccess }: { onSuccess: () => void }) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    category: "technical",
    subject: "",
    description: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.subject.trim().length < 5)
      return toast.error("Konu en az 5 karakter olmalıdır.");
    if (formData.description.trim().length < 10)
      return toast.error("Açıklama en az 10 karakter olmalıdır.");

    setLoading(true);
    try {
      const res = await fetchApi("/support", {
        method: "POST",
        data: formData,
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Destek talebiniz başarıyla oluşturuldu.");
        onSuccess();
      } else {
        toast.error(json.error?.message || "Talep oluşturulamadı.");
      }
    } catch (e) {
      toast.error("Bağlantı hatası.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
            Destek Kategorisi
          </label>
          <select
            value={formData.category}
            onChange={(e) =>
              setFormData({ ...formData, category: e.target.value })
            }
            className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
          >
            <option value="technical">Teknik Sorun</option>
            <option value="account">Hesap / Giriş Problemi</option>
            <option value="post">Gönderi / İçerik Problemi</option>
            <option value="message">Mesajlaşma Problemi</option>
            <option value="security">Güvenlik Bildirimi</option>
            <option value="other">Diğer</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
            Konu Başlığı <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={formData.subject}
            onChange={(e) =>
              setFormData({ ...formData, subject: e.target.value })
            }
            placeholder="Sorununuzu kısaca özetleyin..."
            className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
          Detaylı Açıklama <span className="text-rose-500">*</span>
        </label>
        <textarea
          required
          value={formData.description}
          onChange={(e) =>
            setFormData({ ...formData, description: e.target.value })
          }
          placeholder="Karşılaştığınız sorunu ve adımları ayrıntılı olarak açıklayın..."
          rows={4}
          className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] resize-none"
        />
      </div>

      <div className="flex justify-end pt-2 border-t border-[var(--lg-border)]">
        <button
          type="submit"
          disabled={
            loading ||
            !formData.subject.trim() ||
            !formData.description.trim()
          }
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-sm font-semibold transition-all disabled:opacity-45 shadow-sm cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
          Destek Talebi Gönder
        </button>
      </div>
    </form>
  );
}

function FeedbackForm({ onSuccess }: { onSuccess: () => void }) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    type: "feature",
    title: "",
    description: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.title.trim().length < 5)
      return toast.error("Başlık en az 5 karakter olmalıdır.");
    if (formData.description.trim().length < 10)
      return toast.error("Açıklama en az 10 karakter olmalıdır.");

    setLoading(true);
    try {
      const res = await fetchApi("/feedbacks", {
        method: "POST",
        data: formData,
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Geri bildiriminiz başarıyla gönderildi.");
        onSuccess();
      } else {
        toast.error(json.error?.message || "Gönderilemedi.");
      }
    } catch (e) {
      toast.error("Bağlantı hatası.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
            Geri Bildirim Türü
          </label>
          <select
            value={formData.type}
            onChange={(e) =>
              setFormData({ ...formData, type: e.target.value })
            }
            className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
          >
            <option value="feature">Özellik Önerisi</option>
            <option value="ui_ux">Tasarım &amp; Kullanım Kolaylığı</option>
            <option value="bug">Hata Bildirimi (Bug)</option>
            <option value="performance">Performans &amp; Hız</option>
            <option value="general">Genel Geri Bildirim</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
            Öneri Başlığı <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={formData.title}
            onChange={(e) =>
              setFormData({ ...formData, title: e.target.value })
            }
            placeholder="Fikrinizi kısaca özetleyin..."
            className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
          Açıklama <span className="text-rose-500">*</span>
        </label>
        <textarea
          required
          value={formData.description}
          onChange={(e) =>
            setFormData({ ...formData, description: e.target.value })
          }
          placeholder="Önerinizi veya geliştirmemizi istediğiniz noktayı detaylıca anlatın..."
          rows={4}
          className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] resize-none"
        />
      </div>

      <div className="flex justify-end pt-2 border-t border-[var(--lg-border)]">
        <button
          type="submit"
          disabled={
            loading || !formData.title.trim() || !formData.description.trim()
          }
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-sm font-semibold transition-all disabled:opacity-45 shadow-sm cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
          Geri Bildirim Gönder
        </button>
      </div>
    </form>
  );
}

function SupportHistory({ onBeforeNavigate }: { onBeforeNavigate?: () => void }) {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<any[]>([]);
  const [feedbacks, setFeedbacks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [ticketsRes, feedbacksRes] = await Promise.all([
          fetchApi("/support"),
          fetchApi("/feedbacks"),
        ]);
        const [ticketsJson, feedbacksJson] = await Promise.all([
          ticketsRes.json(),
          feedbacksRes.json(),
        ]);

        if (ticketsJson.success) setTickets(ticketsJson.data || []);
        if (feedbacksJson.success) setFeedbacks(feedbacksJson.data || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "OPEN":
      case "NEW":
        return "bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/25";
      case "IN_PROGRESS":
      case "REVIEWED":
        return "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25";
      case "RESOLVED":
        return "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25";
      default:
        return "bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--lg-border)]";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "OPEN":
        return "Açık";
      case "NEW":
        return "Yeni";
      case "IN_PROGRESS":
        return "İnceleniyor";
      case "REVIEWED":
        return "İncelendi";
      case "RESOLVED":
        return "Çözüldü";
      case "CLOSED":
        return "Kapatıldı";
      case "REJECTED":
        return "Reddedildi";
      default:
        return status;
    }
  };

  if (loading) {
    return (
      <div className="space-y-3 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-20 rounded-2xl bg-[var(--md-sys-color-surface-container)]"
          />
        ))}
      </div>
    );
  }

  const allItems = [
    ...tickets.map((t) => ({ ...t, _type: "ticket" })),
    ...feedbacks.map((f) => ({ ...f, _type: "feedback" })),
  ].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  if (allItems.length === 0) {
    return (
      <div className="p-8 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-center space-y-2">
        <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center justify-center mx-auto text-[var(--md-sys-color-on-surface-variant)]">
          <List className="w-5 h-5" />
        </div>
        <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
          Henüz Kayıtlı Talebiniz Yok
        </h4>
        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto">
          Oluşturduğunuz destek talepleri ve geri bildirimler burada listelenir.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {allItems.map((item) => (
        <div
          key={`${item._type}-${item.id}`}
          onClick={() => {
            if (item._type === "ticket") {
              onBeforeNavigate?.();
              navigate(`/support/${item.id}`);
            }
          }}
          className={`p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-between gap-4 transition-colors ${
            item._type === "ticket"
              ? "hover:border-[var(--md-sys-color-primary)]/40 cursor-pointer"
              : ""
          }`}
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                {item._type === "ticket"
                  ? `Destek #${item.id}`
                  : `Öneri #${item.id}`}
              </span>
              <span
                className={`text-[10.5px] px-2 py-0.5 rounded-full font-bold border ${getStatusBadge(
                  item.status
                )}`}
              >
                {getStatusLabel(item.status)}
              </span>
              <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                • {formatTimeAgo(item.createdAt)}
              </span>
            </div>
            <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
              {item.subject || item.title}
            </h4>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
              {item.description}
            </p>
          </div>

          {item._type === "ticket" && (
            <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
          )}
        </div>
      ))}
    </div>
  );
}
