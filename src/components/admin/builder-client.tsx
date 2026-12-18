"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, Reorder, motion, useDragControls, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GitBranch,
  GripVertical,
  Layers,
  ListTree,
  Lock,
  Plus,
  Rocket,
  Save,
  Send,
  Sparkles,
  Star,
  Trash2,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/overlays";
import { Pill, StatusBadge } from "@/components/ui/misc";
import { useToast } from "@/components/providers/toast-provider";
import { QuestionInput } from "@/components/runner/question-input";
import { api } from "@/lib/client";
import { cn, toDateInput } from "@/lib/utils";
import {
  LOGIC_OPERATORS,
  OPTION_TYPES,
  QUESTION_TYPES,
  QUESTION_TYPE_MAP,
  RATING_TYPES,
  THEMES,
  THEME_KEYS,
  getTheme,
  type QuestionTypeKey,
  type ThemeKey,
} from "@/lib/constants";
import type { AnswerValue, LogicOperator } from "@/lib/logic";
import type { FormDTO, FormListItem, QuestionDTO } from "@/lib/types";
import type { RunnerQuestion } from "@/lib/answers";

type CourseOpt = { id: string; name: string; code: string };
type BatchOpt = { id: string; name: string; code: string | null; courseId: string; courseCode: string };
type TargetType = "ALL" | "BATCH" | "COURSE";

/* ================================ Draft model ============================== */

type DraftOption = { key: string; id?: string; label: string };

type Draft = {
  id: string;
  type: QuestionTypeKey;
  title: string;
  description: string;
  required: boolean;
  maxRating: number;
  scaleMin: number;
  scaleMax: number;
  minLabel: string;
  maxLabel: string;
  options: DraftOption[];
  logicEnabled: boolean;
  logicQuestionId: string;
  logicOperator: LogicOperator;
  logicValue: string;
};

let keySeed = 0;
const nextKey = () => `opt-${Date.now().toString(36)}-${(keySeed++).toString(36)}`;

function toDraft(q: QuestionDTO): Draft {
  const logic = q.logic;
  return {
    id: q.id,
    type: q.type,
    title: q.title,
    description: q.description ?? "",
    required: q.required,
    maxRating: q.maxRating ?? 5,
    scaleMin: q.scaleMin ?? (q.type === "NPS" ? 0 : 1),
    scaleMax: q.scaleMax ?? (q.type === "STAR_RATING" || q.type === "LINEAR_SCALE" ? 5 : 10),
    minLabel: q.minLabel ?? "",
    maxLabel: q.maxLabel ?? "",
    options: q.options.map((o) => ({ key: o.id, id: o.id, label: o.label })),
    logicEnabled: !!logic,
    logicQuestionId: logic?.questionId ?? "",
    logicOperator: (logic?.operator as LogicOperator) ?? "equals",
    logicValue: logic?.value === undefined || logic?.value === null ? "" : String(logic.value),
  };
}

const RATING_SET = new Set<string>(RATING_TYPES);
const needsLogicValue = (op: string) => op !== "answered" && op !== "not_answered";

function allowedOperators(target: QuestionDTO | undefined): LogicOperator[] {
  if (!target) return LOGIC_OPERATORS.map((o) => o.value as LogicOperator);
  if (RATING_SET.has(target.type)) return ["equals", "not_equals", "gt", "lt", "answered", "not_answered"];
  const base: LogicOperator[] = ["equals", "not_equals", "answered", "not_answered"];
  if (target.type === "MULTIPLE_CHOICE" || target.type === "MULTIPLE_SELECT") base.splice(2, 0, "includes");
  return base;
}

function draftError(d: Draft, questions: QuestionDTO[]): string | null {
  if (!d.title.trim()) return "Question title is required";
  if (OPTION_TYPES.includes(d.type)) {
    if (d.options.length < 1) return "Add at least one answer option";
    if (d.options.some((o) => !o.label.trim())) return "Every option needs a label";
    if (d.options.length > 60) return "A question can have at most 60 options";
  }
  if (d.type === "LINEAR_SCALE") {
    if (d.scaleMax <= d.scaleMin) return "Scale maximum must be greater than minimum";
    if (d.scaleMax - d.scaleMin > 10) return "Scale range is too large (max 10 steps)";
  }
  if (d.logicEnabled) {
    if (!d.logicQuestionId) return "Choose the question this condition depends on";
    const target = questions.find((q) => q.id === d.logicQuestionId);
    if (!target) return "The question selected in the condition no longer exists";
    if (!allowedOperators(target).includes(d.logicOperator)) return "Choose a valid operator for the selected question";
    if (needsLogicValue(d.logicOperator)) {
      if (d.logicValue.trim() === "") return "Set a value for the display condition";
      if (RATING_SET.has(target.type) && !Number.isFinite(Number(d.logicValue))) return "Enter a numeric value for the display condition";
    }
  }
  return null;
}

function draftPayload(d: Draft, questions: QuestionDTO[]): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    type: d.type,
    title: d.title.trim(),
    description: d.description.trim() || null,
    required: d.type === "SECTION" ? false : d.required,
  };
  if (d.type === "STAR_RATING") {
    payload.maxRating = d.maxRating;
    payload.minLabel = d.minLabel.trim() || null;
    payload.maxLabel = d.maxLabel.trim() || null;
  }
  if (d.type === "NUMERIC_RATING") {
    payload.scaleMax = d.scaleMax;
    payload.minLabel = d.minLabel.trim() || null;
    payload.maxLabel = d.maxLabel.trim() || null;
  }
  if (d.type === "LINEAR_SCALE") {
    payload.scaleMin = d.scaleMin;
    payload.scaleMax = d.scaleMax;
    payload.minLabel = d.minLabel.trim() || null;
    payload.maxLabel = d.maxLabel.trim() || null;
  }
  if (d.type === "NPS") {
    payload.minLabel = d.minLabel.trim() || null;
    payload.maxLabel = d.maxLabel.trim() || null;
  }
  if (OPTION_TYPES.includes(d.type)) {
    payload.options = d.options.map((o) => ({ ...(o.id ? { id: o.id } : {}), label: o.label.trim() }));
  }
  if (d.logicEnabled && d.logicQuestionId) {
    const target = questions.find((q) => q.id === d.logicQuestionId);
    let value: string | number | undefined;
    if (needsLogicValue(d.logicOperator)) {
      value = target && RATING_SET.has(target.type) ? Number(d.logicValue) : d.logicValue.trim();
    }
    payload.logic = { questionId: d.logicQuestionId, operator: d.logicOperator, ...(value !== undefined ? { value } : {}) };
  } else {
    payload.logic = null;
  }
  return payload;
}

/* --------------------------- New question presets -------------------------- */

function newQuestionPayload(type: QuestionTypeKey): Record<string, unknown> {
  const base = { type, required: type !== "SECTION" };
  switch (type) {
    case "SINGLE_CHOICE":
      return { ...base, title: "How would you rate the overall course experience?", options: [{ label: "Excellent" }, { label: "Good" }, { label: "Average" }, { label: "Needs improvement" }] };
    case "MULTIPLE_CHOICE":
      return { ...base, title: "Which aspects of the course helped you learn the most?", options: [{ label: "Lectures" }, { label: "Lab sessions" }, { label: "Assignments" }, { label: "Projects" }] };
    case "DROPDOWN":
      return { ...base, title: "How often did you attend lab sessions?", options: [{ label: "Always" }, { label: "Often" }, { label: "Sometimes" }, { label: "Rarely" }] };
    case "MULTIPLE_SELECT":
      return { ...base, title: "Which resources did you use regularly?", options: [{ label: "Slides" }, { label: "Reference books" }, { label: "Recorded lectures" }, { label: "Practice sets" }] };
    case "STAR_RATING":
      return { ...base, title: "How would you rate the teaching quality?", maxRating: 5, minLabel: "Poor", maxLabel: "Excellent" };
    case "NUMERIC_RATING":
      return { ...base, title: "How clear were the explanations in class?", scaleMax: 10, minLabel: "Not clear", maxLabel: "Very clear" };
    case "LINEAR_SCALE":
      return { ...base, title: "How satisfied are you with the pace of the course?", scaleMin: 1, scaleMax: 5, minLabel: "Not satisfied", maxLabel: "Very satisfied" };
    case "NPS":
      return { ...base, title: "How likely are you to recommend this course to a peer?", minLabel: "Not likely", maxLabel: "Extremely likely" };
    case "YES_NO":
      return { ...base, title: "Would you recommend this course to juniors?" };
    case "TEXT":
      return { ...base, title: "What is one thing we could improve?", required: false };
    case "LONG_TEXT":
      return { ...base, title: "Share your detailed feedback on this course", required: false };
    case "SECTION":
    default:
      return { type: "SECTION", title: "New section", description: "Short introduction shown before the questions in this section.", required: false };
  }
}

/* ------------------------------- Small pieces ------------------------------ */

function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 disabled:opacity-40",
        checked ? "border-violet-300/40 bg-gradient-to-r from-violet-500 to-indigo-500" : "border-white/10 bg-white/[0.06]",
      )}
    >
      <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} className={cn("rounded-full bg-white shadow-md", checked ? "ml-[22px]" : "ml-[3px]")} style={{ height: 18, width: 18 }} />
    </button>
  );
}

function Field({ label, hint, children, htmlFor }: { label: string; hint?: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{hint}</p> : null}
    </div>
  );
}

/* ================================ Palette ================================= */

function Palette({ onAdd, adding }: { onAdd: (type: QuestionTypeKey) => void; adding: QuestionTypeKey | null }) {
  const groups: { name: string; items: typeof QUESTION_TYPES }[] = [
    { name: "Choice", items: QUESTION_TYPES.filter((q) => q.group === "Choice") },
    { name: "Rating", items: QUESTION_TYPES.filter((q) => q.group === "Rating") },
    { name: "Text", items: QUESTION_TYPES.filter((q) => q.group === "Text") },
    { name: "Layout", items: QUESTION_TYPES.filter((q) => q.group === "Layout") },
  ];
  return (
    <div className="glass gradient-ring rounded-3xl p-4">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-xl border border-violet-300/20 bg-violet-500/15 text-violet-200">
          <Plus className="h-4 w-4" />
        </span>
        <div>
          <p className="font-display text-[14px] font-semibold text-white">Add a question</p>
          <p className="text-[11px] text-slate-500">Click a type to append it</p>
        </div>
      </div>
      <div className="space-y-4">
        {groups.map((g) => (
          <div key={g.name}>
            <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-600">{g.name}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-1">
              {g.items.map((t) => {
                const Icon = t.icon;
                const busy = adding === t.type;
                return (
                  <button
                    key={t.type}
                    type="button"
                    onClick={() => onAdd(t.type)}
                    disabled={adding !== null}
                    title={t.description}
                    className="group flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.025] px-2.5 py-2 text-left transition hover:border-violet-300/35 hover:bg-violet-500/[0.09] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.04] text-slate-300 transition group-hover:border-violet-300/25 group-hover:text-violet-200">
                      {busy ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-violet-300/30 border-t-violet-300" /> : <Icon className="h-3.5 w-3.5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-medium text-slate-200 group-hover:text-white">{t.label}</span>
                      <span className="hidden truncate text-[10px] text-slate-600 xl:block">{t.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
        <GripVertical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600" />
        Drag the handle on any question card to reorder. Changes save automatically.
      </div>
    </div>
  );
}

/* ============================ Question card =============================== */

function QuestionCard({
  question,
  index,
  expanded,
  savingLabel,
  onExpand,
  onDuplicate,
  onDelete,
  busy,
  editing,
  children,
}: {
  question: QuestionDTO;
  index: number;
  expanded: boolean;
  savingLabel?: string | null;
  onExpand: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  busy: boolean;
  editing: React.ReactNode;
  children?: React.ReactNode;
}) {
  const controls = useDragControls();
  const meta = QUESTION_TYPE_MAP[question.type];
  const Icon = meta?.icon ?? FileText;
  const isSection = question.type === "SECTION";
  const optionCount = question.options.length;

  return (
    <Reorder.Item
      value={question}
      dragListener={false}
      dragControls={controls}
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      whileDrag={{ scale: 1.015, zIndex: 30, boxShadow: "0 30px 70px -20px rgba(0,0,0,0.8)" }}
      className={cn(
        "glass relative list-none overflow-hidden rounded-2xl transition-colors",
        expanded ? "border-violet-300/25" : "hover:border-white/[0.14]",
      )}
    >
      {expanded ? <span className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-violet-400 via-indigo-400 to-cyan-300" /> : null}
      <div className="flex items-start gap-2 p-3 sm:gap-3 sm:p-4">
        <button
          type="button"
          onPointerDown={(e) => controls.start(e)}
          className="mt-0.5 hidden shrink-0 cursor-grab touch-none rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-slate-500 transition hover:border-white/20 hover:text-white active:cursor-grabbing sm:block"
          aria-label={`Drag to reorder: ${question.title}`}
          title="Drag to reorder"
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <span
          className={cn(
            "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl border text-[11px] font-bold tabular",
            isSection ? "border-cyan-300/25 bg-cyan-500/10 text-cyan-200" : "border-violet-300/20 bg-violet-500/10 text-violet-200",
          )}
        >
          {isSection ? <Icon className="h-4 w-4" /> : index + 1}
        </span>

        <button type="button" onClick={onExpand} className="min-w-0 flex-1 text-left" aria-expanded={expanded}>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <Icon className="h-3 w-3" /> {meta?.label ?? question.type}
            </span>
            {question.required ? (
              <span className="inline-flex items-center rounded-full border border-amber-400/20 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-200">Required</span>
            ) : !isSection ? (
              <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] font-medium text-slate-500">Optional</span>
            ) : null}
            {question.logic ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/20 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                <GitBranch className="h-3 w-3" /> Conditional
              </span>
            ) : null}
            {OPTION_TYPES.includes(question.type) ? (
              <span className="text-[10.5px] text-slate-600">{optionCount} option{optionCount === 1 ? "" : "s"}</span>
            ) : null}
            {savingLabel ? <span className="text-[10.5px] font-medium text-violet-300/80">{savingLabel}</span> : null}
          </div>
          <p className={cn("mt-1.5 break-words text-[14px] leading-snug", isSection ? "font-display font-semibold text-cyan-50" : "font-medium text-slate-100")}>{question.title}</p>
          {question.description ? <p className="mt-1 line-clamp-2 break-words text-[12px] leading-relaxed text-slate-500">{question.description}</p> : null}
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onExpand}
            className={cn(
              "rounded-lg border p-1.5 transition",
              expanded ? "border-violet-300/30 bg-violet-500/15 text-violet-200" : "border-white/[0.07] bg-white/[0.03] text-slate-400 hover:border-white/20 hover:text-white",
            )}
            aria-label={expanded ? "Close editor" : `Edit question: ${question.title}`}
            title={expanded ? "Close editor" : "Edit"}
          >
            {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            disabled={busy}
            className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-slate-400 transition hover:border-white/20 hover:text-white disabled:opacity-40"
            aria-label={`Duplicate question: ${question.title}`}
            title="Duplicate"
          >
            {busy ? <span className="block h-3.5 w-3.5 animate-spin rounded-full border-2 border-violet-300/30 border-t-violet-300" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={busy}
            className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-slate-400 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-200 disabled:opacity-40"
            aria-label={`Delete question: ${question.title}`}
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {expanded ? (
          <motion.div
            key="editor"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-white/[0.06] bg-[#05060f]/40 p-4 sm:p-5">{editing}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </Reorder.Item>
  );
}

/* ============================ Question editor ============================= */

function QuestionEditor({
  draft,
  setDraft,
  allQuestions,
  saveState,
  error,
  onDone,
}: {
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft | null>>;
  allQuestions: QuestionDTO[];
  saveState: "idle" | "saving" | "saved" | "invalid" | "error";
  error: string | null;
  onDone: () => void;
}) {
  const patch = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d));
  const isOption = OPTION_TYPES.includes(draft.type);
  const isSection = draft.type === "SECTION";
  const sources = allQuestions.filter((q) => q.id !== draft.id && q.type !== "SECTION");
  const target = allQuestions.find((q) => q.id === draft.logicQuestionId);
  const operators = allowedOperators(target);
  const showValue = draft.logicEnabled && !!target && needsLogicValue(draft.logicOperator);
  const localErr = draftError(draft, allQuestions);

  const updateOption = (key: string, label: string) => patch({ options: draft.options.map((o) => (o.key === key ? { ...o, label } : o)) });
  const removeOption = (key: string) => patch({ options: draft.options.filter((o) => o.key !== key) });
  const addOption = () => patch({ options: [...draft.options, { key: nextKey(), label: `Option ${draft.options.length + 1}` }] });

  const chooseSource = (questionId: string) => {
    const t = allQuestions.find((q) => q.id === questionId);
    let operator: LogicOperator = "equals";
    let value = "";
    if (t) {
      const ops = allowedOperators(t);
      if (!ops.includes(operator)) operator = ops[0];
      if (RATING_SET.has(t.type)) value = "4";
      else if (t.type === "YES_NO") value = "YES";
      else if (OPTION_TYPES.includes(t.type)) value = t.options[0]?.label ?? "";
    }
    patch({ logicQuestionId: questionId, logicOperator: operator, logicValue: value });
  };

  const chooseOperator = (operator: LogicOperator) => {
    if (!needsLogicValue(operator)) return patch({ logicOperator: operator });
    let value = draft.logicValue;
    if (target) {
      if (RATING_SET.has(target.type) && !Number.isFinite(Number(value))) value = "4";
      else if (target.type === "YES_NO" && value !== "YES" && value !== "NO") value = "YES";
      else if (OPTION_TYPES.includes(target.type) && !target.options.some((o) => o.label === value)) value = target.options[0]?.label ?? "";
    }
    patch({ logicOperator: operator, logicValue: value });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={cn(isSection ? "sm:col-span-2" : "")}>
          <Field label={isSection ? "Section title" : "Question title"} htmlFor={`q-title-${draft.id}`}>
            <input
              id={`q-title-${draft.id}`}
              value={draft.title}
              onChange={(e) => patch({ title: e.target.value })}
              className="input-base"
              placeholder={isSection ? "e.g. Part 2: Lab & infrastructure" : "Type the question students will see"}
              maxLength={600}
            />
          </Field>
        </div>
        <div className={cn(isSection ? "sm:col-span-2" : "")}>
          <Field label={isSection ? "Section introduction" : "Helper description"} htmlFor={`q-desc-${draft.id}`} hint={isSection ? undefined : "Optional supporting text shown under the question."}>
            <textarea
              id={`q-desc-${draft.id}`}
              value={draft.description}
              onChange={(e) => patch({ description: e.target.value })}
              className="input-base"
              rows={isSection ? 3 : 2}
              placeholder={isSection ? "Explain what this section covers..." : "Optional context or instructions"}
              maxLength={1500}
            />
          </Field>
        </div>
      </div>

      {!isSection ? (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-2.5">
          <div>
            <p className="text-[12.5px] font-medium text-slate-200">Required question</p>
            <p className="text-[11px] text-slate-500">Students must answer before they can continue.</p>
          </div>
          <Switch checked={draft.required} onChange={(v) => patch({ required: v })} label="Required question" />
        </div>
      ) : null}

      {/* Options */}
      {isOption ? (
        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="label !mb-0">Answer options</span>
            <span className="text-[11px] text-slate-500">{draft.options.length} / 60</span>
          </div>
          <div className="space-y-2">
            <AnimatePresence initial={false}>
              {draft.options.map((o, i) => (
                <motion.div
                  key={o.key}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.16 }}
                  className="flex items-center gap-2"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-[11px] font-bold text-slate-400">{String.fromCharCode(65 + (i % 26))}</span>
                  <input
                    value={o.label}
                    onChange={(e) => updateOption(o.key, e.target.value)}
                    className="input-base !py-2 text-[13px]"
                    placeholder={`Option ${i + 1}`}
                    maxLength={200}
                    aria-label={`Option ${i + 1} label`}
                  />
                  <button
                    type="button"
                    onClick={() => removeOption(o.key)}
                    disabled={draft.options.length <= 1}
                    className="shrink-0 rounded-lg border border-white/[0.07] bg-white/[0.03] p-2 text-slate-400 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-30"
                    aria-label={`Remove option ${i + 1}`}
                    title={draft.options.length <= 1 ? "At least one option is required" : "Remove option"}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          {draft.options.length < 60 ? (
            <button type="button" onClick={addOption} className="btn btn-ghost btn-sm mt-2.5">
              <Plus className="h-3.5 w-3.5" /> Add option
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Rating config */}
      {draft.type === "STAR_RATING" ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Maximum stars" htmlFor={`q-max-${draft.id}`}>
            <select id={`q-max-${draft.id}`} value={draft.maxRating} onChange={(e) => patch({ maxRating: Number(e.target.value) })} className="input-base cursor-pointer">
              {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <option key={n} value={n}>{n} stars</option>
              ))}
            </select>
          </Field>
          <Field label="Low label" htmlFor={`q-min-${draft.id}`}>
            <input id={`q-min-${draft.id}`} value={draft.minLabel} onChange={(e) => patch({ minLabel: e.target.value })} className="input-base" placeholder="Poor" maxLength={80} />
          </Field>
          <Field label="High label" htmlFor={`q-high-${draft.id}`}>
            <input id={`q-high-${draft.id}`} value={draft.maxLabel} onChange={(e) => patch({ maxLabel: e.target.value })} className="input-base" placeholder="Excellent" maxLength={80} />
          </Field>
        </div>
      ) : null}

      {draft.type === "NUMERIC_RATING" ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Scale maximum" htmlFor={`q-max-${draft.id}`} hint="Scale runs from 1 to this number.">
            <select id={`q-max-${draft.id}`} value={draft.scaleMax} onChange={(e) => patch({ scaleMax: Number(e.target.value) })} className="input-base cursor-pointer">
              {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <option key={n} value={n}>1 to {n}</option>
              ))}
            </select>
          </Field>
          <Field label="Low label" htmlFor={`q-min-${draft.id}`}>
            <input id={`q-min-${draft.id}`} value={draft.minLabel} onChange={(e) => patch({ minLabel: e.target.value })} className="input-base" placeholder="Low" maxLength={80} />
          </Field>
          <Field label="High label" htmlFor={`q-high-${draft.id}`}>
            <input id={`q-high-${draft.id}`} value={draft.maxLabel} onChange={(e) => patch({ maxLabel: e.target.value })} className="input-base" placeholder="High" maxLength={80} />
          </Field>
        </div>
      ) : null}

      {draft.type === "LINEAR_SCALE" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Scale minimum" htmlFor={`q-smin-${draft.id}`}>
            <select id={`q-smin-${draft.id}`} value={draft.scaleMin} onChange={(e) => patch({ scaleMin: Number(e.target.value) })} className="input-base cursor-pointer">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </Field>
          <Field label="Scale maximum" htmlFor={`q-smax-${draft.id}`}>
            <select id={`q-smax-${draft.id}`} value={draft.scaleMax} onChange={(e) => patch({ scaleMax: Number(e.target.value) })} className="input-base cursor-pointer">
              {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </Field>
          <Field label="Low label" htmlFor={`q-min-${draft.id}`}>
            <input id={`q-min-${draft.id}`} value={draft.minLabel} onChange={(e) => patch({ minLabel: e.target.value })} className="input-base" placeholder="Not at all" maxLength={80} />
          </Field>
          <Field label="High label" htmlFor={`q-high-${draft.id}`}>
            <input id={`q-high-${draft.id}`} value={draft.maxLabel} onChange={(e) => patch({ maxLabel: e.target.value })} className="input-base" placeholder="Absolutely" maxLength={80} />
          </Field>
        </div>
      ) : null}

      {draft.type === "NPS" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Low label (0)" htmlFor={`q-min-${draft.id}`}>
            <input id={`q-min-${draft.id}`} value={draft.minLabel} onChange={(e) => patch({ minLabel: e.target.value })} className="input-base" placeholder="Not likely" maxLength={80} />
          </Field>
          <Field label="High label (10)" htmlFor={`q-high-${draft.id}`}>
            <input id={`q-high-${draft.id}`} value={draft.maxLabel} onChange={(e) => patch({ maxLabel: e.target.value })} className="input-base" placeholder="Extremely likely" maxLength={80} />
          </Field>
        </div>
      ) : null}

      {/* Conditional logic */}
      {!isSection ? (
        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3.5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-sky-300/20 bg-sky-500/10 text-sky-200">
                <GitBranch className="h-3.5 w-3.5" />
              </span>
              <div>
                <p className="text-[12.5px] font-medium text-slate-200">Conditional logic</p>
                <p className="text-[11px] leading-relaxed text-slate-500">Only show this question when another answer meets a condition.</p>
              </div>
            </div>
            <Switch checked={draft.logicEnabled} onChange={(v) => patch({ logicEnabled: v })} label="Enable conditional logic" />
          </div>

          <AnimatePresence initial={false}>
            {draft.logicEnabled ? (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
                <div className="mt-3.5 space-y-3 border-t border-white/[0.06] pt-3.5">
                  {sources.length === 0 ? (
                    <p className="rounded-xl border border-amber-400/20 bg-amber-500/[0.07] px-3 py-2 text-[11.5px] text-amber-200">
                      Add at least one other question first - conditions need a question to depend on.
                    </p>
                  ) : (
                    <>
                      <Field label="Show this question when" htmlFor={`q-src-${draft.id}`}>
                        <select id={`q-src-${draft.id}`} value={draft.logicQuestionId} onChange={(e) => chooseSource(e.target.value)} className="input-base cursor-pointer">
                          <option value="">Select a question...</option>
                          {sources.map((q) => (
                            <option key={q.id} value={q.id}>
                              {q.title.length > 70 ? `${q.title.slice(0, 70)}...` : q.title}
                            </option>
                          ))}
                        </select>
                      </Field>
                      {target ? (
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field label="Operator" htmlFor={`q-op-${draft.id}`}>
                            <select id={`q-op-${draft.id}`} value={draft.logicOperator} onChange={(e) => chooseOperator(e.target.value as LogicOperator)} className="input-base cursor-pointer">
                              {LOGIC_OPERATORS.filter((o) => operators.includes(o.value as LogicOperator)).map((o) => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                              ))}
                            </select>
                          </Field>
                          {showValue ? (
                            <Field label="Value" htmlFor={`q-val-${draft.id}`}>
                              {RATING_SET.has(target.type) ? (
                                <input
                                  id={`q-val-${draft.id}`}
                                  type="number"
                                  value={draft.logicValue}
                                  onChange={(e) => patch({ logicValue: e.target.value })}
                                  className="input-base"
                                  min={0}
                                  max={target.type === "NPS" ? 10 : target.maxRating ?? target.scaleMax ?? 10}
                                  step={1}
                                />
                              ) : target.type === "YES_NO" ? (
                                <select id={`q-val-${draft.id}`} value={draft.logicValue} onChange={(e) => patch({ logicValue: e.target.value })} className="input-base cursor-pointer">
                                  <option value="YES">Yes</option>
                                  <option value="NO">No</option>
                                </select>
                              ) : OPTION_TYPES.includes(target.type) ? (
                                <select id={`q-val-${draft.id}`} value={draft.logicValue} onChange={(e) => patch({ logicValue: e.target.value })} className="input-base cursor-pointer">
                                  {target.options.map((o) => (
                                    <option key={o.id} value={o.label}>{o.label}</option>
                                  ))}
                                </select>
                              ) : (
                                <input id={`q-val-${draft.id}`} value={draft.logicValue} onChange={(e) => patch({ logicValue: e.target.value })} className="input-base" placeholder="Expected answer text" maxLength={200} />
                              )}
                            </Field>
                          ) : null}
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      ) : null}

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3.5">
        <div className="flex items-center gap-2 text-[11.5px]">
          {localErr ? (
            <span className="flex items-center gap-1.5 text-amber-300">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {localErr}
            </span>
          ) : saveState === "saving" ? (
            <span className="flex items-center gap-1.5 text-violet-200">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-violet-300/30 border-t-violet-300" /> Saving changes...
            </span>
          ) : saveState === "saved" ? (
            <span className="flex items-center gap-1.5 text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> All changes saved
            </span>
          ) : saveState === "error" ? (
            <span className="flex items-center gap-1.5 text-rose-300">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {error || "Could not save. Fix the issue and try again."}
            </span>
          ) : (
            <span className="text-slate-500">Edits save automatically as you type.</span>
          )}
        </div>
        <button type="button" onClick={onDone} className="btn btn-primary btn-sm">
          <Check className="h-3.5 w-3.5" /> Done editing
        </button>
      </div>
    </div>
  );
}

/* ============================== Preview pane ============================== */

function PreviewPane({ formTitle, themeKey, questions, previewId }: { formTitle: string; themeKey: ThemeKey; questions: QuestionDTO[]; previewId: string }) {
  const theme = getTheme(themeKey);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const safeIdx = Math.min(idx, Math.max(0, questions.length - 1));
  const q = questions[safeIdx];

  useEffect(() => {
    if (idx > Math.max(0, questions.length - 1)) setIdx(Math.max(0, questions.length - 1));
  }, [idx, questions.length]);

  if (!q) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-10 text-center">
        <Sparkles className="mx-auto h-5 w-5" style={{ color: theme.accent }} />
        <p className="mt-2 text-[13px] font-medium text-slate-200">Nothing to preview yet</p>
        <p className="mt-1 text-[11.5px] text-slate-500">Add a question from the palette and it will show up here instantly.</p>
      </div>
    );
  }

  const runnerQ: RunnerQuestion = {
    id: q.id,
    type: q.type,
    title: q.title,
    description: q.description,
    required: q.required,
    order: q.order,
    maxRating: q.maxRating,
    scaleMin: q.scaleMin,
    scaleMax: q.scaleMax,
    minLabel: q.minLabel,
    maxLabel: q.maxLabel,
    logic: null,
    options: q.options.map((o) => ({ id: o.id, label: o.label, order: o.order })),
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-500/10 px-2.5 py-0.5 font-semibold text-amber-200">
          <Eye className="h-3 w-3" /> Live mini preview
        </span>
        <span className="tabular text-slate-500">
          {safeIdx + 1} / {questions.length}
        </span>
      </div>

      <div className="overflow-hidden rounded-3xl border border-white/[0.08]" style={{ background: "linear-gradient(160deg, #0a0c1e 0%, #05060f 100%)" }}>
        <div className="h-1" style={{ background: theme.gradient }} />
        <div className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em]" style={{ color: theme.accent }}>
            {q.type === "SECTION" ? "Section" : `Question ${safeIdx + 1}`}
          </p>
          <h4 className="mt-1.5 break-words font-display text-[15px] font-semibold leading-snug text-white">{q.title || "Untitled question"}</h4>
          {q.description ? <p className="mt-1 break-words text-[11.5px] leading-relaxed text-slate-400">{q.description}</p> : null}

          <div className="mt-4">
            {q.type === "SECTION" ? (
              <p className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 text-[11.5px] text-slate-500">
                Section breaks introduce a new part of the form. Students tap Continue to move to the next question.
              </p>
            ) : (
              <div className="text-[13px] [&_button]:!text-[13px] [&_input]:!text-[13px] [&_select]:!py-2.5 [&_textarea]:!text-[13px]">
                <QuestionInput question={runnerQ} value={answers[q.id]} onChange={(next) => setAnswers((a) => ({ ...a, [q.id]: next }))} theme={themeKey} />
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
            <button
              type="button"
              onClick={() => setIdx(Math.max(0, safeIdx - 1))}
              disabled={safeIdx <= 0}
              className="btn btn-ghost btn-sm disabled:opacity-30"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button
              type="button"
              onClick={() => setIdx(Math.min(questions.length - 1, safeIdx + 1))}
              disabled={safeIdx >= questions.length - 1}
              className="btn btn-primary btn-sm disabled:opacity-30"
              style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})`, boxShadow: `0 12px 26px -12px ${theme.glow}` }}
            >
              Next <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
        Previewing <span className="font-medium text-slate-300">{formTitle || "Untitled form"}</span>. Conditions and rating scales behave exactly like the real student runner.
      </p>
      <Link href={`/preview/${previewId}`} target="_blank" className="btn btn-ghost btn-sm mt-3 w-full">
        <ExternalLink className="h-3.5 w-3.5" /> Open full-screen preview
      </Link>
    </div>
  );
}

/* ================================ Main client ============================= */

type Design = {
  title: string;
  description: string;
  theme: ThemeKey;
  estimatedMinutes: number;
  isAnonymous: boolean;
  targetType: TargetType;
  batchIds: string[];
  courseIds: string[];
  startAt: string;
  deadline: string;
  welcomeTitle: string;
  welcomeMessage: string;
  thankYouTitle: string;
  thankYouMessage: string;
};

function designFromForm(f: { title: string; description: string | null; theme: string; estimatedMinutes: number; isAnonymous: boolean; targetType: string; batchIds: string[]; courseIds: string[]; startAt: string | null; deadline: string | null; welcomeTitle: string | null; welcomeMessage: string | null; thankYouTitle: string | null; thankYouMessage: string | null }): Design {
  return {
    title: f.title,
    description: f.description ?? "",
    theme: (f.theme as ThemeKey) in THEMES ? (f.theme as ThemeKey) : "violet",
    estimatedMinutes: f.estimatedMinutes,
    isAnonymous: f.isAnonymous,
    targetType: f.targetType as TargetType,
    batchIds: f.batchIds,
    courseIds: f.courseIds,
    startAt: toDateInput(f.startAt),
    deadline: toDateInput(f.deadline),
    welcomeTitle: f.welcomeTitle ?? "",
    welcomeMessage: f.welcomeMessage ?? "",
    thankYouTitle: f.thankYouTitle ?? "",
    thankYouMessage: f.thankYouMessage ?? "",
  };
}

function designError(d: Design): string | null {
  if (d.title.trim().length < 3) return "Form title must be at least 3 characters";
  if (d.description.length > 3000) return "Description is too long (max 3000 characters)";
  if (d.targetType === "BATCH" && d.batchIds.length === 0) return "Select at least one batch for this audience";
  if (d.targetType === "COURSE" && d.courseIds.length === 0) return "Select at least one course for this audience";
  if (!Number.isFinite(Number(d.estimatedMinutes)) || Number(d.estimatedMinutes) < 1 || Number(d.estimatedMinutes) > 120) return "Estimated time must be between 1 and 120 minutes";
  if (d.startAt && d.deadline && new Date(d.deadline) <= new Date(d.startAt)) return "Deadline must be after the open date";
  return null;
}

function designBody(d: Design) {
  return {
    title: d.title.trim(),
    description: d.description.trim() || null,
    theme: d.theme,
    estimatedMinutes: Math.min(120, Math.max(1, Math.round(Number(d.estimatedMinutes) || 5))),
    isAnonymous: d.isAnonymous,
    targetType: d.targetType,
    batchIds: d.targetType === "BATCH" ? d.batchIds : [],
    courseIds: d.targetType === "COURSE" ? d.courseIds : [],
    startAt: d.startAt ? new Date(d.startAt).toISOString() : null,
    deadline: d.deadline ? new Date(d.deadline).toISOString() : null,
    welcomeTitle: d.welcomeTitle.trim() || null,
    welcomeMessage: d.welcomeMessage.trim() || null,
    thankYouTitle: d.thankYouTitle.trim() || null,
    thankYouMessage: d.thankYouMessage.trim() || null,
  };
}

export function BuilderClient({ form, courses, batches }: { form: FormListItem; courses: CourseOpt[]; batches: BatchOpt[] }) {
  const toast = useToast();
  const reduce = useReducedMotion();

  const [questions, setQuestions] = useState<QuestionDTO[]>(form.questions);
  const questionsRef = useRef(questions);
  questionsRef.current = questions;

  const [status, setStatus] = useState(form.status);
  const [design, setDesign] = useState<Design>(() => designFromForm(form));
  const [savedDesign, setSavedDesign] = useState<Design>(() => designFromForm(form));
  const [designSaving, setDesignSaving] = useState(false);
  const [designErrorMsg, setDesignErrorMsg] = useState<string | null>(null);
  const [panelTab, setPanelTab] = useState<"design" | "preview">("design");
  const [statusBusy, setStatusBusy] = useState(false);

  const [adding, setAdding] = useState<QuestionTypeKey | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [qSave, setQSave] = useState<"idle" | "saving" | "saved" | "invalid" | "error">("idle");
  const [qError, setQError] = useState<string | null>(null);
  const [busyQid, setBusyQid] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuestionDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const designDirty = useMemo(() => JSON.stringify(design) !== JSON.stringify(savedDesign), [design, savedDesign]);
  const theme = getTheme(design.theme);
  const contentCount = questions.filter((q) => q.type !== "SECTION").length;

  /* ------------------------------ Refs & cleanup ----------------------------- */

  const lastSavedKeyRef = useRef<string | null>(null);
  const saveSeqRef = useRef(0);
  const reorderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reorderPrevRef = useRef<QuestionDTO[] | null>(null);

  useEffect(() => {
    return () => {
      if (reorderTimerRef.current) clearTimeout(reorderTimerRef.current);
    };
  }, []);

  /* -------------------------------- Add question ----------------------------- */

  const addQuestion = async (type: QuestionTypeKey) => {
    if (adding) return;
    setAdding(type);
    try {
      const res = await api<{ question: QuestionDTO }>(`/api/admin/forms/${form.id}/questions`, { method: "POST", body: newQuestionPayload(type) });
      setQuestions((prev) => [...prev, res.question]);
      toast.success("Question added", `${QUESTION_TYPE_MAP[type]?.label ?? type} added at the end. Customize it now - changes save as you type.`);
      openEditor(res.question);
    } catch (e) {
      toast.error("Could not add question", (e as Error).message);
    } finally {
      setAdding(null);
    }
  };

  /* -------------------------------- Editor open ------------------------------ */

  const openEditor = (q: QuestionDTO) => {
    if (editingId === q.id) {
      setEditingId(null);
      setDraft(null);
      lastSavedKeyRef.current = null;
      return;
    }
    const nextDraft = toDraft(q);
    lastSavedKeyRef.current = JSON.stringify({ id: q.id, payload: draftPayload(nextDraft, questionsRef.current) });
    saveSeqRef.current += 1;
    setEditingId(q.id);
    setDraft(nextDraft);
    setQError(null);
    setQSave("idle");
  };

  const closeEditor = () => {
    setEditingId(null);
    setDraft(null);
    saveSeqRef.current += 1;
    setQSave("idle");
    setQError(null);
  };

  /* ------------------------------- Autosave draft ---------------------------- */

  useEffect(() => {
    if (!draft || !editingId) return;
    if (draftError(draft, questionsRef.current)) {
      setQSave("invalid");
      return;
    }
    const payload = draftPayload(draft, questionsRef.current);
    const key = JSON.stringify({ id: draft.id, payload });
    if (key === lastSavedKeyRef.current) return;

    setQSave("saving");
    setQError(null);
    const seq = ++saveSeqRef.current;
    const timer = setTimeout(async () => {
      try {
        const res = await api<{ question: QuestionDTO }>(`/api/admin/questions/${draft.id}`, { method: "PATCH", body: payload });
        if (seq !== saveSeqRef.current) return;
        lastSavedKeyRef.current = key;
        setQuestions((prev) => prev.map((q) => (q.id === res.question.id ? res.question : q)));
        // Attach server-generated option ids to any new options so the next save preserves them.
        setDraft((d) =>
          d && d.id === res.question.id
            ? { ...d, options: d.options.map((o, i) => (o.id ? o : { ...o, id: res.question.options[i]?.id })) }
            : d,
        );
        setQSave("saved");
      } catch (e) {
        if (seq !== saveSeqRef.current) return;
        setQSave("error");
        setQError((e as Error).message || "Could not save question");
        toast.error("Could not save question", (e as Error).message);
      }
    }, 850);

    return () => clearTimeout(timer);
  }, [draft, editingId, toast]);

  /* ---------------------------------- Reorder -------------------------------- */

  const handleReorder = (next: QuestionDTO[]) => {
    const prev = questionsRef.current;
    const prevIds = prev.map((q) => q.id).join("|");
    const nextIds = next.map((q) => q.id).join("|");
    if (prevIds === nextIds) return;
    if (!reorderPrevRef.current) reorderPrevRef.current = prev;
    setQuestions(next);
    if (reorderTimerRef.current) clearTimeout(reorderTimerRef.current);
    reorderTimerRef.current = setTimeout(async () => {
      try {
        await api(`/api/admin/forms/${form.id}/questions`, { method: "PATCH", body: { ids: next.map((q) => q.id) } });
        reorderPrevRef.current = null;
      } catch (e) {
        toast.error("Could not save the new order", (e as Error).message);
        try {
          const fresh = await api<{ form: FormDTO }>(`/api/admin/forms/${form.id}`);
          setQuestions(fresh.form.questions);
          reorderPrevRef.current = null;
        } catch {
          if (reorderPrevRef.current) setQuestions(reorderPrevRef.current);
        }
      }
    }, 380);
  };

  /* --------------------------------- Duplicate ------------------------------- */

  const duplicateQuestion = async (q: QuestionDTO) => {
    if (busyQid) return;
    setBusyQid(q.id);
    try {
      const res = await api<{ question: QuestionDTO }>(`/api/admin/questions/${q.id}/duplicate`, { method: "POST" });
      setQuestions((prev) => {
        const idx = prev.findIndex((x) => x.id === q.id);
        const copy = prev.slice();
        copy.splice(idx >= 0 ? idx + 1 : copy.length, 0, res.question);
        return copy;
      });
      toast.success("Question duplicated", "The copy sits right below the original.");
    } catch (e) {
      toast.error("Could not duplicate question", (e as Error).message);
    } finally {
      setBusyQid(null);
    }
  };

  /* ---------------------------------- Delete --------------------------------- */

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/api/admin/questions/${deleteTarget.id}`, { method: "DELETE" });
      setQuestions((prev) => prev.filter((q) => q.id !== deleteTarget.id));
      if (editingId === deleteTarget.id) closeEditor();
      toast.success("Question deleted", "Any dependent display conditions were removed too.");
      setDeleteTarget(null);
    } catch (e) {
      toast.error("Could not delete question", (e as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  /* ------------------------------- Design autosave ---------------------------- */

  const saveDesign = useCallback(
    async (silent = false): Promise<boolean> => {
      const err = designError(design);
      if (err) {
        setDesignErrorMsg(err);
        if (!silent) toast.error("Check the form settings", err);
        return false;
      }
      setDesignSaving(true);
      setDesignErrorMsg(null);
      try {
        const res = await api<{ form: FormDTO }>(`/api/admin/forms/${form.id}`, { method: "PATCH", body: designBody(design) });
        const normalized = designFromForm(res.form);
        setSavedDesign(normalized);
        setDesign((d) => (JSON.stringify(designBody(d)) === JSON.stringify(designBody(normalized)) ? normalized : d));
        if (!silent) toast.success("Form design saved", "Theme, audience and schedule have been updated.");
        return true;
      } catch (e) {
        const msg = (e as Error).message || "Could not save form settings";
        setDesignErrorMsg(msg);
        toast.error("Could not save design", msg);
        return false;
      } finally {
        setDesignSaving(false);
      }
    },
    [design, form.id, toast],
  );

  /* -------------------------------- Status change ---------------------------- */

  const changeStatus = async (next: "DRAFT" | "PUBLISHED" | "CLOSED" | "ARCHIVED") => {
    if (statusBusy) return;
    setStatusBusy(true);
    try {
      if (next === "PUBLISHED" && designDirty) {
        const ok = await saveDesign(true);
        if (!ok) return;
      }
      const res = await api<{ form: FormDTO; notified: number }>(`/api/admin/forms/${form.id}/status`, { method: "POST", body: { status: next } });
      setStatus(res.form.status);
      if (next === "PUBLISHED") {
        toast.success(
          "Form published",
          res.notified > 0 ? `${res.notified} student${res.notified === 1 ? "" : "s"} notified - it is now live in their portal.` : "It is live now. All eligible students have already submitted or been notified.",
        );
      } else if (next === "DRAFT") {
        toast.success("Moved to draft", "Students can no longer open this form until you publish it again.");
      } else if (next === "CLOSED") {
        toast.success("Form closed", "The response window is closed and students can no longer submit.");
      } else {
        toast.success("Form archived", "The form is stored for your records.");
      }
    } catch (e) {
      toast.error("Could not update form status", (e as Error).message);
    } finally {
      setStatusBusy(false);
    }
  };

  /* ---------------------------------- Render --------------------------------- */

  const dirtyHint = designError(design) ?? null;
  const audienceLabel = design.targetType === "ALL" ? "All active students" : design.targetType === "BATCH" ? `${design.batchIds.length} batch${design.batchIds.length === 1 ? "" : "es"}` : `${design.courseIds.length} course${design.courseIds.length === 1 ? "" : "s"}`;

  const toggleId = (key: "batchIds" | "courseIds", id: string) =>
    setDesign((d) => ({ ...d, [key]: d[key].includes(id) ? d[key].filter((x) => x !== id) : [...d[key], id] }));

  return (
    <div>
      {/* Header */}
      <div className="mb-5">
        <Link href="/admin/feedback" className="mb-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-slate-400 transition hover:text-white">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to feedback management
        </Link>
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0">
            <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.035] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-violet-200/90">
              <ListTree className="h-3 w-3" /> Question builder
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white shadow-lg" style={{ background: theme.gradient, boxShadow: `0 12px 28px -12px ${theme.glow}` }}>
                <FileText className="h-[18px] w-[18px]" />
              </span>
              <h2 className="min-w-0 break-words font-display text-2xl font-semibold tracking-tight text-white sm:text-[28px]">{design.title || "Untitled form"}</h2>
              <StatusBadge status={status} />
              {status === "PUBLISHED" ? (
                <Pill tone="emerald">
                  <Sparkles className="h-3 w-3" /> Live in student portal
                </Pill>
              ) : null}
            </div>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-slate-500">
              <span className="inline-flex items-center gap-1.5"><ListTree className="h-3.5 w-3.5" /> {contentCount} question{contentCount === 1 ? "" : "s"}{questions.length !== contentCount ? ` + ${questions.length - contentCount} section${questions.length - contentCount === 1 ? "" : "s"}` : ""}</span>
              <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> {audienceLabel} · {form.stats.expected} expected</span>
              <span className="inline-flex items-center gap-1.5"><Send className="h-3.5 w-3.5" /> {form.stats.submitted} submitted</span>
              {design.isAnonymous ? <span className="inline-flex items-center gap-1.5 text-emerald-300/80"><Lock className="h-3.5 w-3.5" /> Anonymous</span> : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {status === "DRAFT" ? (
              <button onClick={() => void changeStatus("PUBLISHED")} disabled={statusBusy} className="btn btn-primary btn-sm !px-4 !py-2.5 !text-[13px]">
                {statusBusy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Rocket className="h-4 w-4" />}
                Publish form
              </button>
            ) : null}
            {status === "PUBLISHED" ? (
              <>
                <button onClick={() => void changeStatus("DRAFT")} disabled={statusBusy} className="btn btn-ghost btn-sm">
                  <EyeOff className="h-3.5 w-3.5" /> Unpublish
                </button>
                <button onClick={() => void changeStatus("CLOSED")} disabled={statusBusy} className="btn btn-ghost btn-sm !border-amber-400/25 !text-amber-200 hover:!bg-amber-500/10">
                  <Clock className="h-3.5 w-3.5" /> Close now
                </button>
              </>
            ) : null}
            {status === "CLOSED" || status === "ARCHIVED" ? (
              <>
                <button onClick={() => void changeStatus("DRAFT")} disabled={statusBusy} className="btn btn-ghost btn-sm">
                  <ArrowLeft className="h-3.5 w-3.5" /> Restore as draft
                </button>
                <button onClick={() => void changeStatus("PUBLISHED")} disabled={statusBusy} className="btn btn-primary btn-sm">
                  <Rocket className="h-3.5 w-3.5" /> Publish again
                </button>
              </>
            ) : null}
            <Link href={`/preview/${form.id}`} target="_blank" className="btn btn-ghost btn-sm">
              <Eye className="h-3.5 w-3.5" /> Preview <ExternalLink className="h-3 w-3 opacity-60" />
            </Link>
          </div>
        </div>
      </div>

      {status === "PUBLISHED" ? (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-400/15 bg-emerald-500/[0.05] px-4 py-3 text-[12.5px] leading-relaxed text-emerald-100/80">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
          <span>
            This form is live and students are being notified. You can keep refining questions and design - edits apply immediately. Deleting a question removes its stored answers.
          </span>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[250px_minmax(0,1fr)_340px]">
        {/* Palette */}
        <div className="order-1 xl:sticky xl:top-[84px] xl:max-h-[calc(100vh-104px)] xl:self-start xl:overflow-y-auto">
          <Palette onAdd={(t) => void addQuestion(t)} adding={adding} />
        </div>

        {/* Canvas */}
        <div className="order-2 min-w-0">
          {questions.length === 0 ? (
            <div className="glass-strong gradient-ring rounded-3xl px-6 py-14 text-center">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-500/25 to-indigo-500/10 text-violet-200">
                <ListTree className="h-7 w-7" />
              </span>
              <h3 className="mt-5 font-display text-xl font-semibold text-white">Your form is a blank canvas</h3>
              <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-slate-400">
                Add questions from the palette on the left. Use choice, rating, text and scaling question types, or drop in a section break to group them. Drag handles reorder everything.
              </p>
              <button onClick={() => void addQuestion("STAR_RATING")} disabled={adding !== null} className="btn btn-primary mt-6">
                {adding === "STAR_RATING" ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Star className="h-4 w-4" />}
                Add your first question
              </button>
            </div>
          ) : (
            <Reorder.Group axis="y" values={questions} onReorder={handleReorder} className="space-y-3">
              <AnimatePresence initial={false}>
                {questions.map((q, i) => (
                  <QuestionCard
                    key={q.id}
                    question={q}
                    index={i}
                    expanded={editingId === q.id}
                    savingLabel={editingId === q.id && qSave === "saving" ? "Saving..." : null}
                    onExpand={() => openEditor(q)}
                    onDuplicate={() => void duplicateQuestion(q)}
                    onDelete={() => setDeleteTarget(q)}
                    busy={busyQid === q.id}
                    editing={
                      editingId === q.id && draft && draft.id === q.id ? (
                        <QuestionEditor
                          draft={draft}
                          setDraft={setDraft}
                          allQuestions={questions}
                          saveState={qSave}
                          error={qError}
                          onDone={closeEditor}
                        />
                      ) : null
                    }
                  />
                ))}
              </AnimatePresence>
            </Reorder.Group>
          )}

          {questions.length > 0 ? (
            <button
              type="button"
              onClick={() => void addQuestion("SINGLE_CHOICE")}
              disabled={adding !== null}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/12 bg-white/[0.015] px-4 py-3.5 text-[13px] font-medium text-slate-400 transition hover:border-violet-300/35 hover:bg-violet-500/[0.06] hover:text-white disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> Add another question
            </button>
          ) : null}
        </div>

        {/* Right panel */}
        <div className="order-3 xl:sticky xl:top-[84px] xl:max-h-[calc(100vh-104px)] xl:self-start xl:overflow-y-auto">
          <div className="glass gradient-ring rounded-3xl">
            <div className="flex items-center gap-1 border-b border-white/[0.06] p-2">
              {(
                [
                  { key: "design" as const, label: "Design & settings", icon: Sparkles },
                  { key: "preview" as const, label: "Preview", icon: Eye },
                ]
              ).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setPanelTab(t.key)}
                  className={cn(
                    "inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-semibold transition",
                    panelTab === t.key ? "bg-gradient-to-r from-violet-500/85 to-indigo-500/85 text-white shadow-lg shadow-violet-500/20" : "text-slate-400 hover:bg-white/[0.04] hover:text-white",
                  )}
                >
                  <t.icon className="h-3.5 w-3.5" /> {t.label}
                </button>
              ))}
            </div>

            <div className="p-4">
              {panelTab === "preview" ? (
                <PreviewPane formTitle={design.title} themeKey={design.theme} questions={questions} previewId={form.id} />
              ) : (
                <div className="space-y-4">
                  {/* Theme */}
                  <div>
                    <span className="label">Colour theme</span>
                    <div className="grid grid-cols-2 gap-2">
                      {THEME_KEYS.map((key) => {
                        const t = THEMES[key];
                        const active = design.theme === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setDesign((d) => ({ ...d, theme: key }))}
                            className={cn(
                              "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[11.5px] font-medium transition",
                              active ? "border-violet-300/50 bg-white/[0.07] text-white shadow-lg shadow-violet-500/10" : "border-white/[0.08] bg-white/[0.025] text-slate-400 hover:border-white/20 hover:text-white",
                            )}
                          >
                            <span className="h-5 w-5 shrink-0 rounded-md shadow-inner" style={{ background: t.swatch }} />
                            <span className="min-w-0 flex-1 truncate">{t.name}</span>
                            {active ? <Check className="h-3.5 w-3.5 shrink-0 text-violet-300" /> : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <Field label="Form title" htmlFor="d-title">
                    <input id="d-title" value={design.title} onChange={(e) => setDesign((d) => ({ ...d, title: e.target.value }))} className="input-base !py-2 text-[13px]" maxLength={160} />
                  </Field>

                  <Field label="Description" htmlFor="d-desc" hint="Shown to students on the dashboard, welcome screen and notifications.">
                    <textarea id="d-desc" value={design.description} onChange={(e) => setDesign((d) => ({ ...d, description: e.target.value }))} className="input-base !py-2 text-[13px]" rows={3} maxLength={3000} />
                  </Field>

                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Est. minutes" htmlFor="d-min">
                      <input id="d-min" type="number" min={1} max={120} value={design.estimatedMinutes} onChange={(e) => setDesign((d) => ({ ...d, estimatedMinutes: Number(e.target.value) }))} className="input-base !py-2 text-[13px]" />
                    </Field>
                    <div>
                      <span className="label">Responses</span>
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2">
                        <span className="flex items-center gap-1.5 text-[12px] font-medium text-slate-300">
                          <Lock className="h-3.5 w-3.5 text-emerald-300" /> Anonymous
                        </span>
                        <Switch checked={design.isAnonymous} onChange={(v) => setDesign((d) => ({ ...d, isAnonymous: v }))} label="Anonymous responses" />
                      </div>
                    </div>
                  </div>

                  {/* Audience */}
                  <div>
                    <span className="label">Audience</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { key: "ALL" as const, label: "All students" },
                          { key: "BATCH" as const, label: "Batches" },
                          { key: "COURSE" as const, label: "Courses" },
                        ]
                      ).map((o) => (
                        <button
                          key={o.key}
                          type="button"
                          onClick={() => setDesign((d) => ({ ...d, targetType: o.key }))}
                          className={cn(
                            "rounded-xl border px-2 py-2 text-[12px] font-medium transition",
                            design.targetType === o.key ? "border-violet-300/50 bg-violet-500/15 text-white" : "border-white/[0.08] bg-white/[0.025] text-slate-400 hover:border-white/20",
                          )}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                    {design.targetType === "BATCH" ? (
                      <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-xl border border-white/[0.08] bg-white/[0.02] p-2">
                        {batches.length === 0 ? <p className="px-1 py-2 text-[11.5px] text-slate-500">No batches exist yet.</p> : null}
                        {batches.map((b) => (
                          <label key={b.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1.5 text-[12px] text-slate-300 hover:bg-white/[0.04]">
                            <input type="checkbox" checked={design.batchIds.includes(b.id)} onChange={() => toggleId("batchIds", b.id)} className="h-3.5 w-3.5 accent-violet-500" />
                            <span className="min-w-0 flex-1 truncate">{b.name}</span>
                            <span className="shrink-0 text-[10px] text-slate-500">{b.courseCode}</span>
                          </label>
                        ))}
                      </div>
                    ) : null}
                    {design.targetType === "COURSE" ? (
                      <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-xl border border-white/[0.08] bg-white/[0.02] p-2">
                        {courses.map((c) => (
                          <label key={c.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1.5 text-[12px] text-slate-300 hover:bg-white/[0.04]">
                            <input type="checkbox" checked={design.courseIds.includes(c.id)} onChange={() => toggleId("courseIds", c.id)} className="h-3.5 w-3.5 accent-violet-500" />
                            <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-bold text-violet-200">{c.code}</span>
                            <span className="min-w-0 flex-1 truncate">{c.name}</span>
                          </label>
                        ))}
                      </div>
                    ) : null}
                    {design.targetType === "ALL" ? <p className="mt-1.5 text-[11px] text-slate-500">Every active student will be eligible to respond.</p> : null}
                  </div>

                  {/* Schedule */}
                  <div className="grid gap-3">
                    <Field label="Opens at (optional)" htmlFor="d-start" hint="Leave empty to open as soon as it is published.">
                      <input
                        id="d-start"
                        type="datetime-local"
                        value={design.startAt}
                        onChange={(e) => setDesign((d) => ({ ...d, startAt: e.target.value }))}
                        className="input-base !py-2 text-[12.5px]"
                        style={{ colorScheme: "dark" }}
                      />
                    </Field>
                    <Field label="Deadline (optional)" htmlFor="d-deadline" hint={design.deadline ? `Students must submit before ${design.deadline.replace("T", " at ")}.` : "No deadline - students can respond anytime while it is published."}>
                      <input
                        id="d-deadline"
                        type="datetime-local"
                        value={design.deadline}
                        onChange={(e) => setDesign((d) => ({ ...d, deadline: e.target.value }))}
                        className="input-base !py-2 text-[12.5px]"
                        style={{ colorScheme: "dark" }}
                      />
                    </Field>
                    {design.deadline ? (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="text-slate-500">Quick set:</span>
                        {[3, 7, 14].map((days) => (
                          <button
                            key={days}
                            type="button"
                            onClick={() => {
                              const dt = new Date(Date.now() + days * 86400000);
                              dt.setSeconds(0, 0);
                              setDesign((d) => ({ ...d, deadline: toDateInput(dt) }));
                            }}
                            className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-0.5 text-slate-300 transition hover:border-violet-300/40 hover:text-white"
                          >
                            +{days}d
                          </button>
                        ))}
                        <button type="button" onClick={() => setDesign((d) => ({ ...d, deadline: "" }))} className="px-1.5 py-0.5 text-slate-500 hover:text-rose-300">
                          Clear
                        </button>
                      </div>
                    ) : null}
                  </div>

                  {/* Screens */}
                  <details className="group rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
                    <summary className="flex cursor-pointer list-none items-center justify-between text-[12px] font-medium text-slate-300">
                      Welcome &amp; thank-you screens <span className="text-[10.5px] text-slate-500 group-open:hidden">Optional</span>
                    </summary>
                    <div className="mt-3 space-y-3">
                      <Field label="Welcome title" htmlFor="d-wt">
                        <input id="d-wt" value={design.welcomeTitle} onChange={(e) => setDesign((d) => ({ ...d, welcomeTitle: e.target.value }))} className="input-base !py-2 text-[12.5px]" placeholder="Your voice shapes what comes next." maxLength={160} />
                      </Field>
                      <Field label="Welcome message" htmlFor="d-wm">
                        <textarea id="d-wm" value={design.welcomeMessage} onChange={(e) => setDesign((d) => ({ ...d, welcomeMessage: e.target.value }))} className="input-base !py-2 text-[12.5px]" rows={2} maxLength={1500} />
                      </Field>
                      <Field label="Thank-you title" htmlFor="d-tt">
                        <input id="d-tt" value={design.thankYouTitle} onChange={(e) => setDesign((d) => ({ ...d, thankYouTitle: e.target.value }))} className="input-base !py-2 text-[12.5px]" placeholder="Thank you for your feedback!" maxLength={160} />
                      </Field>
                      <Field label="Thank-you message" htmlFor="d-tm">
                        <textarea id="d-tm" value={design.thankYouMessage} onChange={(e) => setDesign((d) => ({ ...d, thankYouMessage: e.target.value }))} className="input-base !py-2 text-[12.5px]" rows={2} maxLength={1500} />
                      </Field>
                    </div>
                  </details>

                  {designDirty ? (
                    <p className={cn("flex items-start gap-1.5 rounded-xl border px-3 py-2 text-[11.5px] leading-relaxed", dirtyHint ? "border-amber-400/25 bg-amber-500/[0.07] text-amber-200" : "border-violet-400/20 bg-violet-500/[0.07] text-violet-100")}>
                      {dirtyHint ? <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <Save className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                      {dirtyHint ? dirtyHint : "You have unsaved design changes."}
                    </p>
                  ) : null}
                  {designErrorMsg && !designDirty ? (
                    <p className="flex items-start gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/[0.08] px-3 py-2 text-[11.5px] leading-relaxed text-rose-200">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {designErrorMsg}
                    </p>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => void saveDesign(false)}
                    disabled={designSaving || (!designDirty && !designErrorMsg)}
                    className="btn btn-primary w-full py-2.5 text-[13px] disabled:opacity-40"
                  >
                    {designSaving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Save className="h-4 w-4" />}
                    {designSaving ? "Saving..." : designDirty ? "Save design & settings" : "Design saved"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete this question?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" will be removed from the form${status !== "DRAFT" ? ", along with any answers students already saved for it" : ""}. Display conditions that depend on it will be cleared. This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete question"
      />
    </div>
  );
}
