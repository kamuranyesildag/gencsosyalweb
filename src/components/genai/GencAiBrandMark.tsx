import React from "react";
import { cn } from "../../lib/utils";

export function GencAiBrandMark({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const sizes = {
    sm: "w-7 h-7 rounded-xl",
    md: "w-9 h-9 rounded-xl",
    lg: "w-12 h-12 rounded-2xl",
    xl: "w-16 h-16 rounded-[22px]",
  };

  const iconSizes = {
    sm: "w-4 h-4",
    md: "w-5 h-5",
    lg: "w-6 h-6",
    xl: "w-8 h-8",
  };

  return (
    <div
      className={cn(
        "relative inline-flex items-center justify-center shrink-0 bg-gradient-to-br from-[#1d4ed8] via-[#2563eb] to-[#4f46e5] text-white shadow-[0_8px_24px_-6px_rgba(37,99,235,0.48)] ring-1 ring-white/25",
        sizes[size],
        className
      )}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={cn(iconSizes[size])}
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 2.75L14.35 8.65L20.25 11L14.35 13.35L12 19.25L9.65 13.35L3.75 11L9.65 8.65L12 2.75Z"
          fill="currentColor"
          fillOpacity="0.96"
        />
        <circle cx="18.75" cy="5.25" r="1.65" fill="currentColor" fillOpacity="0.85" />
        <circle cx="5.25" cy="17.75" r="1.25" fill="currentColor" fillOpacity="0.65" />
      </svg>
    </div>
  );
}
