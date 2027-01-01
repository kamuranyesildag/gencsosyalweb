/**
 * Non-blocking Web Haptics Utility (deferred via queueMicrotask so button click INP is unaffected)
 */
export const triggerHaptic = (type: "light" | "medium" | "heavy" | "selection" = "light") => {
  if (typeof window === "undefined" || !("navigator" in window) || !("vibrate" in navigator)) {
    return;
  }
  queueMicrotask(() => {
    try {
      if (type === "light") {
        navigator.vibrate(10);
      } else if (type === "medium") {
        navigator.vibrate(20);
      } else if (type === "heavy") {
        navigator.vibrate([26, 18, 26]);
      } else if (type === "selection") {
        navigator.vibrate(6);
      }
    } catch {
      // Silently ignore if browser blocks vibration
    }
  });
};
