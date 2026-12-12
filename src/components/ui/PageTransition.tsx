import React, { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useLocation } from "react-router";
import { PageSilhouette } from "./Skeleton";

export function PageTransition({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const isFirstRender = useRef(true);
  const prevPathnameRef = useRef(location.pathname);
  const [showSilhouette, setShowSilhouette] = useState(false);

  // Scroll cleanly to top and show a brief, native-feeling skeleton silhouette on route switch
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });

    if (isFirstRender.current) {
      isFirstRender.current = false;
      prevPathnameRef.current = location.pathname;
      return;
    }

    if (prevPathnameRef.current === location.pathname) {
      return;
    }
    prevPathnameRef.current = location.pathname;

    setShowSilhouette(true);
    const timer = window.setTimeout(
      () => setShowSilhouette(false),
      shouldReduceMotion ? 90 : 210
    );

    return () => window.clearTimeout(timer);
  }, [location.pathname, shouldReduceMotion]);

  return (
    <div className="relative w-full h-full flex-1 flex flex-col">
      {showSilhouette ? (
        <div
          key={`silhouette-${location.pathname}`}
          className="w-full h-full flex-1 flex flex-col"
        >
          <PageSilhouette pathname={location.pathname} />
        </div>
      ) : (
        <motion.div
          key={location.pathname}
          initial={shouldReduceMotion ? false : { opacity: 0.45 }}
          animate={{ opacity: 1 }}
          transition={{ duration: shouldReduceMotion ? 0.01 : 0.16, ease: "easeOut" }}
          className="w-full h-full flex-1 flex flex-col"
        >
          {children}
        </motion.div>
      )}
    </div>
  );
}
