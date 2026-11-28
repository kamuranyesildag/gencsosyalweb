import React, { useEffect, useState } from "react";
import { Avatar } from "./ui/Avatar";
import { Plus, Camera } from "lucide-react";
import { fetchApi } from "../lib/api";
import { StoryViewer } from "./StoryViewer";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { useStoryCreateModalStore } from "../context/useStoryCreateModal";
import { cn } from "../lib/utils";

export interface Story {
  id: number;
  mediaUrl: string;
  mediaType: string;
  createdAt: string;
  expiresAt: string;
  user: {
    id: number;
    username: string;
    displayName: string;
    avatarUrl: string;
  };
}

export interface UserStories {
  userId: number;
  user: Story["user"];
  stories: Story[];
}

export function StoriesBar() {
  const [usersWithStories, setUsersWithStories] = useState<UserStories[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const { user: currentUser, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { openStoryCreate } = useStoryCreateModalStore();

  const loadStories = async () => {
    try {
      const res = await fetchApi("/stories");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        const grouped = json.data.reduce((acc: Record<number, UserStories>, story: Story) => {
          if (!acc[story.user.id]) {
            acc[story.user.id] = { userId: story.user.id, user: story.user, stories: [] };
          }
          acc[story.user.id].stories.push(story);
          return acc;
        }, {});

        const storiesArray = Object.values(grouped) as UserStories[];

        storiesArray.forEach((u) => {
          u.stories.sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
        });

        storiesArray.sort((a, b) => {
          if (a.userId === currentUser?.id) return -1;
          if (b.userId === currentUser?.id) return 1;
          return 0;
        });

        setUsersWithStories(storiesArray);
      }
    } catch (e) {
      console.error("Stories load error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStories();

    const handleStoriesUpdated = () => {
      loadStories();
    };
    window.addEventListener("stories_updated", handleStoriesUpdated);
    return () => {
      window.removeEventListener("stories_updated", handleStoriesUpdated);
    };
  }, [currentUser?.id]);

  const currentUserHasStory = usersWithStories.some((u) => u.userId === currentUser?.id);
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
      <div className="w-full m3-card px-4 py-3.5 overflow-hidden">
        <div className="flex gap-3.5 items-center">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="flex flex-col items-center gap-1.5 shrink-0 animate-pulse">
              <div className="w-[54px] h-[54px] rounded-full bg-[var(--md-sys-color-surface-container-high)]" />
              <div className="w-11 h-2.5 bg-[var(--md-sys-color-surface-container-high)] rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <section
        className="w-full m3-card px-4 py-3.5 overflow-hidden select-none transition-colors"
        aria-label="Hikayeler"
      >
        <div className="flex gap-3.5 items-center overflow-x-auto no-scrollbar overscroll-x-contain touch-pan-x snap-x">
          {/* 1. Current User Story Tile */}
          <div className="flex flex-col items-center gap-1.5 shrink-0 snap-start">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  if (currentUserHasStory) {
                    const idx = usersWithStories.findIndex((u) => u.userId === currentUser?.id);
                    setViewerIndex(idx);
                  } else {
                    handleCreateStory();
                  }
                }}
                aria-label={currentUserHasStory ? "Hikayeni görüntüle" : "Hikaye oluştur"}
                className={cn(
                  "relative rounded-full p-[2.5px] transition-transform duration-150 cursor-pointer active:scale-95",
                  currentUserHasStory
                    ? "bg-gradient-to-tr from-[var(--md-sys-color-primary)] via-sky-500 to-indigo-400 hover:scale-[1.03]"
                    : "border-2 border-dashed border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)]"
                )}
              >
                <div className="rounded-full p-[2px] bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container)]">
                  <Avatar
                    url={currentUser?.avatarUrl}
                    name={currentUser?.displayName || currentUser?.username || "Sen"}
                    size="md"
                    className="w-11 h-11"
                  />
                </div>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCreateStory();
                }}
                aria-label="Yeni hikaye ekle"
                title={currentUserHasStory ? "Başka hikaye ekle" : "Hikaye oluştur"}
                className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center ring-2 ring-[var(--md-sys-color-surface-container-lowest)] dark:ring-[var(--md-sys-color-surface-container)] active:scale-90 transition-all cursor-pointer z-10"
              >
                <Plus className="w-3 h-3 stroke-[2.75]" />
              </button>
            </div>
            <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] truncate w-14 text-center leading-tight">
              {currentUserHasStory ? "Hikayen" : "Ekle"}
            </span>
          </div>

          {/* 2. Other Users' Stories */}
          {otherStories.map((u) => {
            const viewerIdx = usersWithStories.findIndex((us) => us.userId === u.userId);
            return (
              <button
                key={u.userId}
                type="button"
                onClick={() => setViewerIndex(viewerIdx)}
                aria-label={`${u.user.displayName || u.user.username} kullanıcısının hikayesi`}
                className="flex flex-col items-center gap-1.5 shrink-0 snap-start group cursor-pointer rounded-2xl"
              >
                <div className="rounded-full p-[2.5px] bg-gradient-to-tr from-[var(--md-sys-color-primary)] via-sky-500 to-indigo-400 transition-transform duration-150 group-hover:scale-[1.04] active:scale-95">
                  <div className="rounded-full p-[2px] bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container)]">
                    <Avatar
                      url={u.user.avatarUrl}
                      name={u.user.displayName || u.user.username}
                      size="md"
                      className="w-11 h-11"
                    />
                  </div>
                </div>
                <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] truncate w-14 text-center leading-tight transition-colors">
                  {u.user.displayName || u.user.username}
                </span>
              </button>
            );
          })}

          {/* Interactive prompt when no stories exist yet */}
          {usersWithStories.length === 0 && (
            <button
              type="button"
              onClick={handleCreateStory}
              className="flex-1 min-w-[200px] flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container-high)]/75 hover:bg-[var(--md-sys-color-surface-container-high)] text-left transition-colors cursor-pointer group"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                  Günün ilk anını paylaş
                </p>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                  Çalışma masandan, kodundan veya gününden bir kare ekle
                </p>
              </div>
              <span className="w-9 h-9 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Camera className="w-4 h-4" />
              </span>
            </button>
          )}
        </div>
      </section>

      {viewerIndex !== null && (
        <StoryViewer
          usersWithStories={usersWithStories}
          initialUserIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onStoryDeleted={() => {
            loadStories();
          }}
        />
      )}
    </>
  );
}
