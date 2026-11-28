import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router";
import { fetchApi } from "../lib/api";
import { ArrowLeft, Send, CheckCircle } from "lucide-react";
import { formatTimeAgo } from "../lib/utils";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { toast } from "../components/ui/Toast";
import { useAuthStore } from "../context/useAuth";
import { useSEO } from "../hooks/useSEO";

export function SupportDetail() {
  useSEO({
    allowIndexing: false,
    title: "Destek Talebi | Genç Sosyal",
    canonicalPath: "/settings"
  });

  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [ticket, setTicket] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const loadTicket = async () => {
      try {
        const res = await fetchApi(`/support/${id}`);
        const json = await res.json();
        if (json.success) {
          setTicket(json.data);
        } else {
          toast.error("Talep yüklenemedi.");
          navigate("/settings");
        }
      } catch (e) {
        toast.error("Bağlantı hatası.");
        navigate("/settings");
      } finally {
        setLoading(false);
      }
    };
    loadTicket();
  }, [id, navigate]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || sending) return;

    setSending(true);
    try {
      const res = await fetchApi(`/support/${id}/messages`, {
        method: "POST",
        data: { message: message.trim() }
      });
      const json = await res.json();
      if (json.success) {
        setTicket((prev: any) => ({
          ...prev,
          messages: [...prev.messages, { ...json.data, user: { ...user, displayName: user?.displayName, avatarUrl: user?.avatarUrl } }]
        }));
        setMessage("");
      } else {
        toast.error(json.error?.message || "Mesaj gönderilemedi.");
      }
    } catch (e) {
      toast.error("Bağlantı hatası.");
    } finally {
      setSending(false);
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'OPEN': return 'Açık';
      case 'IN_PROGRESS': return 'İnceleniyor';
      case 'RESOLVED': return 'Çözüldü';
      case 'CLOSED': return 'Kapatıldı';
      default: return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'OPEN': return 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400';
      case 'IN_PROGRESS': return 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400';
      case 'RESOLVED': return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400';
      case 'CLOSED': return 'bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-400';
      default: return 'bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-400';
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full w-full max-w-2xl mx-auto min-h-screen bg-[var(--md-sys-color-surface)] p-4">
        <div className="animate-pulse bg-[var(--md-sys-color-surface-container-high)] h-24 rounded-[24px] mb-4" />
        <div className="animate-pulse bg-[var(--md-sys-color-surface-container-high)] h-64 rounded-[28px]" />
      </div>
    );
  }

  if (!ticket) return null;

  return (
    <div className="flex flex-col h-full w-full max-w-2xl mx-auto min-h-screen border-x border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)]">
      {/* Header */}
      <header className="sticky top-16 z-20 bg-[var(--md-sys-color-surface)]/90 backdrop-blur-md border-b border-[var(--md-sys-color-outline-variant)] px-4 py-3 flex items-center gap-3">
        <button
          onClick={() => navigate("/settings")}
          className="p-2 -ml-2 rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] leading-tight">Talep #{ticket.id}</h1>
          <div className="flex items-center gap-2 mt-0.5">
            <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${getStatusColor(ticket.status)}`}>
              {getStatusLabel(ticket.status)}
            </span>
            <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">{formatTimeAgo(ticket.createdAt)}</span>
          </div>
        </div>
      </header>

      {/* Ticket Original Request */}
      <div className="p-4 sm:p-6 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)]">
        <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] mb-2.5">{ticket.subject}</h2>
        <div className="m3-card rounded-[24px] p-4 sm:p-5 text-sm text-[var(--md-sys-color-on-surface-variant)] whitespace-pre-wrap leading-relaxed">
          {ticket.description}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 p-4 sm:p-6 space-y-6 pb-24">
        {ticket.messages.map((msg: any) => {
          const isMe = msg.user.id === user?.id;
          return (
            <div key={msg.id} className={`flex gap-3 ${isMe ? "flex-row-reverse" : "flex-row"}`}>
              <Avatar url={msg.user.avatarUrl} name={msg.user.displayName || msg.user.username} size="sm" />
              <div className={`flex flex-col max-w-[80%] ${isMe ? "items-end" : "items-start"}`}>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    {msg.isAdmin ? "Genç Sosyal Destek" : msg.user.displayName || msg.user.username}
                  </span>
                  {msg.isAdmin && <CheckCircle className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />}
                  <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">{formatTimeAgo(msg.createdAt)}</span>
                </div>
                <div className={`px-4 py-2.5 rounded-[22px] text-sm whitespace-pre-wrap leading-relaxed ${
                  isMe 
                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] rounded-tr-md" 
                    : "bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] rounded-tl-md"
                }`}>
                  {msg.message}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Message Input */}
      {ticket.status !== 'CLOSED' && (
        <div className="sticky bottom-0 bg-[var(--md-sys-color-surface)]/92 backdrop-blur-md border-t border-[var(--md-sys-color-outline-variant)] p-4 pb-safe">
          <form onSubmit={handleSendMessage} className="flex gap-2.5 items-center">
            <input
              type="text"
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder="Bir mesaj yazın..."
              className="flex-1 bg-[var(--md-sys-color-surface-container-high)] focus:bg-[var(--md-sys-color-surface-container-highest)] border border-transparent focus:border-[var(--md-sys-color-primary)] rounded-full px-5 py-2.5 text-sm outline-none transition-all text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]"
            />
            <Button
              type="submit"
              variant="primary"
              disabled={!message.trim() || sending}
              isLoading={sending}
              className="w-11 h-11 rounded-full p-0 flex items-center justify-center flex-shrink-0"
            >
              <Send className="w-4 h-4 ml-0.5" />
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
