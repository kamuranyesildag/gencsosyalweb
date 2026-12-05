import React, { useState, useEffect } from "react";
import {
  LifeBuoy,
  Search,
  RefreshCw,
  MessageSquare,
  CheckCircle2,
  Clock,
  XCircle,
  Send,
  ShieldCheck,
  ShieldAlert,
  User as UserIcon,
  Calendar,
  Mail,
  ExternalLink,
  Sparkles,
  Unlock,
  Filter,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { toast } from "../ui/Toast";
import { Avatar } from "../ui/Avatar";
import { Link } from "react-router";

interface SupportTicketUser {
  id: number;
  username: string;
  email: string;
  isActive: boolean;
  isMinor: boolean;
  ageVerificationStatus: string;
  displayName: string | null;
  avatarUrl: string | null;
  birthDate: string | null;
}

interface SupportTicketItem {
  id: number;
  userId: number;
  category: string;
  subject: string;
  description: string;
  status: "OPEN" | "ANSWERED" | "CLOSED";
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  user: SupportTicketUser;
}

interface SupportTicketMessage {
  id: number;
  message: string;
  isAdmin: boolean;
  createdAt: string;
  sender: {
    id: number;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
  };
}

interface AdminSupportProps {
  onResolved?: () => void;
}

const QUICK_TEMPLATES = [
  {
    label: "Yaş Kısıtlaması Kaldırıldı (18+)",
    autoRemoveAgeRestriction: true,
    text: "Merhaba, talebiniz yetkili moderatör ekibimiz tarafından incelenmiştir. Hesabınızdaki yaş kısıtlaması ve çocuk koruma kalkanı kaldırılarak hesabınız 18+ Yetişkin Hesabı statüsüne geçirilmiştir. Keyifli paylaşımlar dileriz.",
  },
  {
    label: "Talebiniz İnceleniyor",
    autoRemoveAgeRestriction: false,
    text: "Merhaba, destek talebiniz ekibimize ulaşmıştır ve teknik inceleme sürecine alınmıştır. En kısa sürede size geri dönüş sağlayacağız.",
  },
  {
    label: "Ek Bilgi Talebi",
    autoRemoveAgeRestriction: false,
    text: "Merhaba, işleminizi tamamlayabilmemiz için lütfen yaşadığınız durumu veya doğrulama detaylarını bu talep üzerinden yanıtlayarak bizimle paylaşır mısınız?",
  },
  {
    label: "Sorun Çözümlendi",
    autoRemoveAgeRestriction: false,
    text: "Merhaba, bildirdiğiniz konu çözümlenmiş ve gerekli güncellemeler hesabınıza tanımlanmıştır. Başka bir sorunuz olursa bizimle her zaman iletişime geçebilirsiniz.",
  },
];

export function AdminSupport({ onResolved }: AdminSupportProps) {
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OPEN" | "ANSWERED" | "CLOSED">("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Selected Ticket Detail State
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [ticketDetail, setTicketDetail] = useState<SupportTicketItem | null>(null);
  const [messages, setMessages] = useState<SupportTicketMessage[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  // Reply State
  const [replyText, setReplyText] = useState("");
  const [replyStatus, setReplyStatus] = useState<"OPEN" | "ANSWERED" | "CLOSED">("ANSWERED");
  const [removeAgeRestrictionOnReply, setRemoveAgeRestrictionOnReply] = useState(false);
  const [overrideBirthDate, setOverrideBirthDate] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);
  const [removingAgeDirect, setRemovingAgeDirect] = useState(false);

  const loadTickets = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      const res = await fetchApi(`/admin/support-tickets?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setTickets(json.data || []);
      } else {
        toast.error(json.error?.message || "Destek talepleri yüklenemedi.");
      }
    } catch {
      toast.error("Destek talepleri alınırken bağlantı hatası oluştu.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, [statusFilter, categoryFilter]);

  const loadTicketDetail = async (id: number) => {
    setSelectedTicketId(id);
    setDetailLoading(true);
    try {
      const res = await fetchApi(`/admin/support-tickets/${id}`);
      const json = await res.json();
      if (json.success) {
        const t: SupportTicketItem = json.data.ticket;
        setTicketDetail(t);
        setMessages(json.data.messages || []);
        setReplyStatus(t.status === "CLOSED" ? "CLOSED" : "ANSWERED");
        setRemoveAgeRestrictionOnReply(Boolean(t.user?.isMinor));
        setOverrideBirthDate(
          t.user?.birthDate ? new Date(t.user.birthDate).toISOString().slice(0, 10) : ""
        );
      } else {
        toast.error(json.error?.message || "Talep detayı alınamadı.");
      }
    } catch {
      toast.error("Talep detayı yüklenirken hata oluştu.");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicketId || !replyText.trim()) return;

    setSubmittingReply(true);
    try {
      const res = await fetchApi(`/admin/support-tickets/${selectedTicketId}/reply`, {
        method: "POST",
        data: {
          message: replyText.trim(),
          status: replyStatus,
          removeAgeRestriction: removeAgeRestrictionOnReply,
          birthDate: overrideBirthDate || undefined,
        },
      });
      const json = await res.json();
      if (json.success) {
        toast.success(json.data?.message || "Yanıt gönderildi.");
        setReplyText("");
        await loadTicketDetail(selectedTicketId);
        await loadTickets();
        onResolved?.();
      } else {
        toast.error(json.error?.message || "Yanıt gönderilemedi.");
      }
    } catch {
      toast.error("Yanıt gönderilirken sunucu hatası oluştu.");
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleUpdateStatus = async (ticketId: number, status: "OPEN" | "ANSWERED" | "CLOSED") => {
    try {
      const res = await fetchApi(`/admin/support-tickets/${ticketId}/status`, {
        method: "PATCH",
        data: { status },
      });
      const json = await res.json();
      if (json.success) {
        toast.success(json.data?.message || "Durum güncellendi.");
        if (selectedTicketId === ticketId) {
          await loadTicketDetail(ticketId);
        }
        await loadTickets();
        onResolved?.();
      } else {
        toast.error(json.error?.message || "Durum güncellenemedi.");
      }
    } catch {
      toast.error("Durum güncellenirken hata oluştu.");
    }
  };

  const handleDirectRemoveAgeRestriction = async (user: SupportTicketUser) => {
    setRemovingAgeDirect(true);
    try {
      const res = await fetchApi(`/admin/users/${user.id}/age-restriction`, {
        method: "PATCH",
        data: {
          mode: "ADULT_18_PLUS",
          birthDate: overrideBirthDate || undefined,
          unlockProfileRestrictions: true,
          clearParentalControl: true,
          adminNote: selectedTicketId
            ? `Destek talebi #${selectedTicketId} incelenerek yaş kısıtlaması kaldırıldı.`
            : "Yönetici tarafından yaş kısıtlaması kaldırıldı.",
        },
      });
      const json = await res.json();
      if (json.success) {
        toast.success(json.data?.message || "Yaş kısıtlaması kaldırıldı.");
        if (selectedTicketId) {
          await loadTicketDetail(selectedTicketId);
        }
        await loadTickets();
        onResolved?.();
      } else {
        toast.error(json.error?.message || "Yaş kısıtlaması kaldırılamadı.");
      }
    } catch {
      toast.error("İşlem sırasında bağlantı hatası oluştu.");
    } finally {
      setRemovingAgeDirect(false);
    }
  };

  const openCount = tickets.filter((t) => t.status === "OPEN").length;
  const answeredCount = tickets.filter((t) => t.status === "ANSWERED").length;
  const closedCount = tickets.filter((t) => t.status === "CLOSED").length;
  const minorTicketCount = tickets.filter((t) => t.user?.isMinor).length;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "OPEN":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25">
            <Clock className="w-3.5 h-3.5" />
            Açık / Yanıt Bekliyor
          </span>
        );
      case "ANSWERED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-500/12 text-blue-700 dark:text-blue-300 border border-blue-500/25">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Yanıtlandı
          </span>
        );
      case "CLOSED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Çözümlendi / Kapalı
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & KPI Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
            <LifeBuoy className="w-6 h-6 text-[var(--md-sys-color-primary)]" />
            Destek Talepleri & Kullanıcı Çözüm Merkezi
          </h2>
          <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-1">
            Kullanıcıların gönderdiği destek biletlerini yanıtlayın, yaş kısıtlaması taleplerini tek tıkla çözümleyin.
          </p>
        </div>

        <button
          onClick={loadTickets}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold transition-all cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Talepleri Yenile
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => setStatusFilter("OPEN")}
          className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === "OPEN"
              ? "bg-amber-500/12 border-amber-500/40"
              : "bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] hover:border-amber-500/30"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-amber-600 dark:text-amber-400">
            <span>Yanıt Bekleyen (Açık)</span>
            <Clock className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black text-[var(--md-sys-color-on-surface)] mt-1.5">{openCount}</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("ANSWERED")}
          className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === "ANSWERED"
              ? "bg-blue-500/12 border-blue-500/40"
              : "bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] hover:border-blue-500/30"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-blue-600 dark:text-blue-400">
            <span>Yanıtlananlar</span>
            <MessageSquare className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black text-[var(--md-sys-color-on-surface)] mt-1.5">{answeredCount}</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("CLOSED")}
          className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === "CLOSED"
              ? "bg-emerald-500/12 border-emerald-500/40"
              : "bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] hover:border-emerald-500/30"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <span>Çözümlenen / Kapalı</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black text-[var(--md-sys-color-on-surface)] mt-1.5">{closedCount}</p>
        </button>

        <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)]">
          <div className="flex items-center justify-between text-xs font-semibold text-rose-600 dark:text-rose-400">
            <span>Yaş Kısıtlamalı Kullanıcı</span>
            <ShieldAlert className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black text-[var(--md-sys-color-on-surface)] mt-1.5">{minorTicketCount}</p>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between bg-[var(--md-sys-color-surface-container-lowest)] p-4 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["ALL", "OPEN", "ANSWERED", "CLOSED"] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                statusFilter === st
                  ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm"
                  : "bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              }`}
            >
              {st === "ALL"
                ? "Tümü"
                : st === "OPEN"
                  ? "Açık Talepler"
                  : st === "ANSWERED"
                    ? "Yanıtlananlar"
                    : "Kapatılanlar"}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Filter className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="pl-8 pr-4 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none"
            >
              <option value="ALL">Tüm Kategoriler</option>
              <option value="Hesap ve Güvenlik">Hesap ve Güvenlik</option>
              <option value="Teknik Sorun">Teknik Sorun</option>
              <option value="Hata Bildirimi">Hata Bildirimi</option>
              <option value="Öneri ve Geri Bildirim">Öneri ve Geri Bildirim</option>
              <option value="Diğer">Diğer</option>
            </select>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadTickets();
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Konu, @kullanıcı veya e-posta ara..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold cursor-pointer"
            >
              Ara
            </button>
          </form>
        </div>
      </div>

      {/* Main Master-Detail Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List of Tickets */}
        <div className="lg:col-span-5 space-y-3">
          {loading ? (
            <div className="p-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-center">
              <RefreshCw className="w-6 h-6 animate-spin text-[var(--md-sys-color-primary)] mx-auto mb-2" />
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">Destek talepleri yükleniyor...</p>
            </div>
          ) : tickets.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-center space-y-2">
              <LifeBuoy className="w-10 h-10 text-[var(--md-sys-color-on-surface-variant)]/50 mx-auto" />
              <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">Destek Talebi Bulunamadı</h3>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                Seçili filtre kriterlerine uygun destek talebi bulunmuyor.
              </p>
            </div>
          ) : (
            tickets.map((t) => {
              const isSelected = selectedTicketId === t.id;
              return (
                <div
                  key={t.id}
                  onClick={() => loadTicketDetail(t.id)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-3 ${
                    isSelected
                      ? "bg-[var(--md-sys-color-primary)]/8 border-[var(--md-sys-color-primary)] shadow-sm"
                      : "bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        url={t.user.avatarUrl}
                        name={t.user.displayName || t.user.username}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                            {t.user.displayName || t.user.username}
                          </span>
                          <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                            @{t.user.username}
                          </span>
                        </div>
                        <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] block truncate">
                          {t.category} • #{t.id}
                        </span>
                      </div>
                    </div>
                    {getStatusBadge(t.status)}
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)] line-clamp-1">
                      {t.subject}
                    </h4>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 mt-1">
                      {t.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[var(--md-sys-color-outline-variant)]/50 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    <div className="flex items-center gap-2">
                      {t.user.isMinor ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/12 text-rose-600 dark:text-rose-300 font-bold">
                          <ShieldAlert className="w-3 h-3" />
                          15-18 Yaş Kısıtlı
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold">
                          <ShieldCheck className="w-3 h-3" />
                          18+ Yetişkin
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="w-3 h-3" />
                        {t.messageCount} yanıt
                      </span>
                    </div>
                    <span>{new Date(t.updatedAt || t.createdAt).toLocaleDateString("tr-TR")}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Detail & Conversation Panel */}
        <div className="lg:col-span-7">
          {!selectedTicketId ? (
            <div className="p-12 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-center space-y-3">
              <MessageSquare className="w-12 h-12 text-[var(--md-sys-color-on-surface-variant)]/40 mx-auto" />
              <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                İncelemek İçin Bir Destek Talebi Seçin
              </h3>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] max-w-md mx-auto">
                Sol taraftaki listeden bir destek talebine tıklayarak kullanıcının mesajlarını okuyabilir, yanıt gönderebilir veya yaş kısıtlamasını kaldırabilirsiniz.
              </p>
            </div>
          ) : detailLoading || !ticketDetail ? (
            <div className="p-12 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-center">
              <RefreshCw className="w-6 h-6 animate-spin text-[var(--md-sys-color-primary)] mx-auto mb-2" />
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">Talep detayları yükleniyor...</p>
            </div>
          ) : (
            <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] overflow-hidden space-y-0">
              {/* Top Ticket Header */}
              <div className="p-5 bg-[var(--md-sys-color-surface-container)]/50 border-b border-[var(--md-sys-color-outline-variant)] space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      <span className="font-bold text-[var(--md-sys-color-primary)]">Talep #{ticketDetail.id}</span>
                      <span>•</span>
                      <span>{ticketDetail.category}</span>
                      <span>•</span>
                      <span>{new Date(ticketDetail.createdAt).toLocaleString("tr-TR")}</span>
                    </div>
                    <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] mt-1">
                      {ticketDetail.subject}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    {getStatusBadge(ticketDetail.status)}
                    {ticketDetail.status !== "CLOSED" ? (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(ticketDetail.id, "CLOSED")}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        Çözümlendi Olarak Kapat
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(ticketDetail.id, "OPEN")}
                        className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        Talebi Yeniden Aç
                      </button>
                    )}
                  </div>
                </div>

                {/* User Summary & 1-Click Age Restriction Removal Bar */}
                <div className="p-3.5 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar
                      url={ticketDetail.user.avatarUrl}
                      name={ticketDetail.user.displayName || ticketDetail.user.username}
                      size="md"
                    />
                    <div className="space-y-0.5 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                          {ticketDetail.user.displayName || ticketDetail.user.username}
                        </span>
                        <Link
                          to={`/${ticketDetail.user.username}`}
                          target="_blank"
                          className="text-[var(--md-sys-color-primary)] hover:underline inline-flex items-center gap-0.5 font-medium"
                        >
                          @{ticketDetail.user.username}
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3 h-3" />
                          {ticketDetail.user.email}
                        </span>
                        {ticketDetail.user.birthDate && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Doğum Tarihi: {new Date(ticketDetail.user.birthDate).toLocaleDateString("tr-TR")}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {ticketDetail.user.isMinor ? (
                      <button
                        type="button"
                        disabled={removingAgeDirect}
                        onClick={() => handleDirectRemoveAgeRestriction(ticketDetail.user)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        {removingAgeDirect ? "Kaldırılıyor..." : "Yaş Kısıtlamasını Kaldır (18+)"}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-xs font-bold">
                        <ShieldCheck className="w-4 h-4" />
                        18+ Yetişkin Hesabı (Kısıtlama Yok)
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Conversation Thread */}
              <div className="p-5 space-y-4 max-h-[420px] overflow-y-auto">
                {/* Original Ticket Description */}
                <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)]/60 border border-[var(--md-sys-color-outline-variant)] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                      <UserIcon className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                      {ticketDetail.user.displayName || ticketDetail.user.username} (Talep Açılışı)
                    </span>
                    <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      {new Date(ticketDetail.createdAt).toLocaleString("tr-TR")}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--md-sys-color-on-surface)] whitespace-pre-wrap leading-relaxed">
                    {ticketDetail.description}
                  </p>
                </div>

                {/* Subsequent Messages */}
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-4 rounded-2xl border space-y-2 ${
                      msg.isAdmin
                        ? "bg-[var(--md-sys-color-primary)]/10 border-[var(--md-sys-color-primary)]/30 ml-4 sm:ml-8"
                        : "bg-[var(--md-sys-color-surface-container)]/40 border-[var(--md-sys-color-outline-variant)] mr-4 sm:mr-8"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                        {msg.isAdmin ? (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                            <span>{msg.sender.displayName || msg.sender.username} (Destek Ekibi)</span>
                          </>
                        ) : (
                          <>
                            <UserIcon className="w-3.5 h-3.5" />
                            <span>{msg.sender.displayName || msg.sender.username}</span>
                          </>
                        )}
                      </span>
                      <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                        {new Date(msg.createdAt).toLocaleString("tr-TR")}
                      </span>
                    </div>
                    <p className="text-sm text-[var(--md-sys-color-on-surface)] whitespace-pre-wrap leading-relaxed">
                      {msg.message}
                    </p>
                  </div>
                ))}
              </div>

              {/* Admin Reply Box */}
              <form
                onSubmit={handleSendReply}
                className="p-5 bg-[var(--md-sys-color-surface-container)]/30 border-t border-[var(--md-sys-color-outline-variant)] space-y-4"
              >
                {/* Quick Reply Templates */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                    Hazır Yanıt Şablonları
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => {
                          setReplyText(tpl.text);
                          if (tpl.autoRemoveAgeRestriction) {
                            setRemoveAgeRestrictionOnReply(true);
                            setReplyStatus("CLOSED");
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] text-xs font-medium text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={3}
                  required
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Kullanıcıya gönderilecek destek yanıtını yazın (E-posta ve bildirim olarak da iletilir)..."
                  className="w-full p-3.5 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-sm text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)] resize-y"
                />

                {/* Age Restriction Unlocker Toggle inside Reply */}
                <div className="p-3.5 rounded-xl bg-emerald-500/8 border border-emerald-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <label className="flex items-start sm:items-center gap-2.5 cursor-pointer text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
                    <input
                      type="checkbox"
                      checked={removeAgeRestrictionOnReply}
                      onChange={(e) => setRemoveAgeRestrictionOnReply(e.target.checked)}
                      className="w-4 h-4 rounded accent-emerald-600 mt-0.5 sm:mt-0"
                    />
                    <span>
                      Yanıtla birlikte kullanıcının <strong>yaş kısıtlamasını kaldır</strong> ve <strong>18+ Yetişkin Hesabı</strong> yap
                    </span>
                  </label>

                  {removeAgeRestrictionOnReply && (
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                        Doğum Tarihi:
                      </span>
                      <input
                        type="date"
                        value={overrideBirthDate}
                        onChange={(e) => setOverrideBirthDate(e.target.value)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-xs text-[var(--md-sys-color-on-surface)]"
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                      Yanıt Sonrası Durum:
                    </span>
                    <select
                      value={replyStatus}
                      onChange={(e) => setReplyStatus(e.target.value as any)}
                      className="px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                    >
                      <option value="ANSWERED">Yanıtlandı Olarak İşaretle</option>
                      <option value="CLOSED">Çözümlendi & Kapat</option>
                      <option value="OPEN">Açık Bırak</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={submittingReply || !replyText.trim()}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-bold transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    {submittingReply
                      ? "Gönderiliyor..."
                      : removeAgeRestrictionOnReply
                        ? "Yanıtı Gönder & Yaş Kısıtlamasını Kaldır"
                        : "Yanıtı Gönder"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
