"use client";

import { clsx } from "clsx";

const STYLES: Record<string, string> = {
  PASSED: "bg-emerald-400/10 text-emerald-300 border-emerald-400/20",
  COMPLETED: "bg-emerald-400/10 text-emerald-300 border-emerald-400/20",
  CONNECTED: "bg-emerald-400/10 text-emerald-300 border-emerald-400/20",
  ACTIVE: "bg-emerald-400/10 text-emerald-300 border-emerald-400/20",
  FAILED: "bg-red-400/10 text-red-300 border-red-400/20",
  ERROR: "bg-red-400/10 text-red-300 border-red-400/20",
  CRITICAL: "bg-red-400/10 text-red-300 border-red-400/20",
  HIGH: "bg-orange-400/10 text-orange-300 border-orange-400/20",
  MEDIUM: "bg-amber-400/10 text-amber-300 border-amber-400/20",
  LOW: "bg-white/5 text-text-secondary border-white/10",
  INFO: "bg-sky-400/10 text-sky-300 border-sky-400/20",
  UNKNOWN: "bg-white/5 text-text-secondary border-white/10",
  RUNNING: "bg-sky-400/10 text-sky-300 border-sky-400/20",
  PENDING: "bg-white/5 text-text-secondary border-white/10",
  DISCONNECTED: "bg-white/5 text-text-secondary border-white/10",
  CANCELLED: "bg-white/5 text-text-secondary border-white/10",
  OPEN: "bg-peach-soft text-peach border-peach/30",
};

export function StatusBadge({ value }: { value: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold uppercase tracking-wide",
        STYLES[value] ?? "bg-white/5 text-text-secondary border-white/10"
      )}
    >
      {value.replace(/_/g, " ")}
    </span>
  );
}
