import React from "react";
import {
  Headphones,
  Coffee,
  Rocket,
  BookOpen,
  Sparkles,
  Moon,
  Flame,
  MessageCircle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "../../lib/utils";

export interface NoteMoodOption {
  id: string;
  label: string;
  Icon: LucideIcon;
  colorClass: string;
  bgClass: string;
}

export const NOTE_MOODS: NoteMoodOption[] = [
  {
    id: "music",
    label: "Müzik",
    Icon: Headphones,
    colorClass: "text-sky-500",
    bgClass: "bg-sky-500/14",
  },
  {
    id: "coffee",
    label: "Kahve",
    Icon: Coffee,
    colorClass: "text-amber-600 dark:text-amber-400",
    bgClass: "bg-amber-500/14",
  },
  {
    id: "rocket",
    label: "Odak",
    Icon: Rocket,
    colorClass: "text-violet-500",
    bgClass: "bg-violet-500/14",
  },
  {
    id: "study",
    label: "Ders",
    Icon: BookOpen,
    colorClass: "text-emerald-500",
    bgClass: "bg-emerald-500/14",
  },
  {
    id: "sparkle",
    label: "Enerjik",
    Icon: Sparkles,
    colorClass: "text-cyan-500",
    bgClass: "bg-cyan-500/14",
  },
  {
    id: "night",
    label: "Gece",
    Icon: Moon,
    colorClass: "text-indigo-500 dark:text-indigo-400",
    bgClass: "bg-indigo-500/14",
  },
  {
    id: "fire",
    label: "Heyecanlı",
    Icon: Flame,
    colorClass: "text-orange-500",
    bgClass: "bg-orange-500/14",
  },
  {
    id: "thought",
    label: "Düşünce",
    Icon: MessageCircle,
    colorClass: "text-rose-500",
    bgClass: "bg-rose-500/14",
  },
];

// Backward-compatibility map for any legacy stored Unicode mood values
const LEGACY_EMOJI_TO_MOOD_ID: Record<string, string> = {
  "🎧": "music",
  "☕": "coffee",
  "🚀": "rocket",
  "📚": "study",
  "✨": "sparkle",
  "🌙": "night",
  "🔥": "fire",
  "💭": "thought",
};

export function resolveNoteMood(value?: string | null): NoteMoodOption | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalizedId = LEGACY_EMOJI_TO_MOOD_ID[trimmed] || trimmed.toLowerCase();
  return NOTE_MOODS.find((m) => m.id === normalizedId) || null;
}

export function NoteMoodIcon({
  value,
  size = "sm",
  className,
}: {
  value?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const mood = resolveNoteMood(value);
  if (!mood) return null;
  const Icon = mood.Icon;
  const sizeClass =
    size === "xs"
      ? "w-3 h-3"
      : size === "sm"
      ? "w-3.5 h-3.5"
      : size === "md"
      ? "w-4.5 h-4.5"
      : "w-6 h-6";

  return <Icon className={cn(sizeClass, mood.colorClass, "shrink-0", className)} aria-hidden="true" />;
}
