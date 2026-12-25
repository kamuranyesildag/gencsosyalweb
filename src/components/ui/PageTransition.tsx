import React, { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useLocation } from "react-router";
import { easeFluid } from "../../lib/motion";

export function PageTransition({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const prevPathnameRef = useRef(location.pathname);

  useEffect(() => {
    if (prevPathnameRef.current !== location.pathname) {
      prevPathnameRef.current = location.pathname;
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [location.pathname]);

  return (
    <motion.div
      key={location.pathname}
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8, scale: 0.996 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: shouldReduceMotion ? 0.01 : 0.22,
        ease: easeFluid,
      }}
      className="relative w-full h-full flex-1 flex flex-col will-change-transform"
    >
      {children}
    </motion.div>
  );
}
