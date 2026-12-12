import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { useLocation } from "react-router";

/**
 * Subtle, non-blocking top edge progress hairline during route switches.
 * No full-screen logo overlay; pages transition smoothly via skeleton silhouettes.
 */
export function RouteLoadingBar() {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const isFirstRender = useRef(true);
  const prevPathnameRef = useRef(location.pathname);

  const [isLoading, setIsLoading] = useState(false);
  const [barKey, setBarKey] = useState(0);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      prevPathnameRef.current = location.pathname;
      return;
    }

    if (prevPathnameRef.current === location.pathname) {
      return;
    }
    prevPathnameRef.current = location.pathname;

    setBarKey((k) => k + 1);
    setIsLoading(true);

    const dismissMs = shouldReduceMotion ? 100 : 280;
    const timer = window.setTimeout(() => {
      setIsLoading(false);
    }, dismissMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [location.pathname, shouldReduceMotion]);

  return (
    <AnimatePresence>
      {isLoading && (
        <motion.div
          key={`route-hairline-${barKey}`}
          aria-hidden="true"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          className="fixed top-0 left-0 right-0 z-[9990] h-[2.5px] pointer-events-none select-none overflow-hidden"
        >
          <motion.div
            initial={{ scaleX: 0.08 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: shouldReduceMotion ? 0.08 : 0.26,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{ transformOrigin: "left center", willChange: "transform" }}
            className="h-full w-full bg-[var(--md-sys-color-primary)] shadow-[0_0_10px_var(--md-sys-color-primary)]"
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
