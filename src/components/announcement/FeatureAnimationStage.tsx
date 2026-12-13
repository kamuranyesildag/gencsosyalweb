import React from "react";
import { motion } from "motion/react";
import {
  Sparkles,
  Music,
  Smile,
  Star,
  ChevronRight,
  Share2,
  ShieldCheck,
  CheckCircle2,
  Trophy,
  Rocket,
  Users,
  MessageCircle,
  Bell,
  Heart,
  Zap,
  Palette,
  Flame,
} from "lucide-react";
import type {
  AnnouncementAccentColor,
  FeatureAnimationKey,
} from "../../lib/announcementTemplates";
import { cn } from "../../lib/utils";

interface FeatureAnimationStageProps {
  animationKey: FeatureAnimationKey;
  accentColor?: AnnouncementAccentColor;
  locationBadge?: string;
}

const ACCENT_GRADIENTS: Record<AnnouncementAccentColor, string> = {
  sky: "from-[#071426] via-[#0c2340] to-[#081326]",
  emerald: "from-[#041f18] via-[#063829] to-[#051b14]",
  violet: "from-[#170b2e] via-[#261147] to-[#120926]",
  amber: "from-[#261704] via-[#3d2305] to-[#1b1104]",
  rose: "from-[#290914] via-[#450d20] to-[#1c070e]",
};

export function FeatureAnimationStage({
  animationKey,
  accentColor = "sky",
  locationBadge,
}: FeatureAnimationStageProps) {
  const bgGradient = ACCENT_GRADIENTS[accentColor] || ACCENT_GRADIENTS.sky;

  return (
    <div
      className={cn(
        "relative w-full h-48 sm:h-52 overflow-hidden bg-gradient-to-br flex items-center justify-center px-4 select-none",
        bgGradient
      )}
    >
      {/* Subtle animated ambient aura */}
      <motion.div
        aria-hidden="true"
        animate={{
          scale: [1, 1.15, 1],
          opacity: [0.35, 0.55, 0.35],
        }}
        transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-sky-400/20 blur-3xl pointer-events-none"
      />
      <motion.div
        aria-hidden="true"
        animate={{
          scale: [1.1, 0.95, 1.1],
          opacity: [0.25, 0.45, 0.25],
        }}
        transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -bottom-14 -left-10 w-44 h-44 rounded-full bg-violet-500/20 blur-3xl pointer-events-none"
      />

      {/* Top-Left Live Feature Location Indicator */}
      {locationBadge && (
        <div className="absolute top-3 left-3.5 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/15 text-[10.5px] font-bold text-white/90 max-w-[75%]">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <span className="truncate">{locationBadge}</span>
        </div>
      )}

      {/* Scene Dispatcher */}
      <div className="relative z-10 w-full flex items-center justify-center pt-3">
        {animationKey === "story_studio" && <StoryStudioScene />}
        {animationKey === "story_post_share" && <StoryPostShareScene />}
        {animationKey === "close_friends" && <CloseFriendsScene />}
        {animationKey === "support_center" && <SupportCenterScene />}
        {animationKey === "youth_league" && <YouthLeagueScene />}
        {animationKey === "teknofest" && <TeknofestScene />}
        {animationKey === "teams_collab" && <TeamsCollabScene />}
        {animationKey === "live_chat" && <LiveChatScene />}
        {animationKey === "spotlight" && <SpotlightScene />}
      </div>
    </div>
  );
}

function StoryStudioScene() {
  return (
    <div className="flex items-center gap-4">
      {/* Mini 9:16 Phone Canvas */}
      <div className="relative w-28 h-40 rounded-2xl bg-[#161911] border border-white/20 shadow-2xl overflow-hidden flex flex-col justify-between p-2">
        {/* Left Slider */}
        <motion.div
          animate={{ height: ["28px", "48px", "28px"] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          className="absolute left-1.5 top-1/2 -translate-y-1/2 w-1 rounded-full bg-white/50"
        />

        {/* Animated Floating Text & Music Pill */}
        <motion.div
          animate={{ y: [4, -4, 4] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          className="mt-6 mx-auto px-2.5 py-1 rounded-lg bg-sky-500/30 border border-sky-400/50 text-[10px] font-black text-white shadow"
        >
          Aa Yeni An!
        </motion.div>

        <motion.div
          animate={{ scale: [0.95, 1.03, 0.95] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          className="mx-auto px-2 py-0.5 rounded-full bg-black/70 border border-white/20 flex items-center gap-1 text-[8px] text-white/90"
        >
          <Music className="w-2.5 h-2.5 text-sky-400" />
          <span>Lo-Fi Ritmi</span>
        </motion.div>

        {/* Bottom Publish Bar */}
        <div className="flex items-center justify-between gap-1 pt-1">
          <div className="flex-1 h-4 rounded-full bg-white/15 flex items-center justify-center text-[7px] font-bold text-white">
            Hikayen
          </div>
          <div className="w-4 h-4 rounded-full bg-[#4f6ef7] flex items-center justify-center text-white">
            <ChevronRight className="w-2.5 h-2.5" />
          </div>
        </div>

        {/* Right Tool Rail Icons */}
        <div className="absolute top-2 right-1.5 flex flex-col gap-1">
          {[
            { label: "Aa", delay: 0 },
            { icon: <Smile className="w-2.5 h-2.5" />, delay: 0.3 },
            { icon: <Music className="w-2.5 h-2.5" />, delay: 0.6 },
            { icon: <Sparkles className="w-2.5 h-2.5" />, delay: 0.9 },
          ].map((tool, i) => (
            <motion.div
              key={i}
              animate={{
                scale: [1, 1.2, 1],
                backgroundColor: ["rgba(0,0,0,0.6)", "rgba(56,189,248,0.85)", "rgba(0,0,0,0.6)"],
              }}
              transition={{ duration: 2.8, delay: tool.delay, repeat: Infinity }}
              className="w-4 h-4 rounded-full flex items-center justify-center text-[7px] font-bold text-white border border-white/15"
            >
              {tool.label || tool.icon}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Animated Feature Badges */}
      <div className="flex flex-col gap-2 text-left">
        {[
          { icon: <span className="font-black text-[11px]">Aa</span>, text: "Yazı & Boyut", color: "bg-sky-500/20 text-sky-300 border-sky-400/30" },
          { icon: <Music className="w-3.5 h-3.5" />, text: "Müzik & Konum", color: "bg-violet-500/20 text-violet-300 border-violet-400/30" },
          { icon: <Palette className="w-3.5 h-3.5" />, text: "Neon Çizim", color: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30" },
        ].map((chip, idx) => (
          <motion.div
            key={chip.text}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.15, duration: 0.35 }}
            className={cn(
              "px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-2 backdrop-blur-md",
              chip.color
            )}
          >
            <span className="inline-flex items-center justify-center">{chip.icon}</span>
            <span>{chip.text}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function StoryPostShareScene() {
  return (
    <div className="flex items-center gap-3">
      {/* Feed Post Card */}
      <motion.div
        animate={{ x: [0, 8, 0], scale: [1, 0.96, 1] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
        className="w-32 rounded-2xl bg-slate-900/90 border border-white/15 p-2.5 shadow-xl text-left space-y-1.5"
      >
        <div className="flex items-center gap-1.5">
          <div className="w-5 h-5 rounded-full bg-sky-500/30 border border-sky-400/50" />
          <div className="h-2 w-14 rounded-full bg-white/30" />
        </div>
        <div className="h-2 w-full rounded-full bg-white/20" />
        <div className="h-2 w-3/4 rounded-full bg-white/15" />
        <div className="pt-1 flex justify-end">
          <span className="px-2 py-0.5 rounded-full bg-sky-500 text-slate-950 text-[8px] font-black inline-flex items-center gap-1">
            <Share2 className="w-2.5 h-2.5" />
            Hikâyeye Ekle
          </span>
        </div>
      </motion.div>

      <motion.div
        animate={{ x: [-2, 4, -2], opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 1.4, repeat: Infinity }}
        className="text-sky-400"
      >
        <ChevronRight className="w-5 h-5" />
      </motion.div>

      {/* Story Card Result */}
      <motion.div
        animate={{ y: [0, -4, 0] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
        className="w-28 h-36 rounded-2xl bg-gradient-to-br from-sky-950 to-indigo-950 border border-sky-400/40 p-2 flex flex-col items-center justify-center gap-1.5 shadow-2xl"
      >
        <div className="w-full rounded-xl bg-slate-900/90 border border-white/20 p-2 text-left">
          <div className="text-[8px] font-bold text-sky-300">@gencsosyal</div>
          <div className="text-[8px] text-white/80 mt-0.5 line-clamp-2">
            Yeni proje yayında!
          </div>
          <div className="text-[7px] text-emerald-300 font-bold mt-1">
            Gönderiyi İncele →
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function CloseFriendsScene() {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative flex items-center justify-center">
        <motion.div
          animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0, 0.5] }}
          transition={{ duration: 2.2, repeat: Infinity }}
          className="absolute w-20 h-20 rounded-full border-2 border-emerald-400"
        />
        <div className="w-16 h-16 rounded-full bg-[#22c55e] flex items-center justify-center shadow-lg shadow-emerald-500/30">
          <Star className="w-8 h-8 text-white fill-white" />
        </div>
      </div>

      <motion.div
        animate={{ y: [0, -3, 0] }}
        transition={{ duration: 2.4, repeat: Infinity }}
        className="px-4 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-extrabold flex items-center gap-2"
      >
        <Star className="w-3.5 h-3.5 fill-current shrink-0" />
        <span>Sadece Yakın Arkadaşlar</span>
      </motion.div>
    </div>
  );
}

function SupportCenterScene() {
  return (
    <div className="flex items-center gap-3.5">
      <motion.div
        animate={{ y: [0, -4, 0] }}
        transition={{ duration: 2.5, repeat: Infinity }}
        className="w-40 rounded-2xl bg-slate-900/90 border border-emerald-400/35 p-3 shadow-2xl space-y-2 text-left"
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            Moderatör Onayı
          </span>
          <motion.span
            animate={{ scale: [1, 1.25, 1] }}
            transition={{ duration: 1.8, repeat: Infinity }}
            className="w-2 h-2 rounded-full bg-emerald-400"
          />
        </div>
        <div className="h-2 w-28 rounded-full bg-white/25" />
        <div className="px-2 py-1 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-[10px] font-extrabold text-emerald-300 flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Kısıtlama Kaldırıldı</span>
        </div>
      </motion.div>

      <motion.div
        animate={{ rotate: [0, -10, 10, 0] }}
        transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1 }}
        className="w-11 h-11 rounded-2xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300 shadow-lg"
      >
        <Bell className="w-5 h-5" />
      </motion.div>
    </div>
  );
}

function YouthLeagueScene() {
  return (
    <div className="flex items-center gap-4">
      <motion.div
        animate={{ rotate: [-4, 4, -4], scale: [1, 1.06, 1] }}
        transition={{ duration: 2.6, repeat: Infinity }}
        className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shadow-xl"
      >
        <Trophy className="w-8 h-8" />
      </motion.div>

      <div className="w-44 space-y-2 text-left">
        {[
          { label: "A) Doğru Yanıt +150 Puan", width: "92%", active: true },
          { label: "B) Sıralama #1 Yükseliş", width: "68%", active: false },
        ].map((bar, idx) => (
          <div
            key={bar.label}
            className="p-2 rounded-xl bg-black/45 border border-white/15 space-y-1"
          >
            <div className="text-[10px] font-bold text-white/90">{bar.label}</div>
            <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
              <motion.div
                initial={{ width: "15%" }}
                animate={{ width: ["20%", bar.width, "20%"] }}
                transition={{ duration: 3, delay: idx * 0.4, repeat: Infinity }}
                className={cn(
                  "h-full rounded-full",
                  bar.active ? "bg-amber-400" : "bg-sky-400"
                )}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TeknofestScene() {
  return (
    <div className="flex items-center gap-4">
      <motion.div
        animate={{ y: [4, -8, 4], x: [-2, 3, -2] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
        className="w-16 h-16 rounded-2xl bg-violet-500/25 border border-violet-400/45 flex items-center justify-center text-violet-300 shadow-2xl"
      >
        <Rocket className="w-8 h-8" />
      </motion.div>
      <div className="space-y-1.5 text-left">
        <div className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-extrabold text-white inline-flex items-center gap-1.5">
          <Rocket className="w-3.5 h-3.5 text-violet-300 shrink-0" />
          <span>TEKNOFEST Proje Vitrini</span>
        </div>
        <div className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-bold text-emerald-300">
          +3 Takım Arkadaşı Katıldı
        </div>
      </div>
    </div>
  );
}

function TeamsCollabScene() {
  return (
    <div className="flex items-center gap-3">
      {["Yazılım", "Tasarım", "Donanım"].map((role, idx) => (
        <motion.div
          key={role}
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 2.2, delay: idx * 0.25, repeat: Infinity }}
          className="w-20 p-2.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 flex flex-col items-center gap-1.5"
        >
          <div className="w-8 h-8 rounded-full bg-sky-500/30 border border-sky-300/40 flex items-center justify-center text-white">
            <Users className="w-4 h-4" />
          </div>
          <span className="text-[10px] font-bold text-white">{role}</span>
        </motion.div>
      ))}
    </div>
  );
}

function LiveChatScene() {
  return (
    <div className="w-56 space-y-2">
      <motion.div
        animate={{ opacity: [0.5, 1, 0.5], x: [-4, 0, -4] }}
        transition={{ duration: 2.6, repeat: Infinity }}
        className="self-start mr-auto max-w-[82%] px-3 py-2 rounded-2xl rounded-tl-sm bg-white/15 border border-white/15 text-[11px] font-semibold text-white flex items-center gap-1.5"
      >
        <MessageCircle className="w-3.5 h-3.5 text-sky-300 shrink-0" />
        <span>Yeni hikâyeni çok beğendim!</span>
        <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      </motion.div>
      <motion.div
        animate={{ opacity: [0.6, 1, 0.6], x: [4, 0, 4] }}
        transition={{ duration: 2.6, delay: 0.6, repeat: Infinity }}
        className="ml-auto max-w-[75%] px-3 py-2 rounded-2xl rounded-tr-sm bg-sky-500 text-slate-950 text-[11px] font-extrabold flex items-center justify-end gap-1"
      >
        <span>Teşekkürler, birlikte üretelim!</span>
        <Heart className="w-3 h-3 fill-rose-600 text-rose-600 shrink-0" />
      </motion.div>
    </div>
  );
}

function SpotlightScene() {
  return (
    <div className="relative flex flex-col items-center gap-2.5">
      <motion.div
        animate={{
          scale: [1, 1.08, 1],
          boxShadow: [
            "0 0 0px rgba(56,189,248,0.2)",
            "0 0 28px rgba(56,189,248,0.55)",
            "0 0 0px rgba(56,189,248,0.2)",
          ],
        }}
        transition={{ duration: 2.4, repeat: Infinity }}
        className="w-16 h-16 rounded-2xl bg-sky-500/25 border border-sky-400/50 flex items-center justify-center text-sky-300"
      >
        <Zap className="w-8 h-8" />
      </motion.div>
      <div className="px-3.5 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-extrabold text-white flex items-center gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
        <span>Yeni Özellik Kullanıma Hazır</span>
      </div>
    </div>
  );
}
