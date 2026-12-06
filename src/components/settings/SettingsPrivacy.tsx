import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router";
import {
  EyeOff,
  Save,
  Shield,
  UserX,
  UserPlus,
  Check,
  X,
  Lock,
  Globe,
  FileText,
  Scale,
  ArrowUpRight,
  Loader2,
  MessageSquare,
  AtSign,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { Avatar } from "../ui/Avatar";
import { VerifiedBadge } from "../VerifiedBadge";

interface SettingsPrivacyProps {
  profileData: any;
  setProfileData: React.Dispatch<React.SetStateAction<any>>;
  showMsg: (text: string, type?: "success" | "error") => void;
  onBeforeNavigate?: () => void;
}

export function SettingsPrivacy({
  profileData,
  setProfileData,
  showMsg,
  onBeforeNavigate,
}: SettingsPrivacyProps) {
  const safeProfile = profileData || {};
  const navigate = useNavigate();
  const [blockedUsers, setBlockedUsers] = useState<any[]>([]);
  const [followRequests, setFollowRequests] = useState<any[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [processingReqId, setProcessingReqId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [unblockingId, setUnblockingId] = useState<number | null>(null);

  useEffect(() => {
    loadBlockedUsers();
    loadFollowRequests();
  }, []);

  const loadFollowRequests = async () => {
    setLoadingRequests(true);
    try {
      const res = await fetchApi("/users/me/follow-requests");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setFollowRequests(json.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingRequests(false);
    }
  };

  const handleAcceptRequest = async (id: number) => {
    setProcessingReqId(id);
    try {
      const res = await fetchApi(`/users/me/follow-requests/${id}/accept`, {
        method: "POST",
      });
      if (res.ok) {
        setFollowRequests((prev) => prev.filter((r) => r.id !== id));
        showMsg("Takip isteği onaylandı.");
      } else {
        showMsg("Takip isteği onaylanamadı.", "error");
      }
    } catch {
      showMsg("Bağlantı hatası.", "error");
    } finally {
      setProcessingReqId(null);
    }
  };

  const handleRejectRequest = async (id: number) => {
    setProcessingReqId(id);
    try {
      const res = await fetchApi(`/users/me/follow-requests/${id}/reject`, {
        method: "POST",
      });
      if (res.ok) {
        setFollowRequests((prev) => prev.filter((r) => r.id !== id));
        showMsg("Takip isteği reddedildi.");
      } else {
        showMsg("Takip isteği reddedilemedi.", "error");
      }
    } catch {
      showMsg("Bağlantı hatası.", "error");
    } finally {
      setProcessingReqId(null);
    }
  };

  const loadBlockedUsers = async () => {
    try {
      const res = await fetchApi("/blocks/me/blocked");
      const json = await res.json();
      if (json.success) setBlockedUsers(json.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleUnblock = async (id: number) => {
    setUnblockingId(id);
    try {
      const res = await fetchApi(`/blocks/${id}/block`, { method: "DELETE" });
      if (res.ok) {
        setBlockedUsers((prev) => prev.filter((u) => u.id !== id));
        showMsg("Kullanıcının engeli kaldırıldı.");
      }
    } catch (e) {
      console.error(e);
      showMsg("Engel kaldırılamadı.", "error");
    } finally {
      setUnblockingId(null);
    }
  };

  const handleUpdatePrivacy = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetchApi("/users/me", {
        method: "PATCH",
        data: {
          isPrivate: Boolean(safeProfile.isPrivate),
          allowSearchEngineIndexing: safeProfile.allowSearchEngineIndexing ?? true,
          defaultPostVisibility: safeProfile.defaultPostVisibility || "PUBLIC",
          messagePreference: safeProfile.messagePreference || "ANYONE",
          mentionPreference: safeProfile.mentionPreference || "ANYONE",
        },
      });
      const json = await res.json();
      if (json.success) {
        showMsg("Gizlilik ve görünürlük tercihleriniz kaydedildi.");
      } else {
        showMsg(json.error?.message || "Güncelleme başarısız.", "error");
      }
    } catch (e) {
      showMsg("Bağlantı hatası.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. PRIVACY & VISIBILITY PREFERENCES */}
      <form
        onSubmit={handleUpdatePrivacy}
        className="m3-card rounded-[24px] p-5 sm:p-6 space-y-5"
      >
        <div className="pb-4 border-b border-[var(--lg-border)]">
          <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <EyeOff className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Profil Görünürlüğü ve İletişim Sınırları
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            Profilinize kimlerin erişebileceğini ve sizinle nasıl etkileşim
            kurabileceklerini belirleyin.
          </p>
        </div>

        <div className="space-y-4">
          {/* Private Account Toggle Card */}
          <div
            className={`p-4 rounded-2xl border transition-colors ${
              profileData.isPrivate
                ? "bg-blue-500/[0.06] border-blue-500/30"
                : "bg-[var(--md-sys-color-surface-container)] border-[var(--lg-border)]"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                    Gizli Hesap Modu
                  </span>
                  {profileData.isPrivate ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-500/15 text-[var(--md-sys-color-primary)] border border-blue-500/25">
                      <Lock className="w-3 h-3" /> Gizli
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--lg-border)]">
                      <Globe className="w-3 h-3" /> Herkese Açık
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  {profileData.isPrivate
                    ? "Yalnızca onayladığınız takipçileriniz gönderilerinizi, projelerinizi ve profil detaylarınızı görebilir."
                    : "Profiliniz, gönderileriniz ve projeleriniz tüm Genç Sosyal topluluğu tarafından görüntülenebilir."}
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={Boolean(profileData.isPrivate)}
                  onChange={(e) =>
                    setProfileData({
                      ...profileData,
                      isPrivate: e.target.checked,
                    })
                  }
                />
                <div className="w-11 h-6 bg-[var(--md-sys-color-surface-container-highest)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--md-sys-color-primary)]" />
              </label>
            </div>
          </div>

          {/* Search Engine Indexing Toggle Card */}
          <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                Arama Motorlarında Görünürlük (Google &amp; Bing)
              </div>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                Herkese açık profilinizin ve portföy projelerinizin arama
                motorlarında dizine eklenmesine izin verin.
              </p>
            </div>

            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={Boolean(profileData.allowSearchEngineIndexing)}
                onChange={(e) =>
                  setProfileData({
                    ...profileData,
                    allowSearchEngineIndexing: e.target.checked,
                  })
                }
              />
              <div className="w-11 h-6 bg-[var(--md-sys-color-surface-container-highest)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--md-sys-color-primary)]" />
            </label>
          </div>

          {/* 3 Permission Dropdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                Varsayılan Gönderi
              </label>
              <select
                value={safeProfile.defaultPostVisibility || "PUBLIC"}
                onChange={(e) =>
                  setProfileData({
                    ...profileData,
                    defaultPostVisibility: e.target.value,
                  })
                }
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm text-[var(--md-sys-color-on-surface)]"
              >
                <option value="PUBLIC">Herkese Açık</option>
                <option value="FOLLOWERS">Sadece Takipçiler</option>
                <option value="PRIVATE">Sadece Ben</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                Direkt Mesaj İzinleri
              </label>
              <select
                value={safeProfile.messagePreference || "ANYONE"}
                onChange={(e) =>
                  setProfileData({
                    ...profileData,
                    messagePreference: e.target.value,
                  })
                }
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm text-[var(--md-sys-color-on-surface)]"
              >
                <option value="ANYONE">Herkes Gönderebilir</option>
                <option value="FOLLOWERS">Takip Ettiklerim</option>
                <option value="NONE">Hiç Kimse</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                <AtSign className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                Bahsedilme (@mention)
              </label>
              <select
                value={safeProfile.mentionPreference || "ANYONE"}
                onChange={(e) =>
                  setProfileData({
                    ...profileData,
                    mentionPreference: e.target.value,
                  })
                }
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm text-[var(--md-sys-color-on-surface)]"
              >
                <option value="ANYONE">Herkes Bahsedebilir</option>
                <option value="FOLLOWERS">Takip Ettiklerim</option>
                <option value="NONE">Hiç Kimse</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-[var(--lg-border)]">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-sm font-semibold transition-all disabled:opacity-50 shadow-sm cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Gizlilik Ayarlarını Kaydet
          </button>
        </div>
      </form>

      {/* 1.5 INCOMING ACCOUNT / FOLLOW REQUESTS */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--lg-border)]">
          <div>
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              Gelen Hesap &amp; Takip İstekleri
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Hesabınızı takip etmek isteyen kullanıcıların bekleyen isteklerini buradan onaylayabilir veya reddedebilirsiniz.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-bold tabular-nums bg-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-primary)] shrink-0">
            {followRequests.length} istek
          </span>
        </div>

        {loadingRequests ? (
          <div className="p-6 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Hesap istekleri yükleniyor...</span>
          </div>
        ) : followRequests.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-center text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)]">
            Şu anda bekleyen bir hesap / takip isteğiniz bulunmuyor.
          </div>
        ) : (
          <div className="divide-y divide-[var(--lg-border)]">
            {followRequests.map((req) => (
              <div
                key={req.id}
                className="py-3 flex items-center justify-between gap-4"
              >
                <div
                  onClick={() => {
                    onBeforeNavigate?.();
                    navigate(`/profile/${req.username}`);
                  }}
                  className="flex items-center gap-3 min-w-0 cursor-pointer"
                >
                  <Avatar
                    url={req.avatarUrl}
                    name={req.displayName || req.username}
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--md-sys-color-on-surface)] text-sm truncate flex items-center gap-1">
                      <span>{req.displayName || req.username}</span>
                      {req.isVerified && (
                        <VerifiedBadge iconClassName="w-3.5 h-3.5" withModal={false} />
                      )}
                    </div>
                    <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                      @{req.username}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={processingReqId === req.id}
                    onClick={() => handleAcceptRequest(req.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-95 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Onayla</span>
                  </button>
                  <button
                    type="button"
                    disabled={processingReqId === req.id}
                    onClick={() => handleRejectRequest(req.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-rose-500/10 text-[var(--md-sys-color-on-surface)] hover:text-rose-600 dark:hover:text-rose-400 border border-[var(--lg-border)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reddet</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. BLOCKED USERS */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--lg-border)]">
          <div>
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <UserX className="w-4 h-4 text-rose-500" />
              Engellenen Hesaplar
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Engellediğiniz kullanıcılar sizinle iletişim kuramaz ve
              içeriklerinizi göremez.
            </p>
          </div>
          <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            {blockedUsers.length} hesap
          </span>
        </div>

        {blockedUsers.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-center text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)]">
            Engellediğiniz herhangi bir hesap bulunmuyor.
          </div>
        ) : (
          <div className="divide-y divide-[var(--lg-border)]">
            {blockedUsers.map((u) => (
              <div
                key={u.id}
                className="py-3 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    url={u.avatarUrl}
                    name={u.displayName || u.username}
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--md-sys-color-on-surface)] text-sm truncate">
                      {u.displayName || u.username}
                    </div>
                    <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                      @{u.username}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={unblockingId === u.id}
                  onClick={() => handleUnblock(u.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-rose-500/10 text-[var(--md-sys-color-on-surface)] hover:text-rose-600 dark:hover:text-rose-400 border border-[var(--lg-border)] text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                >
                  {unblockingId === u.id && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  Engeli Kaldır
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. LEGAL & KVKK LINKS */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <Scale className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Yasal Metinler ve KVKK Aydınlatma
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            6698 sayılı KVKK kapsamındaki aydınlatma metni, gizlilik politikası
            ve kullanım koşulları.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            to="/privacy"
            onClick={() => onBeforeNavigate?.()}
            className="flex items-center justify-between p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] transition-colors group"
          >
            <div className="flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                Gizlilik Politikası
              </span>
            </div>
            <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] shrink-0" />
          </Link>

          <Link
            to="/terms"
            onClick={() => onBeforeNavigate?.()}
            className="flex items-center justify-between p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] transition-colors group"
          >
            <div className="flex items-center gap-2.5">
              <FileText className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                Kullanım Şartları
              </span>
            </div>
            <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] shrink-0" />
          </Link>

          <Link
            to="/kvkk"
            onClick={() => onBeforeNavigate?.()}
            className="flex items-center justify-between p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] transition-colors group"
          >
            <div className="flex items-center gap-2.5">
              <Scale className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                KVKK Aydınlatma
              </span>
            </div>
            <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] shrink-0" />
          </Link>
        </div>
      </section>
    </div>
  );
}
