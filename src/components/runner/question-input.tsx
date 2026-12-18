"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronDown, Star, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { getTheme, ratingMax } from "@/lib/constants";
import type { RunnerQuestion } from "@/lib/answers";
import type { AnswerValue } from "@/lib/logic";

const EMPTY: AnswerValue = { textValue: null, numberValue: null, optionId: null, optionIds: [] };

function withValue(patch: Partial<AnswerValue>): AnswerValue {
  return { ...EMPTY, ...patch };
}

export function QuestionInput({
  question,
  value,
  onChange,
  theme: themeKey,
  error,
  disabled = false,
}: {
  question: RunnerQuestion;
  value: AnswerValue | undefined;
  onChange: (next: AnswerValue) => void;
  theme?: string | null;
  error?: string | null;
  disabled?: boolean;
}) {
  const theme = getTheme(themeKey);
  const reduce = useReducedMotion();
  const [hover, setHover] = useState(0);
  const errId = error ? `qerr-${question.id}` : undefined;

  const activeStyle = {
    borderColor: `${theme.accent}aa`,
    background: `linear-gradient(135deg, ${theme.from}38, ${theme.to}1c)`,
    boxShadow: `0 14px 40px -16px ${theme.glow}`,
  } as const;

  const idleCard =
    "border-white/[0.09] bg-white/[0.03] text-slate-200 hover:border-white/25 hover:bg-white/[0.065] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25";

  /* ---------------------------- Single choice ---------------------------- */
  if (question.type === "SINGLE_CHOICE") {
    return (
      <div role="radiogroup" aria-label={question.title} aria-describedby={errId} className="grid gap-2.5 sm:grid-cols-2">
        {question.options.map((o, i) => {
          const active = value?.optionId === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(withValue({ optionId: o.id }))}
              className={cn(
                "group flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-left text-[15px] font-medium transition-all duration-200 active:scale-[0.99] disabled:opacity-60",
                active ? "text-white" : idleCard,
              )}
              style={active ? activeStyle : undefined}
            >
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border text-[11px] font-bold transition-colors"
                style={
                  active
                    ? { background: theme.accent, borderColor: theme.accent, color: "#0a0c1c" }
                    : { borderColor: "rgba(255,255,255,0.14)", color: "#94a3b8" }
                }
              >
                {active ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : String.fromCharCode(65 + i)}
              </span>
              <span className="flex-1 leading-snug">{o.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  /* ------------------------------- Dropdown ------------------------------- */
  if (question.type === "DROPDOWN") {
    return (
      <div className="relative">
        <select
          aria-label={question.title}
          aria-describedby={errId}
          disabled={disabled}
          value={value?.optionId ?? ""}
          onChange={(e) => onChange(withValue({ optionId: e.target.value || null }))}
          className="input-base cursor-pointer appearance-none !py-4 !pl-4 !pr-12 text-[15px]"
          style={value?.optionId ? { borderColor: `${theme.accent}99` } : undefined}
        >
          <option value="">Select an option…</option>
          {question.options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      </div>
    );
  }

  /* --------------------------- Multi choice cards ------------------------- */
  if (question.type === "MULTIPLE_CHOICE") {
    const selected = value?.optionIds ?? [];
    const toggle = (id: string) =>
      onChange(withValue({ optionIds: selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id] }));
    return (
      <div role="group" aria-label={question.title} aria-describedby={errId} className="grid gap-2.5 sm:grid-cols-2">
        {question.options.map((o, i) => {
          const active = selected.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              role="checkbox"
              aria-checked={active}
              disabled={disabled}
              onClick={() => toggle(o.id)}
              className={cn(
                "group flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-left text-[15px] font-medium transition-all duration-200 active:scale-[0.99] disabled:opacity-60",
                active ? "text-white" : idleCard,
              )}
              style={active ? activeStyle : undefined}
            >
              <span
                className="grid h-6 w-6 shrink-0 place-items-center rounded-md border text-[10px] font-bold transition-colors"
                style={
                  active
                    ? { background: theme.accent, borderColor: theme.accent, color: "#0a0c1c" }
                    : { borderColor: "rgba(255,255,255,0.16)", color: "transparent" }
                }
              >
                {active ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : String.fromCharCode(65 + i)}
              </span>
              <span className="flex-1 leading-snug">{o.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  /* ---------------------------- Multi select tags -------------------------- */
  if (question.type === "MULTIPLE_SELECT") {
    const selected = value?.optionIds ?? [];
    const toggle = (id: string) =>
      onChange(withValue({ optionIds: selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id] }));
    return (
      <div role="group" aria-label={question.title} aria-describedby={errId} className="flex flex-wrap gap-2.5">
        {question.options.map((o) => {
          const active = selected.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              role="checkbox"
              aria-checked={active}
              disabled={disabled}
              onClick={() => toggle(o.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium transition-all duration-200 active:scale-95 disabled:opacity-60",
                active ? "text-white" : idleCard,
              )}
              style={active ? activeStyle : undefined}
            >
              <span
                className="grid h-4 w-4 place-items-center rounded-full border transition-colors"
                style={active ? { background: theme.accent, borderColor: theme.accent, color: "#0a0c1c" } : { borderColor: "rgba(255,255,255,0.22)" }}
              >
                {active ? <Check className="h-2.5 w-2.5" strokeWidth={4} /> : null}
              </span>
              {o.label}
            </button>
          );
        })}
      </div>
    );
  }

  /* -------------------------------- Yes / No ------------------------------- */
  if (question.type === "YES_NO") {
    const current = value?.textValue;
    const options = [
      { key: "YES", label: "Yes", icon: Check, tone: "#34d399" },
      { key: "NO", label: "No", icon: X, tone: "#fb7185" },
    ] as const;
    return (
      <div role="radiogroup" aria-label={question.title} aria-describedby={errId} className="grid max-w-md grid-cols-2 gap-3">
        {options.map((o) => {
          const active = current === o.key;
          return (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(withValue({ textValue: o.key }))}
              className={cn(
                "flex flex-col items-center gap-2 rounded-2xl border px-5 py-6 text-base font-semibold transition-all duration-200 active:scale-[0.97] disabled:opacity-60",
                active ? "text-white" : idleCard,
              )}
              style={
                active
                  ? {
                      borderColor: `${o.tone}aa`,
                      background: `linear-gradient(150deg, ${o.tone}33, ${o.tone}0d)`,
                      boxShadow: `0 16px 44px -18px ${o.tone}`,
                    }
                  : undefined
              }
            >
              <span
                className="grid h-11 w-11 place-items-center rounded-2xl border transition-colors"
                style={
                  active
                    ? { background: o.tone, borderColor: o.tone, color: "#07101d" }
                    : { borderColor: "rgba(255,255,255,0.12)", color: "#94a3b8" }
                }
              >
                <o.icon className="h-5 w-5" strokeWidth={2.6} />
              </span>
              {o.label}
            </button>
          );
        })}
      </div>
    );
  }

  /* ------------------------------ Star rating ------------------------------ */
  if (question.type === "STAR_RATING") {
    const max = Math.min(10, Math.max(2, ratingMax(question.type, question) || 5));
    const current = typeof value?.numberValue === "number" ? value.numberValue : 0;
    const shown = hover || current;
    return (
      <div aria-describedby={errId}>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label={question.title}>
          {Array.from({ length: max }, (_, i) => i + 1).map((n) => {
            const on = n <= shown;
            return (
              <motion.button
                key={n}
                type="button"
                role="radio"
                aria-checked={current === n}
                aria-label={`${n} star${n === 1 ? "" : "s"}`}
                disabled={disabled}
                whileTap={reduce ? undefined : { scale: 0.86 }}
                whileHover={reduce ? undefined : { scale: 1.14, rotate: -4 }}
                onClick={() => onChange(withValue({ numberValue: n }))}
                onMouseEnter={() => setHover(n)}
                onFocus={() => setHover(n)}
                onBlur={() => setHover(0)}
                className="rounded-xl p-0.5 transition-transform disabled:opacity-60"
              >
                <Star
                  className={cn(
                    "h-10 w-10 transition-all duration-150 sm:h-12 sm:w-12",
                    on ? "fill-amber-300 text-amber-300 drop-shadow-[0_0_14px_rgba(252,211,77,0.55)]" : "fill-white/[0.035] text-slate-600",
                  )}
                />
              </motion.button>
            );
          })}
          <span className="ml-1 min-w-[64px] font-display text-sm font-semibold text-slate-300 sm:ml-2">
            {shown ? `${shown} / ${max}` : `of ${max}`}
          </span>
        </div>
        {question.minLabel || question.maxLabel ? (
          <div className="mt-3 flex justify-between gap-4 text-[11px] font-medium uppercase tracking-wider text-slate-500">
            <span>{question.minLabel ?? ""}</span>
            <span>{question.maxLabel ?? ""}</span>
          </div>
        ) : null}
      </div>
    );
  }

  /* ----------------------------- Numeric rating ---------------------------- */
  if (question.type === "NUMERIC_RATING") {
    const max = Math.min(10, Math.max(2, question.scaleMax ?? 10));
    const current = value?.numberValue ?? null;
    return (
      <div aria-describedby={errId}>
        <div role="radiogroup" aria-label={question.title} className="grid grid-cols-5 gap-2 sm:grid-cols-10 sm:gap-2.5">
          {Array.from({ length: max }, (_, i) => i + 1).map((n) => {
            const active = current === n;
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={disabled}
                onClick={() => onChange(withValue({ numberValue: n }))}
                className={cn(
                  "grid aspect-square place-items-center rounded-xl border text-sm font-bold transition-all duration-150 active:scale-95 disabled:opacity-60 sm:rounded-2xl sm:text-base",
                  active ? "border-transparent text-[#0a0c1c]" : "border-white/10 bg-white/[0.035] text-slate-300 hover:border-white/25 hover:bg-white/[0.07] hover:text-white",
                )}
                style={active ? { background: `linear-gradient(135deg, ${theme.from}, ${theme.accent})`, boxShadow: `0 12px 30px -10px ${theme.glow}` } : undefined}
              >
                {n}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex justify-between gap-4 text-[11px] font-medium uppercase tracking-wider text-slate-500">
          <span>{question.minLabel ?? "Low"}</span>
          <span>{question.maxLabel ?? "High"}</span>
        </div>
      </div>
    );
  }

  /* ------------------------------ Linear scale ----------------------------- */
  if (question.type === "LINEAR_SCALE") {
    const min = question.scaleMin ?? 1;
    const max = question.scaleMax ?? 5;
    const current = typeof value?.numberValue === "number" ? value.numberValue : null;
    const sliderValue = current ?? Math.round((min + max) / 2);
    const steps = Array.from({ length: max - min + 1 }, (_, i) => min + i);
    return (
      <div aria-describedby={errId} className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Your selection</p>
            <div className="mt-1 flex items-baseline gap-2">
              <AnimatePresence mode="popLayout">
                <motion.span
                  key={current ?? "none"}
                  initial={reduce ? false : { opacity: 0, y: 10, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduce ? undefined : { opacity: 0, y: -10, scale: 0.9 }}
                  transition={{ type: "spring", stiffness: 380, damping: 26 }}
                  className="font-display text-4xl font-bold leading-none"
                  style={{ color: current !== null ? theme.accent : "#64748b" }}
                >
                  {current ?? "—"}
                </motion.span>
              </AnimatePresence>
              <span className="text-sm font-medium text-slate-500">/ {max}</span>
            </div>
          </div>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] text-slate-400">
            {min} – {max} scale
          </span>
        </div>

        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={sliderValue}
          disabled={disabled}
          aria-label={question.title}
          onChange={(e) => onChange(withValue({ numberValue: Number(e.target.value) }))}
          className="w-full cursor-pointer"
          style={{ accentColor: theme.accent }}
        />
        <div className="mt-3 grid gap-2 text-[11px] font-medium text-slate-500" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
          {steps.map((n) => (
            <button
              key={n}
              type="button"
              disabled={disabled}
              onClick={() => onChange(withValue({ numberValue: n }))}
              className={cn(
                "mx-auto grid h-7 w-7 place-items-center rounded-lg text-[11px] font-bold transition",
                current === n ? "text-[#0a0c1c]" : "text-slate-400 hover:bg-white/[0.07] hover:text-white",
              )}
              style={current === n ? { background: theme.accent } : undefined}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="mt-3 flex justify-between gap-4 border-t border-white/[0.06] pt-3 text-[11.5px] font-medium leading-snug text-slate-400">
          <span className="max-w-[45%]">{question.minLabel ?? "Not at all"}</span>
          <span className="max-w-[45%] text-right">{question.maxLabel ?? "Absolutely"}</span>
        </div>
      </div>
    );
  }

  /* ---------------------------------- NPS ---------------------------------- */
  if (question.type === "NPS") {
    const current = value?.numberValue ?? null;
    return (
      <div aria-describedby={errId}>
        <div role="radiogroup" aria-label={question.title} className="grid grid-cols-11 gap-1 sm:gap-1.5">
          {Array.from({ length: 11 }, (_, n) => {
            const active = current === n;
            const tone = n <= 6 ? "#fb7185" : n <= 8 ? "#fbbf24" : "#34d399";
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={`${n} out of 10`}
                disabled={disabled}
                onClick={() => onChange(withValue({ numberValue: n }))}
                className={cn(
                  "grid h-10 place-items-center rounded-lg border text-xs font-bold transition-all duration-150 active:scale-90 disabled:opacity-60 sm:h-11 sm:rounded-xl sm:text-sm",
                  active ? "border-transparent text-[#08101c]" : "border-white/10 bg-white/[0.035] text-slate-300 hover:border-white/25 hover:bg-white/[0.08] hover:text-white",
                )}
                style={
                  active
                    ? { background: `linear-gradient(135deg, ${tone}, ${theme.accent})`, boxShadow: `0 10px 26px -10px ${theme.glow}` }
                    : undefined
                }
              >
                {n}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex justify-between gap-4 text-[11px] font-medium uppercase tracking-wider text-slate-500">
          <span>{question.minLabel ?? "Not likely"}</span>
          <span>{question.maxLabel ?? "Extremely likely"}</span>
        </div>
      </div>
    );
  }

  /* ---------------------------------- Text --------------------------------- */
  if (question.type === "TEXT") {
    return (
      <div>
        <input
          type="text"
          aria-label={question.title}
          aria-describedby={errId}
          disabled={disabled}
          value={value?.textValue ?? ""}
          maxLength={300}
          onChange={(e) => onChange(withValue({ textValue: e.target.value }))}
          placeholder="Type your answer…"
          className="input-base !py-4 text-[16px]"
          style={value?.textValue ? { borderColor: `${theme.accent}80` } : undefined}
        />
        <p className="mt-2 text-right text-[11px] tabular text-slate-600">{(value?.textValue ?? "").length} / 300</p>
      </div>
    );
  }

  if (question.type === "LONG_TEXT") {
    return (
      <div>
        <textarea
          aria-label={question.title}
          aria-describedby={errId}
          disabled={disabled}
          value={value?.textValue ?? ""}
          maxLength={5000}
          rows={6}
          onChange={(e) => onChange(withValue({ textValue: e.target.value }))}
          placeholder="Share your thoughts in detail…"
          className="input-base min-h-[160px] resize-y !py-4 text-[16px] leading-relaxed"
          style={value?.textValue ? { borderColor: `${theme.accent}80` } : undefined}
        />
        <p className="mt-2 text-right text-[11px] tabular text-slate-600">{(value?.textValue ?? "").length} / 5000</p>
      </div>
    );
  }

  return null;
}
