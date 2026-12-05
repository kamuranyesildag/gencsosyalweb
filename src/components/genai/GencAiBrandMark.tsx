import React from "react";
import { cn } from "../../lib/utils";

interface GencAiBrandMarkProps {
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_MAP = {
  xs: "w-6 h-6 rounded-lg",
  sm: "w-8 h-8 rounded-xl",
  md: "w-10 h-10 rounded-2xl",
  lg: "w-14 h-14 rounded-[18px]",
  xl: "w-16 h-16 rounded-[22px]",
};

export function GencAiBrandMark({ size = "md", className }: GencAiBrandMarkProps) {
  return (
    <div
      className={cn(
        "relative inline-flex items-center justify-center shrink-0 overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-sky-500 text-white shadow-sm ring-1 ring-white/25 select-none",
        SIZE_MAP[size],
        className
      )}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-[62%] h-[62%]"
      >
        <path
          d="M18 4.5C18.8 11.4 24.6 17.2 31.5 18C24.6 18.8 18.8 24.6 18 31.5C17.2 24.6 11.4 18.8 4.5 18C11.4 17.2 17.2 11.4 18 4.5Z"
          fill="currentColor"
          fillOpacity="0.96"
        />
        <circle cx="27.5" cy="8.5" r="2.1" fill="currentColor" fillOpacity="0.72" />
        <circle cx="9.2" cy="27.2" r="1.4" fill="currentColor" fillOpacity="0.58" />
      </svg>
    </div>
  );
}
