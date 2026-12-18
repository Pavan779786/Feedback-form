"use client";

import type { ComponentType, ReactNode } from "react";
import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import { STATUS_META, type FormStatusKey } from "@/lib/constants";

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const meta = STATUS_META[(status as FormStatusKey) in STATUS_META ? (status as FormStatusKey) : "DRAFT"];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", meta.className, className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}

export function Pill({ children, className, tone = "default" }: { children: ReactNode; className?: string; tone?: "default" | "violet" | "blue" | "emerald" | "amber" | "rose" | "cyan" }) {
  const tones: Record<string, string> = {
    default: "border-white/10 bg-white/[0.04] text-slate-300",
    violet: "border-violet-400/25 bg-violet-500/10 text-violet-200",
    blue: "border-blue-400/25 bg-blue-500/10 text-blue-200",
    emerald: "border-emerald-400/25 bg-emerald-500/10 text-emerald-200",
    amber: "border-amber-400/25 bg-amber-500/10 text-amber-200",
    rose: "border-rose-400/25 bg-rose-500/10 text-rose-200",
    cyan: "border-cyan-400/25 bg-cyan-500/10 text-cyan-200",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap", tones[tone], className)}>{children}</span>;
}

export function Pagination({
  page,
  pageCount,
  total,
  onChange,
  className,
}: {
  page: number;
  pageCount: number;
  total?: number;
  onChange: (page: number) => void;
  className?: string;
}) {
  if (pageCount <= 1) {
    return total !== undefined ? (
      <p className="text-xs text-slate-500">
        {total} {total === 1 ? "result" : "results"}
      </p>
    ) : null;
  }
  const pages: (number | "…")[] = [];
  const push = (n: number | "…") => pages.push(n);
  push(1);
  if (page > 3) push("…");
  for (let i = Math.max(2, page - 1); i <= Math.min(pageCount - 1, page + 1); i++) push(i);
  if (page < pageCount - 2) push("…");
  if (pageCount > 1) push(pageCount);

  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3", className)}>
      {total !== undefined ? (
        <p className="text-xs text-slate-500">
          Page {page} of {pageCount} · {total} {total === 1 ? "result" : "results"}
        </p>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-1">
        <button
          onClick={() => onChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="btn btn-ghost btn-sm btn-icon disabled:opacity-30"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pages.map((p, i) =>
          p === "…" ? (
            <span key={`gap-${i}`} className="px-1.5 text-xs text-slate-500">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onChange(p)}
              className={cn(
                "h-8 min-w-8 rounded-lg px-2 text-xs font-semibold transition",
                p === page ? "bg-gradient-to-br from-violet-500 to-indigo-500 text-white shadow-lg shadow-violet-500/25" : "text-slate-400 hover:bg-white/[0.06] hover:text-white",
              )}
            >
              {p}
            </button>
          ),
        )}
        <button
          onClick={() => onChange(Math.min(pageCount, page + 1))}
          disabled={page >= pageCount}
          className="btn btn-ghost btn-sm btn-icon disabled:opacity-30"
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      <div className="relative mb-4">
        <div className="absolute inset-0 rounded-2xl bg-violet-500/25 blur-xl" />
        <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-violet-300">
          <Icon className="h-6 w-6" />
        </div>
      </div>
      <h3 className="font-display text-base font-semibold text-white">{title}</h3>
      {description ? <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-400">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-2.5 p-4">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
          {Array.from({ length: cols }).map((_, c) => (
            <div key={c} className="skeleton h-9 w-full" style={{ animationDelay: `${(r + c) * 60}ms` }} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  className,
  align = "left",
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: string;
  className?: string;
  align?: "left" | "center";
}) {
  return (
    <div className={cn(align === "center" && "mx-auto text-center", "max-w-2xl", className)}>
      {eyebrow ? (
        <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-200/90">
          <span className="h-1 w-1 rounded-full bg-violet-300" />
          {eyebrow}
        </span>
      ) : null}
      <h2 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl md:text-[2.6rem] md:leading-[1.12]">{title}</h2>
      {description ? <p className="mt-4 text-[15px] leading-relaxed text-slate-400 sm:text-base">{description}</p> : null}
    </div>
  );
}

export function Avatar({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  const sizes = { sm: "h-8 w-8 text-[11px]", md: "h-10 w-10 text-xs", lg: "h-12 w-12 text-sm" };
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-white/15 bg-gradient-to-br from-violet-500/40 via-indigo-500/30 to-cyan-400/30 font-semibold text-white",
        sizes[size],
        className,
      )}
    >
      {initials || "?"}
    </span>
  );
}

export function ProgressBar({ value, className, barClassName }: { value: number; className?: string; barClassName?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]", className)}>
      <div
        className={cn("h-full rounded-full bg-gradient-to-r from-violet-400 via-indigo-400 to-cyan-300 transition-[width] duration-700 ease-out", barClassName)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
