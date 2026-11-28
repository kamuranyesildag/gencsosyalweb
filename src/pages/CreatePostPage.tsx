import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  X,
  Hash,
  Users,
  Globe,
  Lock,
  ChevronRight,
  Plus,
  BookmarkCheck,
  Sparkles,
  FolderGit2,
} from "lucide-react";
import { CreatePost } from "../components/CreatePost";
import { useAuthStore } from "../context/useAuth";
import { useSEO } from "../hooks/useSEO";
import { fetchApi } from "../lib/api";
import { toast } from "../components/ui/Toast";
import { cn } from "../lib/utils";

export function CreatePostPage() {
  useSEO({
    allowIndexing: false,
    title: "Yeni Gönderi | Genç Sosyal",
    canonicalPath: "/create",
  });

  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const communityIdParam = searchParams.get("communityId");
  const quoteId = searchParams.get("quoteId");

  const [selectedCommunityId, setSelectedCommunityId] = useState<number | undefined>(
    communityIdParam ? parseInt(communityIdParam) : undefined
  );
  const [communities, setCommunities] = useState<any[]>([]);
  const [showCommunitySelector, setShowCommunitySelector] = useState(false);
  const [tags, setTags] = useState<string[]>(["robotik", "teknoloji", "proje"]);
  const [newTagInput, setNewTagInput] = useState("");
  const [showTagInput, setShowTagInput] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    fetchApi("/communities?limit=20")
      .then((r) => r.json())
      .then((j) => {
        if (j.success && Array.isArray(j.data)) {
          setCommunities(j.data);
        }
      })
      .catch(() => {});
  }, []);

  const selectedCommunity = communities.find((c) => c.id === selectedCommunityId);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTagInput.replace(/[^a-zA-Z0-9ğüşıöçĞÜŞİÖÇ_]/g, "").toLowerCase();
    if (cleaned && !tags.includes(cleaned)) {
      setTags([...tags, cleaned]);
    }
    setNewTagInput("");
    setShowTagInput(false);
  };

  const handleSaveDraft = () => {
    localStorage.setItem(
      "gencsosyal_post_draft_meta",
      JSON.stringify({ tags, selectedCommunityId, savedAt: new Date().toISOString() })
    );
    toast.success("Gönderi taslağınız kaydedildi!");
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-64px)] bg-transparent pb-24 transition-colors">
      {/* 1. M3 STICKY HEADER */}
      <header className="sticky top-0 md:top-[64px] z-20 bg-[var(--md-sys-color-surface)]/92 backdrop-blur-xl border-b border-[var(--md-sys-color-outline-variant)]/50 transition-colors">
        <div className="flex items-center justify-between h-14 w-full max-w-2xl mx-auto px-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Kapat"
              className="flex items-center justify-center w-10 h-10 -ml-1.5 rounded-full text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
              Yeni Gönderi
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveDraft}
              className="px-3.5 py-2 rounded-full text-xs font-semibold text-[var(--md-sys-color-on-secondary-container)] bg-[var(--md-sys-color-secondary-container)] hover:brightness-95 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              <span>Taslak</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. M3 MAIN COMPOSER SURFACE */}
      <main className="flex-1 w-full max-w-2xl mx-auto p-3 sm:p-5 space-y-4">
        <div className="m3-card rounded-[28px] p-4 sm:p-6 space-y-4 transition-colors">
          <CreatePost
            quoteId={quoteId ? parseInt(quoteId) : undefined}
            onQuoteRemoved={() => {
              const nextParams = new URLSearchParams(searchParams);
              nextParams.delete("quoteId");
              setSearchParams(nextParams, { replace: true });
            }}
            standalone={true}
            autoFocus={true}
            communityId={selectedCommunityId}
            onPostCreated={() => {
              window.dispatchEvent(new Event("refreshOnboarding"));
              navigate("/");
            }}
          />

          {/* Interactive M3 Input Chips Row */}
          <div className="pt-3.5 border-t border-[var(--md-sys-color-outline-variant)]/40 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] text-xs font-semibold"
                >
                  <span>#{t}</span>
                  <button
                    type="button"
                    onClick={() => setTags(tags.filter((x) => x !== t))}
                    aria-label={`${t} etiketini kaldır`}
                    className="hover:text-[var(--md-sys-color-error)] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}

              {showTagInput ? (
                <form onSubmit={handleAddTag} className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    autoFocus
                    placeholder="etiket..."
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    onBlur={() => setShowTagInput(false)}
                    className="px-3 py-1 rounded-full border border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] outline-none w-28"
                  />
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowTagInput(true)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-dashed border-[var(--md-sys-color-outline)] text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:border-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-primary)] transition-colors cursor-pointer"
                >
                  <Hash className="w-3 h-3" />
                  <span>Etiket ekle</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 3. İLİŞKİLENDİR (COMMUNITY ASSOCIATION) */}
        <div className="m3-card p-4 sm:p-5 space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
            İLİŞKİLENDİR
          </div>

          <button
            type="button"
            onClick={() => setShowCommunitySelector(!showCommunitySelector)}
            className="w-full flex items-center justify-between p-2.5 rounded-2xl hover:bg-[var(--md-sys-color-surface-container-high)]/70 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div className="text-left min-w-0">
                <div className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">Topluluk</div>
                <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                  {selectedCommunity ? selectedCommunity.name : "Genel Akış (Topluluk Seç)"}
                </div>
              </div>
            </div>
            <ChevronRight
              className={cn(
                "w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] transition-transform",
                showCommunitySelector && "rotate-90"
              )}
            />
          </button>

          {showCommunitySelector && (
            <div className="pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]/40 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
              <button
                type="button"
                onClick={() => {
                  setSelectedCommunityId(undefined);
                  setShowCommunitySelector(false);
                }}
                className={cn(
                  "p-3 rounded-2xl text-left text-xs font-semibold transition-all cursor-pointer",
                  !selectedCommunityId
                    ? "bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
                    : "bg-[var(--md-sys-color-surface-container-high)]/60 text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)]"
                )}
              >
                Genel Akış (Herkese Açık)
              </button>
              {communities.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedCommunityId(c.id);
                    setShowCommunitySelector(false);
                  }}
                  className={cn(
                    "p-3 rounded-2xl text-left text-xs font-semibold transition-all truncate cursor-pointer",
                    selectedCommunityId === c.id
                      ? "bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
                      : "bg-[var(--md-sys-color-surface-container-high)]/60 text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)]"
                  )}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
