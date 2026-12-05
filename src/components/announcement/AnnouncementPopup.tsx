import React, { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuthStore } from '../../context/useAuth';
import { fetchApi } from '../../lib/api';
import { AnnouncementModalContent, AnnouncementItem } from './AnnouncementModalContent';
import { standardTransition, standardExitTransition } from '../../lib/motion';

const LOCAL_STORAGE_SEEN_KEY = 'gencsosyal_seen_announcements_v2';
const LEGACY_STORAGE_SEEN_KEY = 'gencsosyal_seen_announcements';

const popupBackdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: standardTransition },
  exit: { opacity: 0, transition: standardExitTransition },
};

const popupModalVariants = {
  hidden: { opacity: 0, scale: 0.96, y: 10 },
  visible: { opacity: 1, scale: 1, y: 0, transition: standardTransition },
  exit: { opacity: 0, scale: 0.96, y: -8, transition: standardExitTransition },
};

function getAnnouncementToken(item: Pick<AnnouncementItem, 'id' | 'startsAt'>): string {
  if (!item.id) return '';
  const ts = item.startsAt ? new Date(item.startsAt).getTime() : 0;
  return `${item.id}:${Number.isFinite(ts) ? ts : 0}`;
}

export function AnnouncementPopup() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuthStore();
  const [queue, setQueue] = useState<AnnouncementItem[]>([]);
  const hasFetchedRef = useRef(false);

  const currentAnnouncement = queue[0] || null;
  const isOpen = Boolean(currentAnnouncement);

  // Read dismissed tokens + legacy numeric IDs
  const isLocallyDismissed = useCallback((item: AnnouncementItem): boolean => {
    if (!item.id) return false;
    try {
      const v2Raw = localStorage.getItem(LOCAL_STORAGE_SEEN_KEY);
      if (v2Raw) {
        const parsed = JSON.parse(v2Raw);
        if (Array.isArray(parsed)) {
          const token = getAnnouncementToken(item);
          if (parsed.includes(token)) return true;
        }
      }

      // Only fall back to legacy ID list if startsAt wasn't recently updated past legacy check
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_SEEN_KEY);
      if (legacyRaw && !item.startsAt) {
        const legacyParsed = JSON.parse(legacyRaw);
        if (Array.isArray(legacyParsed) && legacyParsed.includes(item.id)) {
          return true;
        }
      }
    } catch {
      return false;
    }
    return false;
  }, []);

  const storeLocallyDismissed = useCallback((item: AnnouncementItem) => {
    if (!item.id) return;
    try {
      const token = getAnnouncementToken(item);
      const raw = localStorage.getItem(LOCAL_STORAGE_SEEN_KEY);
      const existing: string[] = raw ? JSON.parse(raw) : [];
      const next = Array.isArray(existing) ? existing : [];
      if (!next.includes(token)) {
        // Keep last 100 tokens bounded
        const bounded = [...next.filter((entry) => !entry.startsWith(`${item.id}:`)), token].slice(-100);
        localStorage.setItem(LOCAL_STORAGE_SEEN_KEY, JSON.stringify(bounded));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Fetch active announcements
  const fetchActiveAnnouncements = useCallback(async () => {
    try {
      const res = await fetchApi('/announcements/active');
      const json = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        const unreadItems = (json.data as AnnouncementItem[]).filter(
          (item) => item.id && !isLocallyDismissed(item)
        );

        if (unreadItems.length > 0) {
          setQueue(unreadItems);
        }
      }
    } catch (err) {
      console.error('Failed to load active announcements:', err);
    }
  }, [isLocallyDismissed]);

  // Fetch once after initial auth load
  useEffect(() => {
    if (authLoading) return;
    if (hasFetchedRef.current) return;
    hasFetchedRef.current = true;

    const timer = setTimeout(() => {
      fetchActiveAnnouncements();
    }, 550);

    return () => clearTimeout(timer);
  }, [authLoading, fetchActiveAnnouncements]);

  // Refetch if user logs in
  useEffect(() => {
    if (isAuthenticated && user?.id) {
      hasFetchedRef.current = false;
      fetchActiveAnnouncements();
    }
  }, [isAuthenticated, user?.id, fetchActiveAnnouncements]);

  // Allow admin/in-app actions to trigger an immediate announcement refresh
  useEffect(() => {
    const onRefresh = () => {
      fetchActiveAnnouncements();
    };
    window.addEventListener('announcements_refresh', onRefresh);
    return () => window.removeEventListener('announcements_refresh', onRefresh);
  }, [fetchActiveAnnouncements]);

  // Handle dismiss without flickering backdrop when advancing queue
  const handleDismiss = useCallback(
    (clickedCta: boolean = false) => {
      if (!currentAnnouncement?.id) {
        setQueue([]);
        return;
      }

      storeLocallyDismissed(currentAnnouncement);

      fetchApi(`/announcements/${currentAnnouncement.id}/seen`, {
        method: 'POST',
        data: { clickedCta },
      }).catch((err) => {
        console.error('Failed to mark announcement as seen on server:', err);
      });

      setQueue((prevQueue) => prevQueue.slice(1));
    },
    [currentAnnouncement, storeLocallyDismissed]
  );

  // Keyboard navigation (ESC key)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        handleDismiss(false);
      }
    };

    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleDismiss]);

  return (
    <AnimatePresence>
      {isOpen && currentAnnouncement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          {/* Stable Backdrop */}
          <motion.div
            key="announcement-backdrop"
            variants={popupBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => handleDismiss(false)}
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
          />

          {/* Modal Container smoothly morphing between queued announcements */}
          <AnimatePresence mode="wait">
            <motion.div
              key={currentAnnouncement.id || 'announcement-card'}
              variants={popupModalVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              role="dialog"
              aria-modal="true"
              aria-labelledby="announcement-title"
              className="relative z-10 w-full max-w-[460px] my-auto"
            >
              <AnnouncementModalContent
                announcement={currentAnnouncement}
                onClose={() => handleDismiss(false)}
                onCtaClick={() => handleDismiss(true)}
                queuedCount={queue.length}
              />
            </motion.div>
          </AnimatePresence>
        </div>
      )}
    </AnimatePresence>
  );
}
