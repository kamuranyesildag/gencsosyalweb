export const GOOGLE_PLAY_URL =
  "https://play.google.com/store/apps/details?id=com.gencsosyal.app";
/** @deprecated Google Play Store yayında; tüm Android yönlendirmeleri Google Play'e gider. */
export const ANDROID_APK_URL = GOOGLE_PLAY_URL;
export const LINUX_DEB_URL = "https://gencsosyal.com/genc-sosyal-linux-x64.deb";
export const LINUX_TAR_URL = "https://gencsosyal.com/genc-sosyal-linux-x64.tar.gz";

export interface LinuxPackageOption {
  id: "deb" | "targz";
  label: string;
  shortLabel: string;
  distros: string;
  sizeLabel: string;
  filename: string;
  url: string;
  installCommand: string;
}

export const LINUX_PACKAGES: readonly LinuxPackageOption[] = [
  {
    id: "deb",
    label: "Ubuntu / Debian / Pardus",
    shortLabel: ".deb Paketi",
    distros: "Ubuntu · Debian · Linux Mint · Pop!_OS · Pardus",
    sizeLabel: "8.7 MB",
    filename: "genc-sosyal-linux-x64.deb",
    url: LINUX_DEB_URL,
    installCommand:
      "curl -LO https://gencsosyal.com/genc-sosyal-linux-x64.deb && sudo apt install ./genc-sosyal-linux-x64.deb",
  },
  {
    id: "targz",
    label: "Tüm Linux Dağıtımları",
    shortLabel: ".tar.gz Arşivi",
    distros: "Arch · Fedora · openSUSE ve diğer dağıtımlar",
    sizeLabel: "11 MB",
    filename: "genc-sosyal-linux-x64.tar.gz",
    url: LINUX_TAR_URL,
    installCommand:
      "curl -LO https://gencsosyal.com/genc-sosyal-linux-x64.tar.gz && tar -xzf genc-sosyal-linux-x64.tar.gz && cd genc-sosyal-linux-x64 && ./install.sh",
  },
] as const;

export type DetectedClientPlatform = "android" | "ios" | "linux" | "desktop";

export function detectClientPlatform(): DetectedClientPlatform {
  if (typeof navigator === "undefined") return "desktop";
  const ua = (navigator.userAgent || "").toLowerCase();
  if (/android/.test(ua)) return "android";
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/linux/.test(ua) && !/android/.test(ua)) return "linux";
  return "desktop";
}

/**
 * Returns true when running inside a regular web browser tab
 * (excludes installed PWAs, Android WebViews/Capacitor, Electron, and Tauri wrappers).
 */
export function isRunningInWebBrowser(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }

  const ua = navigator.userAgent || "";
  const win = window as unknown as Record<string, unknown>;

  // Native desktop / mobile hybrid wrappers
  if (
    Boolean(win.Capacitor) ||
    Boolean(win.__TAURI__) ||
    Boolean(win.__TAURI_INTERNALS__) ||
    /Electron|GencSosyalApp|; wv\)/i.test(ua)
  ) {
    return false;
  }

  // Installed standalone PWA
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;

  if (isStandalone) return false;

  return true;
}
