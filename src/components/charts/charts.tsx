"use client";

import { useId } from "react";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_COLORS } from "@/lib/constants";

type TooltipItem = { name?: string; value?: number | string | null; color?: string; dataKey?: string; payload?: Record<string, unknown> };

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: TooltipItem[]; label?: string | number }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="min-w-[140px] rounded-xl border border-white/10 bg-[#0b1022]/95 px-3 py-2.5 text-xs shadow-2xl shadow-black/50 backdrop-blur-xl">
      {label !== undefined ? <p className="mb-1.5 font-semibold text-slate-200">{label}</p> : null}
      <div className="space-y-1">
        {payload.map((p, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-400">
              <span className="h-2 w-2 rounded-full" style={{ background: p.color || CHART_COLORS[i % CHART_COLORS.length] }} />
              {p.name ?? p.dataKey}
            </span>
            <span className="tabular font-semibold text-white">{p.value === null || p.value === undefined ? "—" : typeof p.value === "number" ? Math.round(p.value * 100) / 100 : p.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const axisTick = { fontSize: 11, fill: "#8b97b5" };

/* ---------------------------------- Trend --------------------------------- */

export function TrendChart({
  data,
  height = 280,
}: {
  data: { label: string; submissions: number; avgRating: number | null }[];
  height?: number;
}) {
  const id = useId().replace(/:/g, "");
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id={`trend-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.55} />
              <stop offset="60%" stopColor="#6366f1" stopOpacity={0.16} />
              <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 6" stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} minTickGap={26} interval="preserveStartEnd" />
          <YAxis yAxisId="left" allowDecimals={false} tickLine={false} axisLine={false} tick={axisTick} width={36} />
          <YAxis yAxisId="right" orientation="right" domain={[0, 5]} tickLine={false} axisLine={false} tick={axisTick} width={26} />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: "rgba(255,255,255,0.12)", strokeDasharray: "4 4" }} />
          <Area
            yAxisId="left"
            type="monotone"
            dataKey="submissions"
            name="Submissions"
            stroke="#a78bfa"
            strokeWidth={2.5}
            fill={`url(#trend-${id})`}
            dot={false}
            activeDot={{ r: 4, fill: "#c4b5fd", stroke: "#0b1022", strokeWidth: 2 }}
            animationDuration={1100}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="avgRating"
            name="Avg rating (/5)"
            stroke="#22d3ee"
            strokeWidth={2}
            strokeDasharray="4 4"
            dot={false}
            connectNulls
            animationDuration={1300}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------- Distribution ------------------------------ */

const DIST_COLORS = ["#fb7185", "#fb923c", "#fbbf24", "#60a5fa", "#a78bfa"];

export function DistributionChart({
  data,
  height = 230,
}: {
  data: { rating: number; label: string; count: number }[];
  height?: number;
}) {
  const id = useId().replace(/:/g, "");
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 6, left: -20, bottom: 0 }} barCategoryGap="28%">
          <defs>
            {DIST_COLORS.map((c, i) => (
              <linearGradient key={i} id={`dist-${id}-${i}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={c} stopOpacity={0.95} />
                <stop offset="100%" stopColor={c} stopOpacity={0.35} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid strokeDasharray="3 6" stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="rating" tickLine={false} axisLine={false} tick={axisTick} tickFormatter={(v) => `${v}★`} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={axisTick} width={40} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
          <Bar dataKey="count" name="Responses" radius={[7, 7, 2, 2]} animationDuration={900}>
            {data.map((d, i) => (
              <Cell key={d.rating} fill={`url(#dist-${id}-${i})`} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------------------------------- Donut --------------------------------- */

export function DonutChart({
  data,
  height = 220,
  centerValue,
  centerLabel,
}: {
  data: { name: string; value: number; color: string }[];
  height?: number;
  centerValue?: string;
  centerLabel?: string;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="relative w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data.length && total > 0 ? data : [{ name: "No data", value: 1, color: "rgba(255,255,255,0.08)" }]}
            dataKey="value"
            nameKey="name"
            innerRadius="66%"
            outerRadius="90%"
            paddingAngle={total > 0 ? 4 : 0}
            cornerRadius={7}
            stroke="none"
            animationDuration={900}
          >
            {(data.length && total > 0 ? data : [{ name: "No data", value: 1, color: "rgba(255,255,255,0.08)" }]).map((d, i) => (
              <Cell key={i} fill={d.color} />
            ))}
          </Pie>
          {total > 0 ? <Tooltip content={<ChartTooltip />} /> : null}
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-2xl font-bold text-white">{centerValue}</span>
        <span className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-slate-500">{centerLabel}</span>
      </div>
    </div>
  );
}

export function LegendList({ items }: { items: { name: string; value?: string | number; color: string }[] }) {
  return (
    <ul className="space-y-2">
      {items.map((it) => (
        <li key={it.name} className="flex items-center justify-between gap-3 text-xs">
          <span className="flex items-center gap-2 text-slate-400">
            <span className="h-2 w-2 rounded-full" style={{ background: it.color }} />
            {it.name}
          </span>
          {it.value !== undefined ? <span className="tabular font-semibold text-slate-200">{it.value}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------ Horizontal bars ---------------------------- */

export function HBarChart({
  data,
  height = 260,
  color = "#a78bfa",
  unit = "",
  maxValue,
}: {
  data: { name: string; value: number; sub?: string }[];
  height?: number;
  color?: string;
  unit?: string;
  maxValue?: number;
}) {
  const id = useId().replace(/:/g, "");
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 18, left: 4, bottom: 0 }} barCategoryGap="26%">
          <defs>
            <linearGradient id={`hbar-${id}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={color} stopOpacity={0.45} />
              <stop offset="100%" stopColor={color} stopOpacity={1} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 6" stroke="rgba(255,255,255,0.05)" horizontal={false} />
          <XAxis type="number" domain={[0, maxValue ?? "auto"]} tickLine={false} axisLine={false} tick={axisTick} tickFormatter={(v) => `${v}${unit}`} />
          <YAxis type="category" dataKey="name" width={112} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#b6c0d9" }} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
          <Bar dataKey="value" name={unit === "%" ? "Participation %" : "Value"} fill={`url(#hbar-${id})`} radius={[0, 6, 6, 0]} animationDuration={900} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* --------------------------------- Sparkline ------------------------------- */

export function Sparkline({ data, color = "#a78bfa", height = 42 }: { data: number[]; color?: string; height?: number }) {
  const id = useId().replace(/:/g, "");
  const points = data.length ? data : [0, 0];
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points.map((v, i) => ({ i, v }))} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.45} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.8} fill={`url(#spark-${id})`} dot={false} isAnimationActive animationDuration={900} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------------------------------- NPS ----------------------------------- */

export function NpsGauge({ score }: { score: number | null }) {
  const value = score ?? 0;
  const frac = Math.max(0, Math.min(1, (value + 100) / 200));
  const color = value >= 50 ? "#34d399" : value >= 0 ? "#22d3ee" : value >= -50 ? "#fbbf24" : "#fb7185";
  return (
    <div className="relative mx-auto w-full max-w-[220px]">
      <svg viewBox="0 0 180 108" className="w-full overflow-visible">
        <defs>
          <linearGradient id="npsGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#fb7185" />
            <stop offset="50%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#34d399" />
          </linearGradient>
        </defs>
        <path d="M 20 92 A 70 70 0 0 1 160 92" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="13" strokeLinecap="round" />
        <motion.path
          d="M 20 92 A 70 70 0 0 1 160 92"
          fill="none"
          stroke="url(#npsGrad)"
          strokeWidth="13"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: frac }}
          viewport={{ once: true }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
        />
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
        <span className="font-display text-4xl font-bold tabular" style={{ color }}>
          {score === null ? "—" : score > 0 ? `+${score}` : score}
        </span>
        <span className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-slate-500">Net Promoter Score</span>
      </div>
    </div>
  );
}

/* --------------------------- Participation bars ---------------------------- */

export function ParticipationChart({
  data,
  height = 260,
}: {
  data: { name: string; participation: number; avgRating: number | null }[];
  height?: number;
}) {
  const id = useId().replace(/:/g, "");
  const rows = data.map((d) => ({ ...d, pct: Math.round(d.participation * 100) }));
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 10, right: 6, left: -22, bottom: 0 }} barCategoryGap="30%">
          <defs>
            <linearGradient id={`part-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.95} />
              <stop offset="100%" stopColor="#6366f1" stopOpacity={0.35} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 6" stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} tick={axisTick} interval={0} tickFormatter={(v: string) => (v.length > 14 ? v.slice(0, 13) + "…" : v)} />
          <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={axisTick} width={40} tickFormatter={(v) => `${v}%`} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
          <Bar dataKey="pct" name="Participation %" fill={`url(#part-${id})`} radius={[7, 7, 2, 2]} animationDuration={950} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
