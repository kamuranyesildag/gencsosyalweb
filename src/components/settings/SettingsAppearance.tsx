import React from "react";
import { Palette } from "lucide-react";
import { ThemeStudioContent } from "../ui/ThemeStudioModal";

interface SettingsAppearanceProps {
  showMsg: (text: string, type?: "success" | "error") => void;
}

export function SettingsAppearance({ showMsg }: SettingsAppearanceProps) {
  return (
    <div className="space-y-5">
      <section className="liquid-glass rounded-[26px] p-5 sm:p-6 space-y-5">
        <div className="pb-4 border-b border-[var(--lg-border)]">
          <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <Palette className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Tema Stüdyosu ve Görünüm
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            Seçtiğiniz görünüm modu, renk paleti ve yüzey dokusu tüm sayfalara anında uygulanır ve tarayıcınızda hatırlanır.
          </p>
        </div>

        <ThemeStudioContent onNotify={(msg) => showMsg(msg, "success")} />
      </section>
    </div>
  );
}
