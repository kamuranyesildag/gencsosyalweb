import React, { useEffect, useRef } from "react";
import { useLocation } from "react-router";

/**
 * Zero-overhead route transition container.
 * Resets scroll instantly on route change without forcing React/Framer Motion
 * full-subtree remounts on every click.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const prevPathnameRef = useRef(location.pathname);

  useEffect(() => {
    if (prevPathnameRef.current !== location.pathname) {
      prevPathnameRef.current = location.pathname;
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [location.pathname]);

  return (
    <div className="relative w-full h-full flex-1 flex flex-col">
      {children}
    </div>
  );
}
