import React, { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router";
import {
  Search,
  X,
  SquarePen,
  Users,
  CheckCheck,
  MessageSquare,
  UserPlus,
  Image as ImageIcon,
  Sparkles,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../context/useAuth";
import { useUnreadStore } from "../../context/useUnreadStore";
import { useMessagesSocket } from "../../hooks/useMessagesSocket";
import { Avatar } from "../ui/Avatar";
import { StateAnimation } from "../ui/StateAnimation";
import { VerifiedBadge } from "../VerifiedBadge";
import { Skeleton, SkeletonCircle } from "../ui/Skeleton";
import { NewMessageDialog } from "../NewMessageDialog";
import { CreateGroupModal } from "./CreateGroupModal";
import { GroupAvatar } from "./GroupAvatar";
import { ChatThreadPanel } from "./ChatThreadPanel";
import { MessageNotesTray } from "./MessageNotesTray";
import { formatTimeAgo, cn } from "../../lib/utils";
import { toast } from "../ui/Toast";
import type {
  ChatMessage,
  ConversationSummary,
  MessageUserBrief,
  TypingUserEvent,
} from "./types";

type InboxFilter = "primary" | "requests" | "general";

interface ConversationRowProps {
  conv: ConversationSummary;
  isSelected: boolean;
  isOtherOnline: boolean;
  typingList?: TypingUserEvent[];
  currentUserId?: number;
  onSelect: (conversationId: number) => void;
}

const ConversationRow = React.memo(function ConversationRow({
  conv,
  isSelected,
  isOtherOnline,
  typingList,
  currentUserId,
  onSelect,
}: ConversationRowProps) {
  const hasUnread = conv.unreadCount > 0 && !isSelected;
  const otherUser = conv.otherUser;

  const renderPreview = () => {
    if (typingList && typingList.length > 0) {
      const label = conv.isGroup
        ? `${typingList[0].displayName || typingList[0].username} yazıyor...`
        : "yazıyor...";
      return (
        <span className="text-[var(--md-sys-color-primary)] font-semibold truncate">
          {label}
        </span>
      );
    }

    const lm = conv.lastMessage;
    if (!lm) {
      return (
        <span className="text-slate-400 dark:text-slate-500 italic truncate">
          Sohbeti başlatın
        </span>
      );
    }

    if (lm.messageType === "SYSTEM") {
      return <span className="truncate">{lm.content}</span>;
    }

    const isMine = lm.senderId === currentUserId;
    const prefix = conv.isGroup
      ? isMine
        ? "Siz: "
        : `${lm.sender?.displayName?.split(" ")[0] || lm.sender?.username || ""}: `
      : "";

    return (
      <span className="flex items-center gap-1 min-w-0 truncate">
        {isMine && !conv.isGroup && (
          <CheckCheck
            className={cn(
              "w-3.5 h-3.5 shrink-0",
              lm.isRead ? "text-[var(--md-sys-color-primary)]" : "text-slate-400"
            )}
          />
        )}
        {lm.mediaUrl && !lm.content ? (
          <span className="inline-flex items-center gap-1 truncate">
            {prefix && <span>{prefix}</span>}
            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Fotoğraf</span>
          </span>
        ) : (
          <span className="truncate">
            {prefix}
            {lm.content}
          </span>
        )}
      </span>
    );
  };

  return (
    <button
      type="button"
      onClick={() => onSelect(conv.id)}
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 72px" }}
      className={cn(
        "w-full flex items-center gap-3.5 px-4 py-3.5 min-h-[72px] text-left transition-colors duration-100 cursor-pointer relative",
        isSelected
          ? "bg-[#1D9BF0]/12"
          : "bg-transparent hover:bg-[var(--glass-tint-hover)]"
      )}
    >
      {/* Avatar */}
      {conv.isGroup ? (
        <GroupAvatar
          avatarUrl={conv.avatarUrl}
          name={conv.name}
          members={conv.membersPreview}
          size="lg"
        />
      ) : (
        <div className="relative shrink-0">
          <Avatar
            url={otherUser?.avatarUrl}
            name={otherUser?.displayName || otherUser?.username}
            size="lg"
            className="w-12 h-12 ring-1 ring-[var(--md-sys-color-outline-variant)]"
          />
          {isOtherOnline && (
            <span
              title="Çevrimiçi"
              className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-[var(--md-sys-color-surface)]"
            />
          )}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2 mb-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={cn(
                "truncate text-sm sm:text-[15px] tracking-tight",
                isSelected
                  ? "font-extrabold text-[var(--md-sys-color-on-secondary-container)]"
                  : hasUnread
                  ? "font-extrabold text-[var(--md-sys-color-on-surface)]"
                  : "font-bold text-[var(--md-sys-color-on-surface)]"
              )}
            >
              {conv.isGroup
                ? conv.name || "Grup Sohbeti"
                : otherUser?.displayName || otherUser?.username || "Kullanıcı"}
            </span>

            {!conv.isGroup && otherUser?.isVerified && (
              <VerifiedBadge iconClassName="w-3.5 h-3.5" withModal={false} />
            )}

            {conv.isGroup && (
              <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] shrink-0 tabular-nums">
                · {conv.memberCount} üye
              </span>
            )}
          </div>

          <span
            className={cn(
              "text-[11px] shrink-0 tabular-nums",
              hasUnread
                ? "text-[var(--md-sys-color-primary)] font-bold"
                : "text-[var(--md-sys-color-on-surface-variant)] font-medium"
            )}
          >
            {formatTimeAgo(conv.updatedAt)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <p
            className={cn(
              "text-xs sm:text-[13px] truncate flex-1",
              hasUnread
                ? "font-semibold text-[var(--md-sys-color-on-surface)]"
                : "text-[var(--md-sys-color-on-surface-variant)]"
            )}
          >
            {renderPreview()}
          </p>

          {hasUnread && (
            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
              {conv.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
});

interface MessagingWorkspaceProps {
  activeConversationId: number | null;
}

export function MessagingWorkspace({ activeConversationId }: MessagingWorkspaceProps) {
  const navigate = useNavigate();
  const { user: currentUser } = useAuthStore();

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filter, setFilter] = useState<InboxFilter>("primary");
  const [quickContacts, setQuickContacts] = useState<MessageUserBrief[]>([]);

  // 350ms search debounce for ultra-smooth OLED typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const [showNewMsg, setShowNewMsg] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);

  // Real-time event state bridged down into the active ChatThreadPanel
  const [lastIncomingMessage, setLastIncomingMessage] = useState<ChatMessage | null>(null);
  const [detailRefreshNonce, setDetailRefreshNonce] = useState(0);
  const [readReceiptNonce, setReadReceiptNonce] = useState(0);
  const [notesRefreshNonce, setNotesRefreshNonce] = useState(0);
  const [typingByConv, setTypingByConv] = useState<Record<number, TypingUserEvent[]>>({});
  const typingTimeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const fetchConversations = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetchApi("/messages/conversations?page=1&limit=50");
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.data)) {
        setConversations(json.data);
      }
    } catch {
      // Ignore transient fetch errors
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConversations(false);
    fetchApi("/users/suggestions?limit=10")
      .then((r) => r.json())
      .then((json) => {
        const list = Array.isArray(json.data)
          ? json.data
          : Array.isArray(json.data?.suggestions)
          ? json.data.suggestions
          : [];
        setQuickContacts(list.filter((u: any) => u && u.id !== currentUser?.id));
      })
      .catch(() => {});
  }, [fetchConversations, currentUser?.id]);

  // Real-time WebSocket listeners
  const { onlineUserIds, sendTyping } = useMessagesSocket({
    onMessageCreated: ({ conversationId, message }) => {
      setLastIncomingMessage(message);

      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.id === conversationId);
        if (idx === -1) {
          fetchConversations(true);
          return prev;
        }
        const target = prev[idx];
        const isViewing = activeConversationId === conversationId;
        const isFromOther =
          message.sender?.id !== currentUser?.id && message.messageType !== "SYSTEM";

        const updated: ConversationSummary = {
          ...target,
          updatedAt: message.createdAt,
          unreadCount: isViewing
            ? 0
            : target.unreadCount + (isFromOther ? 1 : 0),
          lastMessage: {
            id: message.id,
            conversationId,
            senderId: message.sender?.id || 0,
            content: message.content,
            mediaUrl: message.mediaUrl,
            messageType: message.messageType || "TEXT",
            isRead: message.isRead,
            createdAt: message.createdAt,
            sender: message.sender
              ? {
                  id: message.sender.id,
                  username: message.sender.username,
                  displayName: message.sender.displayName,
                }
              : undefined,
          },
        };

        const rest = prev.filter((c) => c.id !== conversationId);
        return [updated, ...rest];
      });

      if (activeConversationId !== conversationId && message.sender?.id !== currentUser?.id) {
        useUnreadStore.getState().fetchUnread();
      }
    },

    onConversationCreated: () => {
      fetchConversations(true);
    },

    onConversationUpdated: ({ conversationId }) => {
      fetchConversations(true);
      if (conversationId === activeConversationId) {
        setDetailRefreshNonce((n) => n + 1);
      }
    },

    onConversationRemoved: ({ conversationId }) => {
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      if (activeConversationId === conversationId) {
        navigate("/messages", { replace: true });
      }
    },

    onConversationRead: ({ conversationId }) => {
      if (conversationId === activeConversationId) {
        setReadReceiptNonce((n) => n + 1);
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId && c.lastMessage
            ? { ...c, lastMessage: { ...c.lastMessage, isRead: true } }
            : c
        )
      );
    },

    onTypingStart: (evt) => {
      const key = `${evt.conversationId}:${evt.userId}`;
      const existingTimer = typingTimeoutsRef.current.get(key);
      if (existingTimer) clearTimeout(existingTimer);

      setTypingByConv((prev) => {
        const list = prev[evt.conversationId] || [];
        if (list.some((t) => t.userId === evt.userId)) return prev;
        return { ...prev, [evt.conversationId]: [...list, evt] };
      });

      const autoClear = setTimeout(() => {
        setTypingByConv((prev) => {
          const list = prev[evt.conversationId] || [];
          return {
            ...prev,
            [evt.conversationId]: list.filter((t) => t.userId !== evt.userId),
          };
        });
        typingTimeoutsRef.current.delete(key);
      }, 4500);

      typingTimeoutsRef.current.set(key, autoClear);
    },

    onTypingStop: (evt) => {
      const key = `${evt.conversationId}:${evt.userId}`;
      const existingTimer = typingTimeoutsRef.current.get(key);
      if (existingTimer) {
        clearTimeout(existingTimer);
        typingTimeoutsRef.current.delete(key);
      }
      setTypingByConv((prev) => {
        const list = prev[evt.conversationId] || [];
        if (!list.some((t) => t.userId === evt.userId)) return prev;
        return {
          ...prev,
          [evt.conversationId]: list.filter((t) => t.userId !== evt.userId),
        };
      });
    },

    onNoteUpdated: () => {
      setNotesRefreshNonce((n) => n + 1);
    },

    onNoteDeleted: () => {
      setNotesRefreshNonce((n) => n + 1);
    },
  });

  useEffect(() => {
    const timers = typingTimeoutsRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  const openConversation = useCallback(
    (conversationId: number) => {
      navigate(`/messages/${conversationId}`);
    },
    [navigate]
  );

  const handleStartDirectChat = async (targetUserId: number) => {
    try {
      const res = await fetchApi("/messages/conversations", {
        method: "POST",
        data: { targetUserId },
      });
      const json = await res.json();
      if (res.ok && json.success && json.data?.id) {
        fetchConversations(true);
        openConversation(json.data.id);
      } else {
        toast.error(json?.error?.message || "Sohbet başlatılamadı.");
      }
    } catch {
      toast.error("Bağlantı hatası oluştu.");
    }
  };

  const handleMarkedRead = useCallback((conversationId: number) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c))
    );
  }, []);

  const handleMessageSent = useCallback(
    (conversationId: number, msg: ChatMessage) => {
      setConversations((prev) => {
        const target = prev.find((c) => c.id === conversationId);
        if (!target) {
          fetchConversations(true);
          return prev;
        }
        const updated: ConversationSummary = {
          ...target,
          updatedAt: msg.createdAt,
          unreadCount: 0,
          lastMessage: {
            id: msg.id,
            conversationId,
            senderId: msg.sender?.id || currentUser?.id || 0,
            content: msg.content,
            mediaUrl: msg.mediaUrl,
            messageType: msg.messageType || "TEXT",
            isRead: msg.isRead,
            createdAt: msg.createdAt,
            sender: msg.sender
              ? {
                  id: msg.sender.id,
                  username: msg.sender.username,
                  displayName: msg.sender.displayName,
                }
              : undefined,
          },
        };
        return [updated, ...prev.filter((c) => c.id !== conversationId)];
      });
    },
    [currentUser?.id, fetchConversations]
  );

  const handleLeftGroup = useCallback(
    (conversationId: number) => {
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      navigate("/messages", { replace: true });
    },
    [navigate]
  );

  const unreadTotals = useMemo(() => {
    let primary = 0;
    let requests = 0;
    let general = 0;
    for (const c of conversations) {
      const count = c.unreadCount || 0;
      if (!c.isGroup) primary += count;
      if (count > 0) requests += 1;
      if (c.isGroup) general += count;
    }
    return { primary, requests, general };
  }, [conversations]);

  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      if (filter === "requests" && (c.unreadCount || 0) <= 0) return false;
      if (filter === "general" && !c.isGroup) return false;

      if (debouncedQuery.trim()) {
        const q = debouncedQuery.toLowerCase().trim();
        const title = c.isGroup
          ? (c.name || "").toLowerCase()
          : (c.otherUser?.displayName || c.otherUser?.username || "").toLowerCase();
        const username = c.isGroup ? "" : (c.otherUser?.username || "").toLowerCase();
        const lastContent = (c.lastMessage?.content || "").toLowerCase();
        return title.includes(q) || username.includes(q) || lastContent.includes(q);
      }
      return true;
    });
  }, [conversations, filter, debouncedQuery]);

  const activeTypingUsers = activeConversationId
    ? typingByConv[activeConversationId] || []
    : [];

  return (
    <div
      className={cn(
        "flex w-full bg-transparent transition-colors",
        activeConversationId
          ? "h-[100dvh] md:h-screen"
          : "min-h-[100dvh] md:h-screen"
      )}
    >
      {/* LEFT INBOX RAIL — Frosted glass conversation list over aurora mesh */}
      <section
        aria-label="Sohbet Listesi"
        className={cn(
          "flex flex-col w-full md:w-[348px] lg:w-[388px] md:shrink-0 md:gs-rail bg-transparent md:h-full",
          activeConversationId ? "hidden md:flex" : "flex"
        )}
      >
        {/* Inbox Header (OLED Flat) */}
        <div className="px-4 pt-3.5 pb-2.5 bg-[var(--md-sys-color-surface)] border-b border-[var(--lg-border)] space-y-3 shrink-0 sticky top-0 md:static z-10">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-[20px] font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight">
              Mesajlar
            </h1>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCreateGroup(true)}
                aria-label="Yeni Grup Oluştur"
                title="Yeni Grup Oluştur"
                className="inline-flex items-center gap-1.5 h-8.5 px-3 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] cursor-pointer transition-colors"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Grup</span>
              </button>
              <button
                type="button"
                onClick={() => setShowNewMsg(true)}
                aria-label="Yeni Sohbet Başlat"
                title="Yeni Sohbet Başlat"
                className="w-8.5 h-8.5 rounded-full bg-[#1D9BF0] text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              >
                <SquarePen className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Full-Width Rounded "Ara veya Genç AI'a sor" Capsule */}
          <div className="relative flex items-center">
            <Search className="w-4 h-4 absolute left-3.5 text-[var(--md-sys-color-on-surface-variant)] pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ara veya Genç AI'a sor"
              aria-label="Ara veya Genç AI'a sor"
              className="w-full rounded-full bg-[var(--md-sys-color-surface-container-low)] focus:bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] focus:border-[#1D9BF0]/55 pl-10 pr-20 h-10 text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] outline-none transition-colors"
            />
            <div className="absolute right-1.5 flex items-center gap-1">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Aramayı temizle"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  navigate(
                    searchQuery.trim()
                      ? `/ai?q=${encodeURIComponent(searchQuery.trim())}`
                      : "/ai"
                  )
                }
                title="Genç AI'a sor"
                aria-label="Genç AI'a sor"
                className="h-7 px-2.5 rounded-full bg-[#1D9BF0]/16 text-[#1D9BF0] hover:bg-[#1D9BF0]/24 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Sparkles className="w-3 h-3" />
                <span>AI</span>
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Inbox Body with gs-scroll-clearance on mobile so floating dock never clips */}
        <div className="flex-1 overflow-y-auto gs-scroll-clearance md:pb-4">
          {/* Active Contacts & 24h Notes Strip */}
          {!debouncedQuery && (
            <MessageNotesTray
              onlineUserIds={onlineUserIds}
              quickContacts={quickContacts}
              notesRefreshNonce={notesRefreshNonce}
              onStartDirectChat={handleStartDirectChat}
              onNoteReplySent={(conversationId, msg) => {
                handleMessageSent(conversationId, msg);
                fetchConversations(true);
              }}
            />
          )}

          {/* Compact Pill Filters: Birincil | İstekler | Genel */}
          <div className="px-4 py-2.5 flex items-center gap-2 border-b border-[var(--lg-border)] overflow-x-auto no-scrollbar">
            {(
              [
                { id: "primary", label: "Birincil", badge: unreadTotals.primary },
                { id: "requests", label: "İstekler", badge: unreadTotals.requests },
                { id: "general", label: "Genel", badge: unreadTotals.general },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => React.startTransition(() => setFilter(tab.id))}
                  className={cn(
                    "h-8 px-3.5 rounded-full text-xs font-semibold transition-colors duration-100 inline-flex items-center gap-1.5 cursor-pointer shrink-0 border",
                    active
                      ? "bg-[#1D9BF0] border-[#1D9BF0] text-white font-bold"
                      : "bg-[var(--md-sys-color-surface-container-low)] border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                  )}
                >
                  <span>{tab.label}</span>
                  {tab.badge > 0 && (
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none tabular-nums",
                        active
                          ? "bg-white/25 text-white"
                          : "bg-[#1D9BF0]/18 text-[#1D9BF0]"
                      )}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Conversations List — Flat Boxless OLED Rows with 1px Hairline Dividers */}
          {loading ? (
            <div className="divide-y divide-[var(--lg-border)]">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-3.5 px-4 py-3.5">
                  <SkeletonCircle size="lg" />
                  <div className="flex-1 space-y-2">
                    <div className="flex justify-between">
                      <Skeleton className="h-4 w-28 rounded-full" />
                      <Skeleton className="h-3 w-10 rounded-full" />
                    </div>
                    <Skeleton className="h-3.5 w-44 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredConversations.length > 0 ? (
            <div className="divide-y divide-[var(--lg-border)]">
              {filteredConversations.map((conv) => {
                const isSelected = activeConversationId === conv.id;
                const otherUser = conv.otherUser;
                const isOtherOnline = Boolean(
                  !conv.isGroup &&
                    otherUser &&
                    (onlineUserIds.has(otherUser.id) || otherUser.isOnline)
                );

                return (
                  <ConversationRow
                    key={conv.id}
                    conv={conv}
                    isSelected={isSelected}
                    isOtherOnline={isOtherOnline}
                    typingList={typingByConv[conv.id]}
                    currentUserId={currentUser?.id}
                    onSelect={openConversation}
                  />
                );
              })}
            </div>
          ) : (
            <div className="px-6 py-14 text-center flex flex-col items-center">
              <StateAnimation
                variant={searchQuery.trim() ? "empty-search" : "empty-messages"}
                size="md"
                className="mb-4"
              />
              <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                {searchQuery.trim()
                  ? "Sonuç Bulunamadı"
                  : filter === "requests"
                  ? "Okunmamış İstek Yok"
                  : filter === "general"
                  ? "Henüz Grup Sohbetiniz Yok"
                  : "Mesaj Kutunuz Boş"}
              </h3>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1 max-w-[240px] leading-relaxed">
                {searchQuery.trim()
                  ? `"${searchQuery}" ile eşleşen sohbet bulunamadı.`
                  : filter === "requests"
                  ? "Tüm mesajlarınız okundu. Yeni bir mesaj geldiğinde burada görünür."
                  : filter === "general"
                  ? "Arkadaşlarınız veya proje ekibinizle hemen bir grup sohbeti oluşturun."
                  : "Yeni bir sohbet veya grup oluşturarak konuşmaya başlayın."}
              </p>
              {!searchQuery.trim() && filter !== "requests" && (
                <button
                  type="button"
                  onClick={() =>
                    filter === "general" ? setShowCreateGroup(true) : setShowNewMsg(true)
                  }
                  className="lg-btn-primary mt-4 inline-flex items-center gap-2 min-h-[42px] px-5 rounded-full text-xs font-semibold cursor-pointer"
                >
                  {filter === "general" ? (
                    <>
                      <Users className="w-4 h-4" />
                      <span>İlk Grubu Oluştur</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>Sohbet Başlat</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* RIGHT ACTIVE CHAT PANE */}
      <section
        aria-label="Aktif Sohbet"
        className={cn(
          "flex-1 min-w-0 h-full",
          activeConversationId ? "flex" : "hidden md:flex"
        )}
      >
        {activeConversationId ? (
          <ChatThreadPanel
            conversationId={activeConversationId}
            onlineUserIds={onlineUserIds}
            typingUsers={activeTypingUsers}
            incomingMessage={lastIncomingMessage}
            detailRefreshNonce={detailRefreshNonce}
            readReceiptNonce={readReceiptNonce}
            showBackButton
            onBack={() => navigate("/messages")}
            onSendTyping={sendTyping}
            onMessageSent={handleMessageSent}
            onMarkedRead={handleMarkedRead}
            onConversationChanged={() => fetchConversations(true)}
            onLeftGroup={handleLeftGroup}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-transparent">
            <div className="liquid-glass rounded-[28px] p-8 max-w-md flex flex-col items-center">
              <StateAnimation
                variant="empty-messages"
                size="lg"
                className="mb-4"
              />
              <h2 className="text-xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight">
                Mesajlarınız Burada
              </h2>
              <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-1.5 max-w-sm leading-relaxed">
                Soldaki listeden bir sohbet seçin, birebir mesaj başlatın veya ekibiniz için yeni bir grup sohbeti oluşturun.
              </p>
              <div className="flex items-center justify-center gap-3 mt-6 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowCreateGroup(true)}
                  className="lg-btn-primary inline-flex items-center gap-2 min-h-[44px] px-6 rounded-full text-sm font-semibold cursor-pointer"
                >
                  <Users className="w-4.5 h-4.5" />
                  <span>Yeni Grup Oluştur</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewMsg(true)}
                  className="lg-btn-outline inline-flex items-center gap-2 min-h-[44px] px-6 rounded-full text-sm font-semibold cursor-pointer"
                >
                  <SquarePen className="w-4.5 h-4.5" />
                  <span>Yeni Sohbet</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* MODALS */}
      <NewMessageDialog
        isOpen={showNewMsg}
        onClose={() => setShowNewMsg(false)}
        onSwitchToGroup={() => setShowCreateGroup(true)}
        onConversationStarted={(convId) => {
          fetchConversations(true);
          openConversation(convId);
        }}
      />

      <CreateGroupModal
        isOpen={showCreateGroup}
        onClose={() => setShowCreateGroup(false)}
        onGroupCreated={(convId) => {
          fetchConversations(true);
          openConversation(convId);
        }}
      />
    </div>
  );
}
