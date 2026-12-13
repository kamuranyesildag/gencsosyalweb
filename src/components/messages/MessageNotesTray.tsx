import React, { useEffect, useState, useCallback, useMemo } from "react";
import { Plus, Music2, Heart, Camera } from "lucide-react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../context/useAuth";
import { useStoryCreateModalStore } from "../../context/useStoryCreateModal";
import { Avatar } from "../ui/Avatar";
import {
  StoryViewer,
  type Story,
  type UserStories,
  type StoryOriginRect,
} from "../StoryViewer";
import { unlockStoryAudio } from "../../lib/storyAudio";
import { cn } from "../../lib/utils";
import { NoteComposerModal } from "./NoteComposerModal";
import { NoteViewerSheet } from "./NoteViewerSheet";
import { NoteMoodIcon, resolveNoteMood } from "./noteMoods";
import type { ChatMessage, MessageNoteItem, MessageUserBrief } from "./types";

interface MessageNotesTrayProps {
  onlineUserIds: Set<number>;
  quickContacts: MessageUserBrief[];
  notesRefreshNonce: number;
  onStartDirectChat: (targetUserId: number) => void;
  onNoteReplySent: (conversationId: number, message: ChatMessage) => void;
}

interface TrayEntry {
  userId: number;
  user: MessageUserBrief;
  note: MessageNoteItem | null;
  storyGroupIndex: number | null;
  hasUnviewedStory: boolean;
  isQuickContactOnly: boolean;
}

export function MessageNotesTray({
  onlineUserIds,
  quickContacts,
  notesRefreshNonce,
  onStartDirectChat,
  onNoteReplySent,
}: MessageNotesTrayProps) {
  const { user: currentUser } = useAuthStore();
  const { openStoryCreate } = useStoryCreateModalStore();

  const [notes, setNotes] = useState<MessageNoteItem[]>([]);
  const [usersWithStories, setUsersWithStories] = useState<UserStories[]>([]);
  const [loading, setLoading] = useState(true);

  // Composer / Viewer / StoryViewer modal states
  const [composerOpen, setComposerOpen] = useState(false);
  const [viewingNoteId, setViewingNoteId] = useState<number | null>(null);
  const [selectedStoryUserIndex, setSelectedStoryUserIndex] = useState<number | null>(null);
  const [storyOriginRect, setStoryOriginRect] = useState<StoryOriginRect | null>(null);

  const loadNotes = useCallback(async () => {
    try {
      const res = await fetchApi("/messages/notes");
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.data)) {
        setNotes(json.data);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  const loadStories = useCallback(async () => {
    try {
      const res = await fetchApi("/stories");
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.data)) {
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

        const list = Object.values(grouped) as UserStories[];
        list.forEach((u) => {
          u.stories.sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
        });
        list.sort((a, b) => {
          if (a.userId === currentUser?.id) return -1;
          if (b.userId === currentUser?.id) return 1;
          const aUnviewed = a.stories.some((s) => !s.isViewed);
          const bUnviewed = b.stories.some((s) => !s.isViewed);
          if (aUnviewed !== bUnviewed) return aUnviewed ? -1 : 1;
          return 0;
        });

        setUsersWithStories(list);
      }
    } catch {
      // Ignore transient network errors
    }
  }, [currentUser?.id]);

  useEffect(() => {
    let mounted = true;
    Promise.all([loadNotes(), loadStories()]).finally(() => {
      if (mounted) setLoading(false);
    });

    const onStoriesUpdated = () => {
      loadStories();
    };
    window.addEventListener("stories_updated", onStoriesUpdated);
    return () => {
      mounted = false;
      window.removeEventListener("stories_updated", onStoriesUpdated);
    };
  }, [loadNotes, loadStories]);

  useEffect(() => {
    if (notesRefreshNonce > 0) {
      loadNotes();
    }
  }, [notesRefreshNonce, loadNotes]);

  const storyIndexByUserId = useMemo(() => {
    const map = new Map<number, number>();
    usersWithStories.forEach((group, idx) => {
      map.set(group.userId, idx);
    });
    return map;
  }, [usersWithStories]);

  const myNote = useMemo(
    () => notes.find((n) => n.userId === currentUser?.id) || null,
    [notes, currentUser?.id]
  );

  const myStoryIndex = currentUser?.id
    ? storyIndexByUserId.get(currentUser.id) ?? null
    : null;

  const viewingNote = useMemo(
    () => (viewingNoteId !== null ? notes.find((n) => n.id === viewingNoteId) || null : null),
    [notes, viewingNoteId]
  );

  const openStoryAtIndex = useCallback(
    (idx: number, rect: DOMRect | null) => {
      const group = usersWithStories[idx];
      if (!group) return;
      if (rect) {
        setStoryOriginRect({
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        });
      } else {
        setStoryOriginRect(null);
      }
      const firstStory = group.stories?.[0];
      unlockStoryAudio(
        firstStory?.musicMeta?.previewUrl,
        firstStory?.musicMeta?.startSeconds
      );
      setSelectedStoryUserIndex(idx);
    },
    [usersWithStories]
  );

  // Merge other users' Notes + Active Stories + fallback Quick Contacts (deduplicated)
  const peerEntries = useMemo<TrayEntry[]>(() => {
    const seen = new Set<number>();
    if (currentUser?.id) seen.add(currentUser.id);

    const withNotes: TrayEntry[] = [];
    for (const note of notes) {
      if (seen.has(note.userId)) continue;
      seen.add(note.userId);
      const sIdx = storyIndexByUserId.get(note.userId) ?? null;
      const hasUnviewed =
        sIdx !== null
          ? usersWithStories[sIdx]?.stories?.some((s) => !s.isViewed) ?? false
          : false;
      withNotes.push({
        userId: note.userId,
        user: note.user,
        note,
        storyGroupIndex: sIdx,
        hasUnviewedStory: hasUnviewed,
        isQuickContactOnly: false,
      });
    }

    // Prioritize friends who have BOTH a note and an active story
    withNotes.sort((a, b) => {
      const aBoth = a.storyGroupIndex !== null ? 1 : 0;
      const bBoth = b.storyGroupIndex !== null ? 1 : 0;
      if (aBoth !== bBoth) return bBoth - aBoth;
      return 0;
    });

    const storiesOnly: TrayEntry[] = [];
    usersWithStories.forEach((group, idx) => {
      if (seen.has(group.userId)) return;
      seen.add(group.userId);
      storiesOnly.push({
        userId: group.userId,
        user: {
          id: group.user.id,
          username: group.user.username,
          displayName: group.user.displayName,
          avatarUrl: group.user.avatarUrl,
        },
        note: null,
        storyGroupIndex: idx,
        hasUnviewedStory: group.stories.some((s) => !s.isViewed),
        isQuickContactOnly: false,
      });
    });

    const combined = [...withNotes, ...storiesOnly];

    // Fill gently with quick contacts so the inbox rail stays lively even with few active notes
    const fallbackContacts: TrayEntry[] = [];
    for (const contact of quickContacts) {
      if (seen.has(contact.id)) continue;
      if (combined.length + fallbackContacts.length >= 12) break;
      seen.add(contact.id);
      fallbackContacts.push({
        userId: contact.id,
        user: contact,
        note: null,
        storyGroupIndex: null,
        hasUnviewedStory: false,
        isQuickContactOnly: true,
      });
    }

    return [...combined, ...fallbackContacts];
  }, [notes, usersWithStories, storyIndexByUserId, quickContacts, currentUser?.id]);

  const handleNoteSaved = (savedNote: MessageNoteItem) => {
    setNotes((prev) => [
      savedNote,
      ...prev.filter((n) => n.userId !== savedNote.userId),
    ]);
  };

  const handleNoteDeleted = () => {
    if (!currentUser?.id) return;
    setNotes((prev) => prev.filter((n) => n.userId !== currentUser.id));
  };

  const handleLikeToggled = (noteId: number, liked: boolean, likeCount: number) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId ? { ...n, isLikedByMe: liked, likeCount } : n
      )
    );
  };

  const renderThoughtBubble = (
    note: MessageNoteItem | null,
    isSelfEmpty: boolean,
    onClick: () => void,
    label: string
  ) => {
    if (!note && !isSelfEmpty) {
      return <div className="h-[40px]" aria-hidden="true" />;
    }

    return (
      <div className="h-[44px] flex flex-col items-center justify-end w-full relative z-10 -mb-2.5">
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          className={cn(
            "relative max-w-[92px] min-w-[66px] px-2.5 py-1.5 rounded-[17px] text-center transition-all duration-150 cursor-pointer active:scale-95 group/bubble",
            isSelfEmpty
              ? "bg-[var(--md-sys-color-surface-container-lowest)]/90 dark:bg-[var(--md-sys-color-surface-container-high)]/90 border border-dashed border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)]/60 shadow-xs"
              : "bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] shadow-[0_6px_18px_-6px_rgba(0,0,0,0.22)] hover:-translate-y-0.5"
          )}
        >
          {isSelfEmpty ? (
            <span className="block text-[10.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)] group-hover/bubble:text-[var(--md-sys-color-primary)] leading-tight whitespace-nowrap">
              Not bırak...
            </span>
          ) : note ? (
            <div className="flex flex-col items-center justify-center gap-0.5">
              {note.musicMeta && (
                <div className="flex items-center justify-center gap-1 max-w-[78px] text-[var(--md-sys-color-primary)]">
                  <Music2 className="w-2.5 h-2.5 shrink-0" />
                  <span className="text-[9.5px] font-bold truncate leading-none">
                    {note.musicMeta.title}
                  </span>
                </div>
              )}
              {(note.content || note.emoji) && (
                <div className="flex items-center justify-center gap-1 max-w-full">
                  {note.emoji && resolveNoteMood(note.emoji) && (
                    <NoteMoodIcon value={note.emoji} size="xs" />
                  )}
                  {note.content && (
                    <p className="text-[10.5px] font-semibold text-[var(--md-sys-color-on-surface)] leading-[1.2] line-clamp-2 break-words">
                      {note.content}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : null}

          {/* Heart indicator on bubble corner */}
          {note && note.userId === currentUser?.id && note.likeCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[9.5px] font-extrabold inline-flex items-center justify-center gap-0.5 shadow-sm ring-2 ring-[var(--md-sys-color-surface-container-low)] tabular-nums">
              <Heart className="w-2.5 h-2.5 fill-current" />
              {note.likeCount}
            </span>
          )}
          {note && note.userId !== currentUser?.id && note.isLikedByMe && (
            <span className="absolute -top-1.5 -right-1.5 w-[18px] h-[18px] rounded-full bg-rose-500 text-white inline-flex items-center justify-center shadow-sm ring-2 ring-[var(--md-sys-color-surface-container-low)]">
              <Heart className="w-2.5 h-2.5 fill-current" />
            </span>
          )}
        </button>

        {/* Instagram-style descending two-dot thought cloud tail */}
        <div className="relative w-12 h-2.5 pointer-events-none">
          <span
            className={cn(
              "absolute left-2.5 -top-1 w-2.5 h-2.5 rounded-full border shadow-2xs",
              isSelfEmpty
                ? "bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container-high)] border-[var(--md-sys-color-outline-variant)]"
                : "bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container-high)] border-[var(--lg-border)]"
            )}
          />
          <span
            className={cn(
              "absolute left-4 top-1 w-1.5 h-1.5 rounded-full border",
              isSelfEmpty
                ? "bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container-high)] border-[var(--md-sys-color-outline-variant)]"
                : "bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container-high)] border-[var(--lg-border)]"
            )}
          />
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="px-4 pt-3 pb-3.5 border-b border-[var(--md-sys-color-outline-variant)]">
        <div className="flex items-end gap-3 overflow-hidden">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="flex flex-col items-center gap-1.5 shrink-0 w-[82px] animate-pulse"
            >
              <div className="w-16 h-6 rounded-2xl bg-[var(--md-sys-color-surface-container-high)]" />
              <div className="w-[62px] h-[62px] rounded-full bg-[var(--md-sys-color-surface-container-high)]" />
              <div className="w-10 h-2.5 rounded-full bg-[var(--md-sys-color-surface-container-high)]" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        aria-label="Notlar ve Hikayeler"
        className="pt-2.5 pb-3 border-b border-[var(--md-sys-color-outline-variant)] select-none"
      >
        <div className="px-4 mb-1 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
            <span className="text-[var(--md-sys-color-on-surface)] font-bold">Notlar</span>
            {notes.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{notes.length} aktif</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => openStoryCreate()}
            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Hikaye ekle</span>
          </button>
        </div>

        <div className="flex items-end gap-2.5 overflow-x-auto no-scrollbar overscroll-x-contain touch-pan-x snap-x px-3.5 pt-2 pb-0.5">
          {/* 1. CURRENT USER ("Notun") */}
          <div className="flex flex-col items-center shrink-0 w-[86px] snap-start">
            {renderThoughtBubble(
              myNote,
              !myNote,
              () => {
                if (myNote) {
                  setViewingNoteId(myNote.id);
                } else {
                  setComposerOpen(true);
                }
              },
              myNote ? "Notunu görüntüle" : "Yeni not bırak"
            )}

            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  if (myStoryIndex !== null) {
                    openStoryAtIndex(myStoryIndex, e.currentTarget.getBoundingClientRect());
                  } else if (myNote) {
                    setViewingNoteId(myNote.id);
                  } else {
                    setComposerOpen(true);
                  }
                }}
                aria-label={
                  myStoryIndex !== null
                    ? "Hikayeni görüntüle"
                    : myNote
                    ? "Notunu görüntüle"
                    : "Not bırak"
                }
                className={cn(
                  "relative rounded-full p-[2.5px] transition-transform duration-150 cursor-pointer active:scale-95",
                  myStoryIndex !== null
                    ? "bg-gradient-to-tr from-[var(--md-sys-color-primary)] via-[var(--md-sys-color-secondary)] to-[var(--md-sys-color-tertiary)] hover:scale-[1.03]"
                    : "ring-1 ring-[var(--lg-border)] hover:ring-[var(--md-sys-color-primary)]/60"
                )}
              >
                <div className="rounded-full p-[2px] bg-[var(--md-sys-color-surface-container-low)]">
                  <Avatar
                    url={currentUser?.avatarUrl}
                    name={currentUser?.displayName || currentUser?.username || "Sen"}
                    size="lg"
                    isBordered={false}
                    className="w-[58px] h-[58px]"
                  />
                </div>
              </button>

              {/* Quick + / Note button on corner */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setComposerOpen(true);
                }}
                aria-label={myNote ? "Notunu düzenle" : "Not oluştur"}
                title={myNote ? "Notunu düzenle" : "Not oluştur"}
                className="absolute bottom-0 right-0 w-[22px] h-[22px] rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center ring-2 ring-[var(--md-sys-color-surface-container-low)] shadow-sm active:scale-90 transition-transform cursor-pointer z-10"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.75]" />
              </button>
            </div>

            <span className="mt-1.5 text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] truncate max-w-[78px] text-center leading-tight">
              Notun
            </span>
          </div>

          {/* 2. PEERS WITH NOTES &/OR STORIES */}
          {peerEntries.map((entry) => {
            const firstName = (
              entry.user.displayName || entry.user.username
            ).split(" ")[0];
            const isOnline =
              onlineUserIds.has(entry.userId) || Boolean(entry.user.isOnline);
            const hasStory = entry.storyGroupIndex !== null;

            return (
              <div
                key={entry.userId}
                className="flex flex-col items-center shrink-0 w-[86px] snap-start group"
              >
                {renderThoughtBubble(
                  entry.note,
                  false,
                  () => {
                    if (entry.note) {
                      setViewingNoteId(entry.note.id);
                    }
                  },
                  `${entry.user.displayName || entry.user.username} notunu aç`
                )}

                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      if (hasStory && entry.storyGroupIndex !== null) {
                        openStoryAtIndex(
                          entry.storyGroupIndex,
                          e.currentTarget.getBoundingClientRect()
                        );
                      } else if (entry.note) {
                        setViewingNoteId(entry.note.id);
                      } else {
                        onStartDirectChat(entry.userId);
                      }
                    }}
                    aria-label={
                      hasStory
                        ? `${entry.user.displayName || entry.user.username} hikayesini görüntüle`
                        : entry.note
                        ? `${entry.user.displayName || entry.user.username} notunu görüntüle`
                        : `${entry.user.displayName || entry.user.username} ile sohbet başlat`
                    }
                    className={cn(
                      "relative rounded-full p-[2.5px] transition-transform duration-150 cursor-pointer active:scale-95 group-hover:scale-[1.03]",
                      hasStory
                        ? entry.hasUnviewedStory
                          ? "bg-gradient-to-tr from-[var(--md-sys-color-primary)] via-[var(--md-sys-color-secondary)] to-[var(--md-sys-color-tertiary)]"
                          : "bg-[var(--md-sys-color-outline-variant)]"
                        : "ring-1 ring-[var(--lg-border)] group-hover:ring-[var(--md-sys-color-primary)]/50"
                    )}
                  >
                    <div className="rounded-full p-[2px] bg-[var(--md-sys-color-surface-container-low)]">
                      <Avatar
                        url={entry.user.avatarUrl}
                        name={entry.user.displayName || entry.user.username}
                        size="lg"
                        isBordered={false}
                        className="w-[58px] h-[58px]"
                      />
                    </div>
                  </button>

                  {isOnline && (
                    <span
                      title="Çevrimiçi"
                      className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-[var(--md-sys-color-surface-container-low)] pointer-events-none"
                    />
                  )}
                </div>

                <span
                  className={cn(
                    "mt-1.5 text-[11px] truncate max-w-[78px] text-center leading-tight transition-colors",
                    entry.note || hasStory
                      ? "font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)]"
                      : "font-medium text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)]"
                  )}
                >
                  {firstName}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Note Composer Modal */}
      <NoteComposerModal
        isOpen={composerOpen}
        existingNote={myNote}
        hasActiveStory={myStoryIndex !== null}
        onClose={() => setComposerOpen(false)}
        onSaved={handleNoteSaved}
        onDeleted={handleNoteDeleted}
      />

      {/* Note Viewer Sheet */}
      <NoteViewerSheet
        note={viewingNote}
        hasActiveStory={
          viewingNote ? storyIndexByUserId.has(viewingNote.userId) : false
        }
        onClose={() => setViewingNoteId(null)}
        onEditOwnNote={() => setComposerOpen(true)}
        onDeleteOwnNote={handleNoteDeleted}
        onOpenStory={(rect) => {
          if (!viewingNote) return;
          const idx = storyIndexByUserId.get(viewingNote.userId);
          if (idx !== undefined) {
            openStoryAtIndex(idx, rect);
          }
        }}
        onCreateStory={() => openStoryCreate()}
        onLikeToggled={handleLikeToggled}
        onReplySent={onNoteReplySent}
      />

      {/* Story Viewer (seamless integration right inside Messages!) */}
      {selectedStoryUserIndex !== null && (
        <StoryViewer
          usersWithStories={usersWithStories}
          initialUserIndex={selectedStoryUserIndex}
          originRect={storyOriginRect}
          onClose={() => {
            setSelectedStoryUserIndex(null);
            setStoryOriginRect(null);
          }}
          onStoryDeleted={() => {
            loadStories();
          }}
        />
      )}
    </>
  );
}
