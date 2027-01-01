import React, { Suspense, lazy, useEffect, useState, useCallback } from "react";
import { Avatar } from "./ui/Avatar";
import { Plus, Camera } from "lucide-react";
import { fetchApi } from "../lib/api";
import type { Story, UserStories, StoryOriginRect } from "./StoryViewer";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { useStoryCreateModalStore } from "../context/useStoryCreateModal";
import { unlockStoryAudio } from "../lib/storyAudio";
import { cn } from "../lib/utils";

const StoryViewer = lazy(() =>
  import("./StoryViewer").then((m) => ({ default: m.StoryViewer }))
);

// 60-second in-memory SWR cache for instant StoriesBar hydration on tab/back navigation
let cachedStories: { data: UserStories[]; ts: number } | null = null;
const STORIES_CACHE_TTL = 60_000;

export type { Story, UserStories };

export const StoriesBar = React.memo(function StoriesBar() {
  const hasFreshCache =
    cachedStories !== null && Date.now() - cachedStories.ts < STORIES_CACHE_TTL;
  const [usersWithStories, setUsersWithStories] = useState<UserStories[]>(() =>
    hasFreshCache && cachedStories ? cachedStories.data : []
  );
  const [loading, setLoading] = useState<boolean>(() => !hasFreshCache);
  const [selectedUserIndex, setSelectedUserIndex] = useState<number | null>(null);
  const [storyOriginRect, setStoryOriginRect] = useState<StoryOriginRect | null>(null);

  const { user: currentUser, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { openStoryCreate } = useStoryCreateModalStore();

  const loadStories = useCallback(async () => {
    try {
      const res = await fetchApi("/stories");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        const grouped = (json.data as Story[]).reduce(
          (acc: Record<number, UserStories>, story: Story) => {
            if (!acc[story.user.id]) {
              acc[story.user.id] = {
                userId: story.user.id,
                user: story.user,
                stories: [],
              };
            }
            acc[story.user.id].stories.push(story);
            return acc;
          },
          {}
        );

        const storiesArray = Object.values(grouped) as UserStories[];

        storiesArray.forEach((u) => {
          u.stories.sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
        });

        storiesArray.sort((a, b) => {
          if (a.userId === currentUser?.id) return -1;
          if (b.userId === currentUser?.id) return 1;
          const aHasUnviewed = a.stories.some((s) => !s.isViewed);
          const bHasUnviewed = b.stories.some((s) => !s.isViewed);
          if (aHasUnviewed !== bHasUnviewed) return aHasUnviewed ? -1 : 1;
          return 0;
        });

        cachedStories = { data: storiesArray, ts: Date.now() };
        setUsersWithStories(storiesArray);
      }
    } catch (e) {
      console.error("Stories load error:", e);
    } finally {
      setLoading(false);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    loadStories();

    const handleStoriesUpdated = () => {
      loadStories();
    };
    window.addEventListener("stories_updated", handleStoriesUpdated);
    return () => {
      window.removeEventListener("stories_updated", handleStoriesUpdated);
    };
  }, [loadStories]);

  const hasCurrentUserStories = usersWithStories.some(
    (u) => u.userId === currentUser?.id
  );
  const otherStories = usersWithStories.filter((u) => u.userId !== currentUser?.id);

  const handleCreateStory = () => {
    if (!isAuthenticated) {
      openModal();
      return;
    }
    openStoryCreate();
  };

  if (loading) {
    return (
      <div className="w-full py-1 overflow-hidden">
        <div className="flex gap-3.5 items-center">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="flex flex-col items-center gap-1.5 shrink-0 animate-pulse"
            >
              <div className="w-[58px] h-[58px] rounded-full bg-[var(--md-sys-color-surface-container-high)]" />
              <div className="w-11 h-2 bg-[var(--md-sys-color-surface-container-high)] rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <section
        className="w-full overflow-hidden select-none"
        aria-label="Hikayeler"
      >
        <div className="flex gap-3.5 items-center overflow-x-auto no-scrollbar overscroll-x-contain touch-pan-x px-4 py-3">
          {/* 1. Kendi Hikayen / Hikaye Oluştur */}
          <div className="flex flex-col items-center gap-1.5 shrink-0 snap-start">
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  if (hasCurrentUserStories) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setStoryOriginRect({
                      left: rect.left,
                      top: rect.top,
                      width: rect.width,
                      height: rect.height,
                    });
                    const idx = usersWithStories.findIndex(
                      (u) => u.userId === currentUser?.id
                    );
                    const firstStory = usersWithStories[idx]?.stories?.[0];
                    unlockStoryAudio(
                      firstStory?.musicMeta?.previewUrl,
                      firstStory?.musicMeta?.startSeconds
                    );
                    setSelectedUserIndex(idx);
                  } else {
                    handleCreateStory();
                  }
                }}
                aria-label={
                  hasCurrentUserStories ? "Hikayeni görüntüle" : "Hikaye oluştur"
                }
                className={cn(
                  "relative rounded-full p-[2px] transition-colors duration-150 cursor-pointer active:scale-95",
                  hasCurrentUserStories
                    ? "bg-[var(--md-sys-color-primary)]"
                    : "ring-1 ring-[var(--lg-border)] bg-[var(--lg-bg)] hover:ring-[var(--md-sys-color-on-surface-variant)]"
                )}
              >
                <div className="rounded-full p-[2px] bg-[var(--md-sys-color-surface)]">
                  <Avatar
                    url={currentUser?.avatarUrl}
                    name={currentUser?.displayName || currentUser?.username || "Sen"}
                    size="md"
                    className="w-[52px] h-[52px]"
                  />
                </div>
              </button>

              <button
                type="button"
                data-tour="story-create-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCreateStory();
                }}
                aria-label="Hikaye oluştur"
                title="Hikaye oluştur"
                className="absolute -bottom-0.5 -right-0.5 w-[23px] h-[23px] rounded-full gs-rainbow-plus-btn flex items-center justify-center ring-2 ring-[var(--md-sys-color-surface)] active:scale-90 transition-all cursor-pointer z-10"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.8]" />
              </button>
            </div>

            <span className="text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface)] truncate w-[64px] text-center leading-tight">
              Hikayen
            </span>
          </div>

          {/* 2. Diğer Kullanıcıların Hikayeleri */}
          {otherStories.map((u) => {
            const idx = usersWithStories.findIndex((us) => us.userId === u.userId);
            const firstName = (u.user.displayName || u.user.username).split(" ")[0];
            const hasUnviewed = u.stories.some((s) => !s.isViewed);

            return (
              <button
                key={u.userId}
                type="button"
                onClick={(e) => {
                  const ringEl = e.currentTarget.querySelector(
                    "[data-story-ring]"
                  ) as HTMLElement | null;
                  const rect = (ringEl || e.currentTarget).getBoundingClientRect();
                  setStoryOriginRect({
                    left: rect.left,
                    top: rect.top,
                    width: rect.width,
                    height: rect.height,
                  });
                  const firstStory = usersWithStories[idx]?.stories?.[0];
                  unlockStoryAudio(
                    firstStory?.musicMeta?.previewUrl,
                    firstStory?.musicMeta?.startSeconds
                  );
                  setSelectedUserIndex(idx);
                }}
                aria-label={`${u.user.displayName || u.user.username} kullanıcısının hikayesi`}
                className="flex flex-col items-center gap-1.5 shrink-0 snap-start group cursor-pointer rounded-2xl"
              >
                <div
                  data-story-ring="true"
                  className={cn(
                    "rounded-full p-[2.5px] transition-transform duration-150 group-hover:scale-[1.04] active:scale-95",
                    hasUnviewed
                      ? "bg-gradient-to-tr from-[#3478F6] via-[#35C6D8] to-[#6AA4FF] shadow-[0_0_12px_-3px_rgba(52,120,246,0.45)]"
                      : "bg-[var(--lg-border-outer)] opacity-75"
                  )}
                >
                  <div className="rounded-full p-[2px] bg-[var(--md-sys-color-surface)]">
                    <Avatar
                      url={u.user.avatarUrl}
                      name={u.user.displayName || u.user.username}
                      size="md"
                      className="w-[52px] h-[52px]"
                    />
                  </div>
                </div>
                <span
                  className={cn(
                    "text-[11.5px] truncate w-[64px] text-center leading-tight transition-colors",
                    hasUnviewed
                      ? "font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)]"
                      : "font-medium text-[var(--md-sys-color-on-surface-variant)]"
                  )}
                >
                  {firstName}
                </span>
              </button>
            );
          })}

          {/* 3. Boş Durum: Anını paylaş — İlk hikayeyi sen ekle */}
          {usersWithStories.length === 0 && (
            <button
              type="button"
              onClick={handleCreateStory}
              className="flex items-center gap-3 px-4 py-2.5 rounded-full liquid-glass hover:border-[var(--md-sys-color-primary)]/40 text-left transition-all active:scale-[0.98] cursor-pointer group shrink-0"
            >
              <span className="w-8 h-8 rounded-full bg-[var(--md-sys-color-primary)]/14 text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Camera className="w-4 h-4" />
              </span>
              <div className="min-w-0 pr-1">
                <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] leading-tight">
                  Anını paylaş
                </p>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] leading-tight mt-0.5">
                  İlk hikayeyi sen ekle
                </p>
              </div>
            </button>
          )}
        </div>
      </section>

      {selectedUserIndex !== null && (
        <Suspense fallback={null}>
          <StoryViewer
            usersWithStories={usersWithStories}
            initialUserIndex={selectedUserIndex}
            originRect={storyOriginRect}
            onClose={() => {
              setSelectedUserIndex(null);
              setStoryOriginRect(null);
            }}
            onStoryDeleted={() => {
              cachedStories = null;
              loadStories();
            }}
          />
        </Suspense>
      )}
    </>
  );
});
