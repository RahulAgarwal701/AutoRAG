"use client";

import { useState } from "react";

/** Lightweight responsive bar chart without a charting dependency. */
export function BarChart({
  data,
  color = "hsl(var(--primary))",
  height = 180,
  formatLabel,
}: {
  data: { label: string; value: number }[];
  color?: string;
  height?: number;
  formatLabel?: (label: string) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((point) => point.value));
  const ticks = [max, Math.round(max / 2), 0];
  const active = hover === null ? null : data[hover];

  return (
    <div className="relative">
      <div className="flex gap-3">
        <div className="flex flex-col justify-between py-1 text-right text-[10px] tabular-nums text-muted-foreground" style={{ height }}>
          {ticks.map((tick, index) => <span key={index}>{tick}</span>)}
        </div>
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between py-1">
            {ticks.map((_, index) => <span key={index} className="border-t border-dashed border-border" />)}
          </div>
          <div className="relative flex items-end gap-[3px]" style={{ height }} onMouseLeave={() => setHover(null)}>
            {data.map((point, index) => (
              <button
                key={point.label}
                type="button"
                onMouseEnter={() => setHover(index)}
                onFocus={() => setHover(index)}
                className="group relative flex h-full flex-1 items-end focus:outline-none"
                aria-label={`${point.label}: ${point.value}`}
              >
                <span
                  className="w-full rounded-t-[4px] transition-all"
                  style={{
                    height: `${Math.max(point.value ? 4 : 1.5, (point.value / max) * 100)}%`,
                    background: color,
                    opacity: hover === null || hover === index ? 1 : 0.35,
                  }}
                />
              </button>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
            <span>{formatLabel ? formatLabel(data[0]?.label ?? "") : data[0]?.label}</span>
            <span>{formatLabel ? formatLabel(data.at(-1)?.label ?? "") : data.at(-1)?.label}</span>
          </div>
        </div>
      </div>
      {active && (
        <div className="pointer-events-none absolute right-0 top-0 rounded-lg border bg-card px-3 py-1.5 text-xs shadow-lg">
          <span className="text-muted-foreground">{formatLabel ? formatLabel(active.label) : active.label}</span>
          <span className="ml-2 font-semibold tabular-nums">{active.value}</span>
        </div>
      )}
    </div>
  );
}
