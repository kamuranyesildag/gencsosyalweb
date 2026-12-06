import { create } from "zustand";

export interface SharedPostForStory {
  id: number;
  content: string;
  createdAt: string;
  visibility?: string;
  likeCount?: number;
  commentCount?: number;
  mediaUrl?: string | null;
  mediaType?: "image" | "video" | null;
  communityName?: string | null;
  projectTitle?: string | null;
  musicTrack?: {
    id?: number | string;
    externalId?: string;
    title: string;
    artist: string;
    album?: string | null;
    artworkUrl?: string | null;
    previewUrl?: string | null;
    coverColor?: string | null;
  } | null;
  musicStartSec?: number | null;
  user: {
    id: number;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
    isVerified?: boolean;
  };
}

interface StoryCreateModalState {
  isOpen: boolean;
  sharedPost: SharedPostForStory | null;
  openStoryCreate: () => void;
  openStoryCreateWithPost: (post: SharedPostForStory) => void;
  setSharedPost: (post: SharedPostForStory | null) => void;
  closeStoryCreate: () => void;
}

export const useStoryCreateModalStore = create<StoryCreateModalState>((set) => ({
  isOpen: false,
  sharedPost: null,
  openStoryCreate: () => set({ isOpen: true, sharedPost: null }),
  openStoryCreateWithPost: (post) => set({ isOpen: true, sharedPost: post }),
  setSharedPost: (post) => set({ sharedPost: post }),
  closeStoryCreate: () => set({ isOpen: false, sharedPost: null }),
}));
