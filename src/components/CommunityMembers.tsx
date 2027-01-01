import React, { useDeferredValue, useEffect, useMemo, useState } from "react";
import { fetchApi } from "../lib/api";
import {
  Loader2,
  UserMinus,
  Crown,
  Search,
  Shield,
  X,
  Users,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { Avatar } from "./ui/Avatar";
import { Link } from "react-router";
import { usePagination } from "../hooks/usePagination";
import { InfiniteScroll } from "./InfiniteScroll";
import { toast } from "../components/ui/Toast";
import { confirmDialog } from "../components/ui/ConfirmDialog";
import { cn } from "../lib/utils";

interface CommunityMembersProps {
  communityId: number;
  isOwner: boolean;
  isModerator: boolean;
  currentUserId: number;
  onMemberCountChanged?: (delta: number) => void;
}

function normalizeTr(value: string): string {
  return value.toLocaleLowerCase("tr-TR").trim();
}

export function CommunityMembers({
  communityId,
  isOwner,
  isModerator,
  currentUserId,
  onMemberCountChanged,
}: CommunityMembersProps) {
  const {
    data: members,
    setData,
    loading,
    loadingMore,
    hasMore,
    error,
    loadInitial,
    loadMore,
  } = usePagination(`/communities/${communityId}/members`);

  const [removingId, setRemovingId] = useState<number | null>(null);
  const [roleActionId, setRoleActionId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [roleFilter, setRoleFilter] = useState<"" | "MODERATOR" | "MEMBER">("");

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const handleRemove = async (userId: number, username: string) => {
    if (userId === currentUserId) {
      toast.error(
        "Kendinizi bu alandan çıkaramazsınız. Lütfen 'Ayrıl' seçeneğini kullanın."
      );
      return;
    }

    const confirmed = await confirmDialog({
      title: "Üyeyi Çıkar",
      message: `@${username} adlı üyeyi topluluktan çıkarmak istediğine emin misin?`,
      confirmLabel: "Çıkar",
      cancelLabel: "Vazgeç",
      variant: "danger",
    });
    if (!confirmed) return;

    setRemovingId(userId);
    try {
      const res = await fetchApi(`/communities/${communityId}/members/${userId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.success) {
        toast.success(`@${username} topluluktan çıkarıldı.`);
        setData((prev) => prev.filter((m) => m.user.id !== userId));
        if (onMemberCountChanged) onMemberCountChanged(-1);
      } else {
        toast.error(json.error?.message || "Kullanıcı çıkarılamadı.");
      }
    } catch {
      toast.error("İşlem sırasında bir hata oluştu.");
    } finally {
      setRemovingId(null);
    }
  };

  const handleToggleRole = async (
    userId: number,
    currentRole: string,
    username: string
  ) => {
    const newRole = currentRole === "MODERATOR" ? "MEMBER" : "MODERATOR";
    const label =
      newRole === "MODERATOR" ? "yönetici yapmak" : "yöneticiliğini kaldırmak";

    const confirmed = await confirmDialog({
      title: "Yetki Değişimi",
      message: `@${username} adlı üyeyi ${label} istediğine emin misin?`,
      confirmLabel: "Onayla",
      cancelLabel: "Vazgeç",
    });
    if (!confirmed) return;

    setRoleActionId(userId);
    try {
      const res = await fetchApi(
        `/communities/${communityId}/members/${userId}/role`,
        {
          method: "PUT",
          data: { role: newRole },
        }
      );
      const json = await res.json();
      if (json.success) {
        toast.success(json.data?.message || "Rol güncellendi.");
        setData((prev) =>
          prev.map((m) =>
            m.user.id === userId ? { ...m, role: newRole } : m
          )
        );
      } else {
        toast.error(json.error?.message || "Yetki güncellenemedi.");
      }
    } catch {
      toast.error("İşlem sırasında bir hata oluştu.");
    } finally {
      setRoleActionId(null);
    }
  };

  const filteredMembers = useMemo(() => {
    const q = normalizeTr(deferredSearch);
    return members.filter((m) => {
      const matchesSearch =
        !q ||
        normalizeTr(m.user.username || "").includes(q) ||
        normalizeTr(m.user.displayName || "").includes(q);

      const isTargetMod = ["admin", "OWNER", "MODERATOR"].includes(m.role);
      const matchesRole =
        !roleFilter ||
        (roleFilter === "MODERATOR" && isTargetMod) ||
        (roleFilter === "MEMBER" && !isTargetMod);

      return matchesSearch && matchesRole;
    });
  }, [members, deferredSearch, roleFilter]);

  if (loading) {
    return (
      <div
        className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] divide-y divide-[var(--lg-border)] overflow-hidden"
        aria-busy="true"
        aria-label="Üyeler yükleniyor"
      >
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full gs-skeleton shrink-0" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3.5 w-32 rounded-md gs-skeleton" />
              <div className="h-3 w-24 rounded-md gs-skeleton" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error && members.length === 0) {
    return (
      <div className="p-8 text-center rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] space-y-3">
        <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-500 flex items-center justify-center mx-auto">
          <AlertCircle className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
            Üyeler yüklenemedi
          </p>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
            {error}
          </p>
        </div>
        <button
          type="button"
          onClick={loadInitial}
          className="h-9 px-4 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110 transition-all"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Tekrar Dene</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Search & Role Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] pointer-events-none" />
          <input
            type="search"
            placeholder="Üye adı veya @kullanıcı ara..."
            aria-label="Üye ara"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="liquid-glass-input w-full h-10 pl-10 pr-9 rounded-2xl text-xs sm:text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Aramayı temizle"
              className="w-7 h-7 rounded-full hover:bg-[var(--glass-tint-hover)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Rol filtresi"
          className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] shrink-0 self-start sm:self-auto"
        >
          {(
            [
              { id: "", label: "Tümü" },
              { id: "MODERATOR", label: "Yönetim" },
              { id: "MEMBER", label: "Üyeler" },
            ] as const
          ).map((f) => {
            const active = roleFilter === f.id;
            return (
              <button
                key={f.id || "all"}
                type="button"
                aria-pressed={active}
                onClick={() => setRoleFilter(f.id)}
                className={cn(
                  "h-8 px-3 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap",
                  active
                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                    : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                )}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {filteredMembers.length === 0 ? (
        <div className="p-8 text-center rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] space-y-2">
          <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center mx-auto">
            <Users className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
            Üye bulunamadı
          </p>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
            Arama veya rol filtresine uyan topluluk üyesi yok.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--lg-border)] border border-[var(--lg-border)] rounded-2xl overflow-hidden bg-[var(--md-sys-color-surface-container-low)]">
          <InfiniteScroll
            items={filteredMembers}
            hasMore={hasMore && !search && !roleFilter}
            isLoading={loadingMore}
            onLoadMore={loadMore}
            renderItem={(member) => {
              const isTargetOwner = member.role === "OWNER";
              const isTargetMod = ["admin", "OWNER", "MODERATOR"].includes(
                member.role
              );
              const isSelf = currentUserId === member.user.id;

              return (
                <div
                  key={member.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 [@media(hover:hover)]:hover:bg-[var(--md-sys-color-surface-container)]/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Link
                      to={`/profile/${member.user.username}`}
                      className="shrink-0"
                    >
                      <Avatar
                        url={member.user.avatarUrl}
                        name={member.user.displayName || member.user.username}
                        size="sm"
                        className="w-10 h-10"
                      />
                    </Link>
                    <div className="min-w-0">
                      <Link
                        to={`/profile/${member.user.username}`}
                        className="font-bold text-[var(--md-sys-color-on-surface)] text-sm truncate hover:text-[var(--md-sys-color-primary)] transition-colors block"
                      >
                        {member.user.displayName || member.user.username}
                      </Link>
                      <div className="flex items-center gap-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                        <span className="truncate">@{member.user.username}</span>
                        <span aria-hidden="true" className="opacity-45">
                          ·
                        </span>
                        {isTargetOwner ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-500 shrink-0">
                            <Crown className="w-3 h-3" />
                            <span>Kurucu</span>
                          </span>
                        ) : isTargetMod ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[var(--md-sys-color-primary)] shrink-0">
                            <Shield className="w-3 h-3" />
                            <span>Moderatör</span>
                          </span>
                        ) : (
                          <span className="shrink-0">Üye</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Role & Remove Controls */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isOwner && !isTargetOwner && !isSelf && (
                      <button
                        type="button"
                        disabled={roleActionId === member.user.id}
                        onClick={() =>
                          handleToggleRole(
                            member.user.id,
                            member.role,
                            member.user.username
                          )
                        }
                        className={cn(
                          "h-8 px-3 rounded-full text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60",
                          isTargetMod
                            ? "bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)]"
                            : "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] hover:brightness-105"
                        )}
                      >
                        {roleActionId === member.user.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : isTargetMod ? (
                          "Yetkiyi Kaldır"
                        ) : (
                          "Yönetici Yap"
                        )}
                      </button>
                    )}

                    {(isOwner || isModerator) &&
                      !isTargetOwner &&
                      !isSelf &&
                      (isOwner || !isTargetMod) && (
                        <button
                          type="button"
                          onClick={() =>
                            handleRemove(member.user.id, member.user.username)
                          }
                          disabled={removingId === member.user.id}
                          aria-label={`@${member.user.username} üyesini çıkar`}
                          title="Üyeyi Çıkar"
                          className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-500 hover:bg-rose-500/12 transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {removingId === member.user.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <UserMinus className="w-4 h-4" />
                          )}
                        </button>
                      )}
                  </div>
                </div>
              );
            }}
          />
        </div>
      )}
    </div>
  );
}
