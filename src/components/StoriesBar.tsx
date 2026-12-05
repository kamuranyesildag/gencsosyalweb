import React, { useEffect, useState } from "react";
import { Avatar } from "./ui/Avatar";
import { Plus } from "lucide-react";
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

const SEEN_STORAGE_KEY = "gencsosyal_seen_story_users";

function loadSeenIds(): Set<number> {
  try {
    const raw = sessionStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.map(Number)) : new Set();
  } catch {
    return new Set();
  }
}

export function StoriesBar() {
  const [usersWithStories, setUsersWithStories] = useState<UserStories[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [seenUserIds, setSeenUserIds] = useState<Set<number>>(() => loadSeenIds());
  const { user: currentUser, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { openStoryCreate } = useStoryCreateModalStore();

  const markUserSeen = (uid: number) => {
    setSeenUserIds((prev) => {
      if (prev.has(uid)) return prev;
      const next = new Set(prev);
      next.add(uid);
      try {
        sessionStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(Array.from(next)));
      } catch {}
      return next;
    });
  };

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
      <div className="w-full py-3.5 px-3 sm:px-0 border-b border-[var(--lg-border)] overflow-hidden">
        <div className="flex gap-4 items-center">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="flex flex-col items-center gap-1.5 shrink-0 animate-pulse">
              <div className="w-[62px] h-[62px] rounded-full bg-[var(--md-sys-color-surface-container-high)]" />
              <div className="w-12 h-2.5 bg-[var(--md-sys-color-surface-container-high)] rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <section
        className="w-full py-3.5 px-3 sm:px-0 border-b border-[var(--lg-border)] overflow-hidden select-none"
        aria-label="Hikayeler"
      >
        <div className="flex gap-4 items-center overflow-x-auto no-scrollbar overscroll-x-contain touch-pan-x snap-x">
          {/* 1. Current User Story */}
          <div className="flex flex-col items-center gap-1.5 shrink-0 snap-start">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  if (currentUserHasStory) {
                    const idx = usersWithStories.findIndex((u) => u.userId === currentUser?.id);
                    if (currentUser?.id) markUserSeen(currentUser.id);
                    setViewerIndex(idx);
                  } else {
                    handleCreateStory();
                  }
                }}
                aria-label={currentUserHasStory ? "Hikâyeni görüntüle" : "Hikâye oluştur"}
                className={cn(
                  "relative rounded-full p-[2.5px] transition-transform duration-150 cursor-pointer active:scale-95",
                  currentUserHasStory
                    ? "bg-gradient-to-tr from-[#2563eb] via-[#3b82f6] to-[#38bdf8]"
                    : "border border-[var(--lg-border)] p-[2px]"
                )}
              >
                <div className="rounded-full p-[2px] bg-[var(--md-sys-color-surface)]">
                  <Avatar
                    url={currentUser?.avatarUrl}
                    name={currentUser?.displayName || currentUser?.username || "Sen"}
                    size="md"
                    className="w-[56px] h-[56px]"
                  />
                </div>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCreateStory();
                }}
                aria-label="Yeni hikâye ekle"
                title={currentUserHasStory ? "Başka hikâye ekle" : "Hikâye oluştur"}
                className="absolute bottom-0 right-0 w-[20px] h-[20px] rounded-full bg-[var(--md-sys-color-primary)] text-white flex items-center justify-center ring-2 ring-[var(--md-sys-color-surface)] active:scale-90 transition-transform cursor-pointer z-10"
              >
                <Plus className="w-3 h-3 stroke-[3]" />
              </button>
            </div>
            <span className="text-[11.5px] font-normal text-[var(--md-sys-color-on-surface-variant)] truncate w-[66px] text-center leading-tight">
              Hikâyen
            </span>
          </div>

          {/* 2. Other Users' Stories */}
          {otherStories.map((u) => {
            const viewerIdx = usersWithStories.findIndex((us) => us.userId === u.userId);
            const shortName = u.user.username || (u.user.displayName || "").split(" ")[0];
            const isSeen = seenUserIds.has(u.userId);

            return (
              <button
                key={u.userId}
                type="button"
                onClick={() => {
                  markUserSeen(u.userId);
                  setViewerIndex(viewerIdx);
                }}
                aria-label={`${u.user.displayName || u.user.username} kullanıcısının hikâyesi`}
                className="flex flex-col items-center gap-1.5 shrink-0 snap-start group cursor-pointer"
              >
                <div
                  className={cn(
                    "rounded-full p-[2.5px] transition-transform duration-150 active:scale-95",
                    isSeen
                      ? "bg-[var(--lg-border)]"
                      : "bg-gradient-to-tr from-[#2563eb] via-[#3b82f6] to-[#38bdf8]"
                  )}
                >
                  <div className="rounded-full p-[2px] bg-[var(--md-sys-color-surface)]">
                    <Avatar
                      url={u.user.avatarUrl}
                      name={u.user.displayName || u.user.username}
                      size="md"
                      className="w-[56px] h-[56px]"
                    />
                  </div>
                </div>
                <span
                  className={cn(
                    "text-[11.5px] truncate w-[66px] text-center leading-tight",
                    isSeen
                      ? "text-[var(--md-sys-color-on-surface-variant)]"
                      : "text-[var(--md-sys-color-on-surface)] font-medium"
                  )}
                >
                  {shortName}
                </span>
              </button>
            );
          })}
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
