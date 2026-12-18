"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Clock, FileText, Filter, Lock, Search, Star, Timer, Trophy, X } from "lucide-react";
import { EmptyState } from "@/components/ui/misc";
import { getTheme } from "@/lib/constants";
import { cn, formatDateTime, formatRating } from "@/lib/utils";

export type HistoryItem = {
  formId: string;
  title: string;
  description: string | null;
  theme: string;
  anonymous: boolean;
  estimatedMinutes: number;
  questionCount: number;
  submittedAt: string | null;
  avgRating: number | null;
  answeredCount: number;
};

type SortKey = "recent" | "rating" | "title";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "recent", label: "Most recent" },
  { key: "rating", label: "Highest rated" },
  { key: "title", label: "Title A-Z" },
];

export function HistoryClient({ items }: { items: HistoryItem[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [onlyRated, setOnlyRated] = useState(false);

  const avg = useMemo(() => {
    const vals = items.map((i) => i.avgRating).filter((v): v is number => v !== null);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  }, [items]);

  const highest = useMemo(() => {
    const vals = items.map((i) => i.avgRating).filter((v): v is number => v !== null);
    return vals.length ? Math.max(...vals) : null;
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter(
      (i) =>
        (!q || i.title.toLowerCase().includes(q) || (i.description ?? "").toLowerCase().includes(q)) &&
        (!onlyRated || (i.avgRating !== null && i.avgRating >= 4)),
    );
    return list.slice().sort((a, b) => {
      if (sort === "rating") return (b.avgRating ?? -1) - (a.avgRating ?? -1);
      if (sort === "title") return a.title.localeCompare(b.title);
      return new Date(b.submittedAt ?? 0).getTime() - new Date(a.submittedAt ?? 0).getTime();
    });
  }, [items, query, sort, onlyRated]);

  const summary = [
    { label: "Completed forms", value: String(items.length), icon: CheckCircle2, tone: "border-emerald-400/20 bg-emerald-500/10 text-emerald-300" },
    { label: "Average rating given", value: avg !== null ? `${avg.toFixed(2)} / 5` : "-", icon: Star, tone: "border-amber-400/20 bg-amber-500/10 text-amber-300" },
    { label: "Highest rating given", value: highest !== null ? `${highest.toFixed(1)} / 5` : "-", icon: Trophy, tone: "border-violet-400/20 bg-violet-500/10 text-violet-300" },
  ];

  return (
    <div>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {summary.map((s) => (
          <div key={s.label} className="glass flex items-center gap-3.5 rounded-2xl p-4">
            <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl border", s.tone)}>
              <s.icon className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-xl font-bold leading-none tracking-tight text-white tabular">{s.value}</p>
              <p className="mt-1.5 truncate text-[12px] text-slate-400">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="glass mb-5 flex flex-col gap-3 rounded-2xl p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.07] bg-white/[0.025] p-1">
          {SORTS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSort(s.key)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                sort === s.key ? "bg-gradient-to-r from-violet-500 to-indigo-500 text-white shadow-lg shadow-violet-500/25" : "text-slate-400 hover:text-white",
              )}
            >
              {s.label}
            </button>
          ))}
          <span className="mx-1 hidden h-4 w-px bg-white/10 sm:block" />
          <button
            onClick={() => setOnlyRated((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
              onlyRated ? "bg-amber-500/20 text-amber-200" : "text-slate-400 hover:text-white",
            )}
          >
            <Filter className="h-3.5 w-3.5" /> Positive only (4+)
          </button>
        </div>
        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your submissions..." className="input-base !py-2 pl-9 text-[13px]" aria-label="Search submissions" />
          {query ? (
            <button onClick={() => setQuery("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white" aria-label="Clear search">
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="glass rounded-3xl">
          <EmptyState
            icon={Trophy}
            title="No completed feedback yet"
            description="Once you submit a feedback form, it will be archived here so you always have a record of what you shared."
            action={
              <Link href="/student" className="btn btn-primary">
                Go to pending feedback <ArrowRight className="h-4 w-4" />
              </Link>
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass rounded-3xl">
          <EmptyState
            icon={Search}
            title="No submissions match your filters"
            description="Try a different search term, or switch off the positive-only filter."
            action={
              <button
                onClick={() => {
                  setQuery("");
                  setOnlyRated(false);
                }}
                className="btn btn-ghost"
              >
                Clear filters
              </button>
            }
          />
        </div>
      ) : (
        <motion.div layout className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {filtered.map((item, i) => {
              const theme = getTheme(item.theme);
              const rated = item.avgRating !== null;
              return (
                <motion.article
                  key={item.formId}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.3, delay: Math.min(i * 0.03, 0.24), ease: [0.22, 1, 0.36, 1] }}
                  className="glass gradient-ring group relative flex flex-col overflow-hidden rounded-3xl transition-transform duration-300 hover:-translate-y-0.5"
                >
                  <div className="h-1.5 w-full shrink-0" style={{ background: theme.gradient }} />
                  <div className="flex flex-1 flex-col p-5">
                    <div className="mb-3.5 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                        <CheckCircle2 className="h-3 w-3" /> Completed
                      </span>
                      {item.anonymous ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                          <Lock className="h-3 w-3" /> Anonymous
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-start gap-3.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white shadow-lg" style={{ background: theme.gradient, boxShadow: `0 12px 28px -12px ${theme.glow}` }}>
                        <FileText className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display text-[15.5px] font-semibold leading-snug tracking-tight text-white">{item.title}</h3>
                        <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-slate-400">{item.description || "Feedback form submitted."}</p>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5">
                        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          <Star className="h-3 w-3 text-amber-300" /> Your avg rating
                        </p>
                        <p className="mt-1 font-display text-lg font-bold leading-none text-white tabular">
                          {rated ? formatRating(item.avgRating, 2) : "-"}
                          {rated ? <span className="ml-1 text-[11px] font-medium text-slate-500">/ 5</span> : null}
                        </p>
                      </div>
                      <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5">
                        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          <CheckCircle2 className="h-3 w-3 text-emerald-300" /> Answered
                        </p>
                        <p className="mt-1 font-display text-lg font-bold leading-none text-white tabular">
                          {item.answeredCount}
                          <span className="ml-1 text-[11px] font-medium text-slate-500">questions</span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/[0.06] pt-3.5 text-[11.5px] text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" /> {formatDateTime(item.submittedAt)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Timer className="h-3.5 w-3.5" /> ~{item.estimatedMinutes} min
                      </span>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
