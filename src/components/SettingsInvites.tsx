import React, { useEffect, useState } from "react";
import {
  Check,
  X,
  Loader2,
  UserCheck,
  Users,
  AlertCircle,
} from "lucide-react";
import { Avatar } from "./ui/Avatar";
import { api } from "../lib/api";
import { toast } from "./ui/Toast";
import { formatDistanceToNow } from "date-fns";
import { tr } from "date-fns/locale/tr";

type Invite = {
  id: number;
  type: "project" | "post";
  projectId?: number;
  postId?: number;
  title?: string;
  content?: string;
  status: string;
  createdAt: string;
  inviterId: number;
  inviterUsername: string;
  inviterDisplayName: string | null;
  inviterAvatarUrl: string | null;
};

export function SettingsInvites() {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [error, setError] = useState("");

  const fetchInvites = async () => {
    try {
      setLoading(true);
      const res = await api.get("/api/v1/collaborators/invites");
      if (res.data?.success) {
        setInvites(
          [
            ...(res.data.data.projects || []),
            ...(res.data.data.posts || []),
          ].sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )
        );
      }
    } catch (err: any) {
      setError(
        err.response?.data?.error?.message || "Davetler yüklenemedi."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvites();
  }, []);

  const handleAction = async (
    type: string,
    id: number,
    status: "accepted" | "rejected"
  ) => {
    try {
      setActionLoading(id);
      const res = await api.patch(
        `/api/v1/collaborators/invites/${type}/${id}`,
        {
          status,
        }
      );
      if (res.data?.success) {
        setInvites((prev) =>
          prev.filter((i) => i.id !== id || i.type !== type)
        );
        toast.success(
          status === "accepted" ? "Davet kabul edildi." : "Davet reddedildi."
        );
      }
    } catch (err: any) {
      toast.error(
        err.response?.data?.error?.message || "Bir hata oluştu."
      );
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--lg-border)]">
        <div>
          <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Ortak Üretici ve Proje Ekibi Davetleri
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            Diğer üreticilerin sizi ortak yazar veya proje ekibi üyesi olarak
            eklediği bekleyen davetler.
          </p>
        </div>
        <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
          {invites.length} davet
        </span>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs sm:text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-3 py-4 animate-pulse">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-16 rounded-2xl bg-[var(--md-sys-color-surface-container)]"
            />
          ))}
        </div>
      ) : invites.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-center space-y-2">
          <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center justify-center mx-auto text-[var(--md-sys-color-on-surface-variant)]">
            <Users className="w-5 h-5" />
          </div>
          <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
            Bekleyen İş Birliği Daveti Yok
          </div>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto">
            Size gönderilen ortak proje veya gönderi davetleri burada
            listelenir.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {invites.map((invite) => (
            <div
              key={`${invite.type}-${invite.id}`}
              className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <Avatar
                  url={invite.inviterAvatarUrl}
                  name={invite.inviterDisplayName || invite.inviterUsername}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-[var(--md-sys-color-on-surface)] text-sm">
                      {invite.inviterDisplayName || invite.inviterUsername}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-500/10 text-[var(--md-sys-color-primary)] border border-blue-500/20">
                      {invite.type === "project" ? "Proje" : "Gönderi"} Daveti
                    </span>
                  </div>

                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 line-clamp-1">
                    {invite.type === "project" ? invite.title : invite.content}
                  </p>

                  <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]/80 mt-0.5 block tabular-nums">
                    {invite.createdAt
                      ? formatDistanceToNow(new Date(invite.createdAt), {
                          addSuffix: true,
                          locale: tr,
                        })
                      : ""}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  disabled={actionLoading === invite.id}
                  onClick={() =>
                    handleAction(invite.type, invite.id, "accepted")
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs font-semibold transition-all disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading === invite.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  Kabul Et
                </button>

                <button
                  type="button"
                  disabled={actionLoading === invite.id}
                  onClick={() =>
                    handleAction(invite.type, invite.id, "rejected")
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-rose-500/10 text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-600 dark:hover:text-rose-400 border border-[var(--lg-border)] text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Reddet
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
