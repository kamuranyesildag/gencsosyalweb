import React, { useMemo, useState } from "react";
import { cn } from "../../lib/utils";
import type { AccountTypeKey } from "../../constants/accountTypes";

export interface AnalyticsDailyPoint {
  date: string;
  label: string;
  profileViews: number;
  postViews: number;
  interactions: number;
  newFollowers: number;
}

export interface AnalyticsResponseData {
  range: "7d" | "30d" | "90d";
  periodDays: number;
  account: {
    accountType: AccountTypeKey;
    accountCategory: string | null;
    publicAnalyticsEnabled: boolean;
    isMinor: boolean;
    isPrivate: boolean;
    isVerified: boolean;
  };
  overview: {
    profileViews: { current: number; previous: number; allTime: number; changePct: number };
    postViews: { current: number; previous: number; allTime: number; changePct: number };
    interactions: { current: number; previous: number; allTime: number; changePct: number };
    likesReceived: { current: number; previous: number; allTime: number; changePct: number };
    commentsReceived: { current: number; previous: number; allTime: number; changePct: number };
    bookmarksReceived: { current: number; allTime: number };
    projectInteractions: {
      current: number;
      allTime: number;
      likesAllTime: number;
      commentsAllTime: number;
    };
    followers: { currentNew: number; previousNew: number; allTime: number; changePct: number };
    engagementRate: number;
  };
  dailySeries: AnalyticsDailyPoint[];
  contentBreakdown: {
    totalPosts: number;
    normalPosts: number;
    mediaPosts: number;
    pollPosts: number;
    projects: number;
    storiesAndHighlights: number;
  };
  topPosts: Array<{
    id: number;
    publicId?: string;
    content: string;
    postType: string;
    hasMedia: boolean;
    viewCount: number;
    likeCount: number;
    commentCount: number;
    bookmarkCount: number;
    score: number;
    createdAt: string;
  }>;
  topProjects: Array<{
    id: number;
    title: string;
    category: string;
    status: string;
    likeCount: number;
    commentCount: number;
    score: number;
    createdAt: string;
  }>;
  securityHealth: {
    score: number;
    level: string;
    twoFactorEnabled: boolean;
    isMinor: boolean;
    checklist: Array<{
      id: string;
      title: string;
      description: string;
      completed: boolean;
      actionLabel: string;
      actionPath: string;
    }>;
  };
}

export type ChartMetricKey =
  | "interactions"
  | "profileViews"
  | "postViews"
  | "newFollowers";

/**
 * Compact inline sparkline SVG for KPI cards
 */
export function MetricSparkline({
  values,
  color = "var(--md-sys-color-primary)",
  className,
}: {
  values: number[];
  color?: string;
  className?: string;
}) {
  const { linePath, areaPath } = useMemo(() => {
    const safe = values.length > 1 ? values : [0, values[0] ?? 0];
    const max = Math.max(1, ...safe);
    const w = 120;
    const h = 34;
    const padY = 4;

    const pts = safe.map((v, i) => {
      const x = (i / Math.max(1, safe.length - 1)) * w;
      const y = h - padY - (v / max) * (h - padY * 2);
      return { x, y };
    });

    const dLine = pts
      .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");

    const dArea = `${dLine} L${w},${h} L0,${h} Z`;
    return { linePath: dLine, areaPath: dArea };
  }, [values]);

  const gradId = useMemo(
    () => `spark-${Math.random().toString(36).slice(2, 9)}`,
    []
  );

  return (
    <svg
      viewBox="0 0 120 34"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={cn("w-full h-8 overflow-visible", className)}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Interactive SVG Area + Bar Trend Chart with hover/tap crosshair inspection
 */
export function InteractiveTrendChart({
  series,
  metric,
  chartMode,
  metricLabel,
  accentColor = "var(--md-sys-color-primary)",
}: {
  series: AnalyticsDailyPoint[];
  metric: ChartMetricKey;
  chartMode: "area" | "bar";
  metricLabel: string;
  accentColor?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const safeSeries = series.length > 0 ? series : [];
  const values = safeSeries.map((d) => Number(d[metric] || 0));
  const maxVal = Math.max(1, ...values);

  // Nice top tick value for horizontal gridlines
  const niceMax = useMemo(() => {
    if (maxVal <= 4) return 4;
    if (maxVal <= 10) return Math.ceil(maxVal / 2) * 2;
    const mag = Math.pow(10, Math.floor(Math.log10(maxVal)));
    return Math.ceil(maxVal / mag) * mag;
  }, [maxVal]);

  const svgWidth = 720;
  const svgHeight = 232;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 18;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const points = useMemo(() => {
    if (safeSeries.length === 0) return [];
    return safeSeries.map((item, idx) => {
      const val = Number(item[metric] || 0);
      const x =
        safeSeries.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (safeSeries.length - 1)) * plotW;
      const y = padTop + plotH - (val / niceMax) * plotH;
      return { x, y, val, item, idx };
    });
  }, [safeSeries, metric, niceMax, plotW, plotH]);

  // Smooth Catmull-Rom / cubic Bezier curve path for area chart
  const { lineD, areaD } = useMemo(() => {
    if (points.length === 0) return { lineD: "", areaD: "" };
    if (points.length === 1) {
      const p = points[0];
      return {
        lineD: `M${p.x},${p.y} L${p.x + 1},${p.y}`,
        areaD: `M${p.x},${padTop + plotH} L${p.x},${p.y} L${p.x + 1},${p.y} L${p.x + 1},${padTop + plotH} Z`,
      };
    }

    let d = `M${points[0].x.toFixed(2)},${points[0].y.toFixed(2)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(points.length - 1, i + 2)];

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = Math.min(padTop + plotH, Math.max(padTop, p1.y + (p2.y - p0.y) / 6));
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = Math.min(padTop + plotH, Math.max(padTop, p2.y - (p3.y - p1.y) / 6));

      d += ` C${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`;
    }

    const first = points[0];
    const last = points[points.length - 1];
    const area = `${d} L${last.x.toFixed(2)},${(padTop + plotH).toFixed(2)} L${first.x.toFixed(2)},${(padTop + plotH).toFixed(2)} Z`;
    return { lineD: d, areaD: area };
  }, [points, plotH]);

  const activePoint =
    hoveredIdx !== null && points[hoveredIdx]
      ? points[hoveredIdx]
      : null;

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const gradId = useMemo(
    () => `area-grad-${Math.random().toString(36).slice(2, 9)}`,
    []
  );

  // X-axis label indices (5 evenly spaced)
  const xLabelIndices = useMemo(() => {
    const n = safeSeries.length;
    if (n <= 1) return [0];
    if (n <= 7) return safeSeries.map((_, i) => i);
    const step = Math.floor((n - 1) / 4);
    const idxs = [0, step, step * 2, step * 3, n - 1];
    return Array.from(new Set(idxs));
  }, [safeSeries]);

  const barSlotW = safeSeries.length > 0 ? plotW / safeSeries.length : 12;
  const barW = Math.max(3, Math.min(22, barSlotW * 0.62));

  return (
    <div className="relative select-none">
      {/* Live inspected point header bar (always takes steady height -> zero layout shift) */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-h-[28px] mb-2 text-xs">
        {activePoint ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--md-sys-color-on-surface)]">
            <span className="font-bold">{activePoint.item.label}</span>
            <span className="text-[var(--md-sys-color-outline)]" aria-hidden="true">·</span>
            <span className="font-mono font-bold tabular-nums text-[var(--md-sys-color-primary)]">
              {activePoint.val.toLocaleString("tr-TR")} {metricLabel}
            </span>
            <span className="hidden sm:inline text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
              Profil: {activePoint.item.profileViews} · Gönderi: {activePoint.item.postViews} · Takipçi: +{activePoint.item.newFollowers}
            </span>
          </div>
        ) : (
          <div className="text-[var(--md-sys-color-on-surface-variant)]">
            Detay görmek için grafikteki herhangi bir günün üzerine gelin veya dokunun.
          </div>
        )}
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-[210px] sm:h-[245px] overflow-visible"
          role="img"
          aria-label={`${metricLabel} günlük performans grafiği`}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accentColor} stopOpacity="0.28" />
              <stop offset="85%" stopColor={accentColor} stopOpacity="0.03" />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Ticks */}
          {yTicks.map((ratio) => {
            const y = padTop + plotH - ratio * plotH;
            const tickVal = Math.round(ratio * niceMax);
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  x2={svgWidth - padRight}
                  y1={y}
                  y2={y}
                  stroke="var(--lg-border)"
                  strokeDasharray={ratio === 0 ? undefined : "3 4"}
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[var(--md-sys-color-on-surface-variant)] text-[10px] font-mono tabular-nums"
                >
                  {tickVal}
                </text>
              </g>
            );
          })}

          {/* Chart Body: Area vs Bars */}
          {chartMode === "area" ? (
            <>
              <path d={areaD} fill={`url(#${gradId})`} />
              <path
                d={lineD}
                fill="none"
                stroke={accentColor}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Subtle dots on small ranges */}
              {points.length <= 14 &&
                points.map((p) => (
                  <circle
                    key={p.item.date}
                    cx={p.x}
                    cy={p.y}
                    r={hoveredIdx === p.idx ? 5.5 : 3}
                    fill={hoveredIdx === p.idx ? accentColor : "var(--md-sys-color-surface)"}
                    stroke={accentColor}
                    strokeWidth="2"
                  />
                ))}
            </>
          ) : (
            points.map((p) => {
              const bx = padLeft + p.idx * barSlotW + (barSlotW - barW) / 2;
              const barH = Math.max(p.val > 0 ? 5 : 2, (p.val / niceMax) * plotH);
              const by = padTop + plotH - barH;
              const isActive = hoveredIdx === p.idx;
              return (
                <rect
                  key={p.item.date}
                  x={bx}
                  y={by}
                  width={barW}
                  height={barH}
                  rx={Math.min(5, barW / 2)}
                  fill={
                    p.val > 0
                      ? accentColor
                      : "var(--md-sys-color-surface-container-highest)"
                  }
                  opacity={hoveredIdx === null || isActive ? (p.val > 0 ? 0.92 : 0.45) : 0.38}
                  className="transition-opacity duration-150"
                />
              );
            })
          )}

          {/* Hover Crosshair & Active Point Halo */}
          {activePoint && (
            <g className="pointer-events-none">
              <line
                x1={
                  chartMode === "bar"
                    ? padLeft + activePoint.idx * barSlotW + barSlotW / 2
                    : activePoint.x
                }
                x2={
                  chartMode === "bar"
                    ? padLeft + activePoint.idx * barSlotW + barSlotW / 2
                    : activePoint.x
                }
                y1={padTop}
                y2={padTop + plotH}
                stroke={accentColor}
                strokeWidth="1"
                strokeDasharray="3 3"
                opacity="0.55"
              />
              {chartMode === "area" && (
                <>
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r="9"
                    fill={accentColor}
                    opacity="0.18"
                  />
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r="4.5"
                    fill={accentColor}
                    stroke="var(--md-sys-color-surface)"
                    strokeWidth="2"
                  />
                </>
              )}
            </g>
          )}

          {/* Invisible hit zones for smooth mouse + touch scrubbing */}
          {points.map((p) => {
            const slotW = plotW / Math.max(1, points.length);
            const hitX =
              chartMode === "bar"
                ? padLeft + p.idx * barSlotW
                : p.x - slotW / 2;
            return (
              <rect
                key={`hit-${p.item.date}`}
                x={Math.max(padLeft, hitX)}
                y={padTop}
                width={slotW}
                height={plotH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredIdx(p.idx)}
                onClick={() => setHoveredIdx(p.idx === hoveredIdx ? null : p.idx)}
              />
            );
          })}
        </svg>

        {/* X-Axis Labels */}
        <div className="flex items-center justify-between pl-9 pr-3 mt-1 text-[11px] font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
          {xLabelIndices.map((idx) => (
            <span key={idx}>{safeSeries[idx]?.label || ""}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Precision SVG Ring Gauge (Engagement Rate or Security Health Score)
 */
export function RadialProgressRing({
  value,
  max = 100,
  size = 112,
  strokeWidth = 9,
  color = "var(--md-sys-color-primary)",
  centerValue,
  centerLabel,
}: {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  centerValue: string;
  centerLabel: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(max, value));
  const offset = circumference - (clamped / max) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--md-sys-color-surface-container-highest)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span className="text-xl font-extrabold font-mono tabular-nums text-[var(--md-sys-color-on-surface)] leading-none">
          {centerValue}
        </span>
        <span className="text-[10.5px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-tight">
          {centerLabel}
        </span>
      </div>
    </div>
  );
}

export interface DonutSegment {
  id: string;
  label: string;
  value: number;
  color: string;
}

/**
 * Clean Precision SVG Donut Chart for Content Format Breakdown
 */
export function ContentDonutChart({
  segments,
  totalLabel = "Toplam İçerik",
}: {
  segments: DonutSegment[];
  totalLabel?: string;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const size = 168;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const activeSeg = segments.find((s) => s.id === activeId) || null;

  let cumulative = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div
        className="relative inline-flex items-center justify-center shrink-0"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--md-sys-color-surface-container-highest)"
            strokeWidth={strokeWidth}
          />
          {total > 0 &&
            segments
              .filter((s) => s.value > 0)
              .map((seg) => {
                const frac = seg.value / total;
                const dashLen = Math.max(4, frac * circumference - 3);
                const dashOffset = -cumulative * circumference;
                cumulative += frac;
                const isHighlighted = activeId === null || activeId === seg.id;
                return (
                  <circle
                    key={seg.id}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={activeId === seg.id ? strokeWidth + 3 : strokeWidth}
                    strokeDasharray={`${dashLen} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    opacity={isHighlighted ? 1 : 0.35}
                    className="transition-all duration-200 cursor-pointer"
                    onMouseEnter={() => setActiveId(seg.id)}
                    onMouseLeave={() => setActiveId(null)}
                  />
                );
              })}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
          <span className="text-2xl font-extrabold font-mono tabular-nums text-[var(--md-sys-color-on-surface)] leading-none">
            {(activeSeg ? activeSeg.value : total).toLocaleString("tr-TR")}
          </span>
          <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-tight line-clamp-2">
            {activeSeg ? activeSeg.label : totalLabel}
          </span>
        </div>
      </div>

      {/* Structured tabular legend */}
      <div className="flex-1 w-full divide-y divide-[var(--lg-border)]">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          return (
            <div
              key={seg.id}
              onMouseEnter={() => setActiveId(seg.id)}
              onMouseLeave={() => setActiveId(null)}
              className={cn(
                "flex items-center justify-between gap-3 py-2.5 px-2 -mx-2 rounded-xl transition-colors cursor-default",
                activeId === seg.id && "bg-[var(--md-sys-color-surface-container)]/60"
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                  aria-hidden="true"
                />
                <span className="text-xs sm:text-[13px] font-medium text-[var(--md-sys-color-on-surface)] truncate">
                  {seg.label}
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums text-xs">
                <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                  {seg.value.toLocaleString("tr-TR")}
                </span>
                <span className="w-9 text-right text-[var(--md-sys-color-on-surface-variant)]">
                  %{pct}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
