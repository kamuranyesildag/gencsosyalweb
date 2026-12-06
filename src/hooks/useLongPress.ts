import React, { useRef, useCallback } from "react";

interface UseLongPressOptions {
  onLongPress: () => void;
  delayMs?: number;
  disabled?: boolean;
}

export function useLongPress({
  onLongPress,
  delayMs = 420,
  disabled = false,
}: UseLongPressOptions) {
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const triggeredRef = useRef(false);

  const clear = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPosRef.current = null;
  }, []);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (disabled) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      triggeredRef.current = false;
      clear();
      startPosRef.current = { x: e.clientX, y: e.clientY };
      timerRef.current = window.setTimeout(() => {
        triggeredRef.current = true;
        timerRef.current = null;
        onLongPress();
      }, delayMs);
    },
    [clear, delayMs, disabled, onLongPress]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!startPosRef.current) return;
      const dx = Math.abs(e.clientX - startPosRef.current.x);
      const dy = Math.abs(e.clientY - startPosRef.current.y);
      if (dx > 8 || dy > 8) {
        clear();
      }
    },
    [clear]
  );

  const onPointerUp = useCallback(() => {
    clear();
  }, [clear]);

  const onPointerCancel = useCallback(() => {
    clear();
  }, [clear]);

  const onPointerLeave = useCallback(() => {
    clear();
  }, [clear]);

  const onContextMenu = useCallback(
    (e: React.MouseEvent) => {
      if (disabled) return;
      e.preventDefault();
      if (!triggeredRef.current) {
        clear();
        triggeredRef.current = true;
        onLongPress();
      }
    },
    [clear, disabled, onLongPress]
  );

  const consumeLongPressClick = useCallback((e?: React.MouseEvent) => {
    if (triggeredRef.current) {
      e?.preventDefault();
      e?.stopPropagation();
      triggeredRef.current = false;
      return true;
    }
    return false;
  }, []);

  return {
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onPointerLeave,
      onContextMenu,
    },
    consumeLongPressClick,
  };
}
