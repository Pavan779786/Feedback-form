import {
  BarChart3,
  CheckSquare,
  CircleDot,
  Gauge,
  Hash,
  ListChecks,
  ListFilter,
  MessageSquareText,
  Star,
  ToggleLeft,
  AlignLeft,
  SlidersHorizontal,
  Type,
  Heading,
  type LucideIcon,
} from "lucide-react";

export type ThemeKey = "violet" | "blue" | "cyan" | "emerald" | "amber" | "rose";

export const THEMES: Record<
  ThemeKey,
  {
    name: string;
    from: string;
    to: string;
    accent: string;
    soft: string;
    ring: string;
    gradient: string;
    glow: string;
    swatch: string;
  }
> = {
  violet: {
    name: "Midnight Violet",
    from: "#8b5cf6",
    to: "#6366f1",
    accent: "#a78bfa",
    soft: "rgba(139,92,246,0.14)",
    ring: "rgba(139,92,246,0.45)",
    gradient: "linear-gradient(135deg,#a78bfa 0%,#6366f1 55%,#22d3ee 100%)",
    glow: "rgba(139,92,246,0.55)",
    swatch: "linear-gradient(135deg,#8b5cf6,#6366f1)",
  },
  blue: {
    name: "Electric Blue",
    from: "#3b82f6",
    to: "#2563eb",
    accent: "#60a5fa",
    soft: "rgba(59,130,246,0.14)",
    ring: "rgba(59,130,246,0.45)",
    gradient: "linear-gradient(135deg,#60a5fa 0%,#3b82f6 55%,#22d3ee 100%)",
    glow: "rgba(59,130,246,0.55)",
    swatch: "linear-gradient(135deg,#3b82f6,#22d3ee)",
  },
  cyan: {
    name: "Arctic Cyan",
    from: "#06b6d4",
    to: "#0891b2",
    accent: "#22d3ee",
    soft: "rgba(6,182,212,0.14)",
    ring: "rgba(6,182,212,0.45)",
    gradient: "linear-gradient(135deg,#67e8f9 0%,#06b6d4 55%,#3b82f6 100%)",
    glow: "rgba(6,182,212,0.5)",
    swatch: "linear-gradient(135deg,#22d3ee,#0ea5e9)",
  },
  emerald: {
    name: "Emerald Pulse",
    from: "#10b981",
    to: "#059669",
    accent: "#34d399",
    soft: "rgba(16,185,129,0.14)",
    ring: "rgba(16,185,129,0.45)",
    gradient: "linear-gradient(135deg,#6ee7b7 0%,#10b981 55%,#22d3ee 100%)",
    glow: "rgba(16,185,129,0.5)",
    swatch: "linear-gradient(135deg,#34d399,#0ea5e9)",
  },
  amber: {
    name: "Solar Amber",
    from: "#f59e0b",
    to: "#ea580c",
    accent: "#fbbf24",
    soft: "rgba(245,158,11,0.14)",
    ring: "rgba(245,158,11,0.45)",
    gradient: "linear-gradient(135deg,#fde68a 0%,#f59e0b 55%,#f43f5e 100%)",
    glow: "rgba(245,158,11,0.5)",
    swatch: "linear-gradient(135deg,#fbbf24,#fb7185)",
  },
  rose: {
    name: "Nebula Rose",
    from: "#f43f5e",
    to: "#ec4899",
    accent: "#fb7185",
    soft: "rgba(244,63,94,0.14)",
    ring: "rgba(244,63,94,0.45)",
    gradient: "linear-gradient(135deg,#fda4af 0%,#f43f5e 55%,#a855f7 100%)",
    glow: "rgba(244,63,94,0.5)",
    swatch: "linear-gradient(135deg,#fb7185,#a855f7)",
  },
};

export const THEME_KEYS = Object.keys(THEMES) as ThemeKey[];

export function getTheme(key: string | null | undefined) {
  return THEMES[(key as ThemeKey) || "violet"] ?? THEMES.violet;
}

export type QuestionTypeKey =
  | "SINGLE_CHOICE"
  | "MULTIPLE_CHOICE"
  | "DROPDOWN"
  | "MULTIPLE_SELECT"
  | "STAR_RATING"
  | "NUMERIC_RATING"
  | "LINEAR_SCALE"
  | "NPS"
  | "YES_NO"
  | "TEXT"
  | "LONG_TEXT"
  | "SECTION";

export interface QuestionTypeMeta {
  type: QuestionTypeKey;
  label: string;
  description: string;
  icon: LucideIcon;
  group: "Choice" | "Rating" | "Text" | "Layout";
  isRating?: boolean;
  hasOptions?: boolean;
  isChoice?: boolean;
  isText?: boolean;
  allowsLogic?: boolean;
}

export const QUESTION_TYPES: QuestionTypeMeta[] = [
  { type: "SINGLE_CHOICE", label: "Single choice", description: "Pick one option", icon: CircleDot, group: "Choice", hasOptions: true, isChoice: true, allowsLogic: true },
  { type: "MULTIPLE_CHOICE", label: "Multiple choice", description: "Pick one or more", icon: CheckSquare, group: "Choice", hasOptions: true, isChoice: true, allowsLogic: true },
  { type: "DROPDOWN", label: "Dropdown", description: "Compact select menu", icon: ListFilter, group: "Choice", hasOptions: true, isChoice: true, allowsLogic: true },
  { type: "MULTIPLE_SELECT", label: "Multiple selection", description: "Tag-style multi select", icon: ListChecks, group: "Choice", hasOptions: true, isChoice: true, allowsLogic: true },
  { type: "STAR_RATING", label: "Star rating", description: "1–5 stars with hover", icon: Star, group: "Rating", isRating: true, allowsLogic: true },
  { type: "NUMERIC_RATING", label: "Numeric rating", description: "Number scale e.g. 1–10", icon: Hash, group: "Rating", isRating: true, allowsLogic: true },
  { type: "LINEAR_SCALE", label: "Linear scale", description: "Slider between two labels", icon: SlidersHorizontal, group: "Rating", isRating: true, allowsLogic: true },
  { type: "NPS", label: "NPS rating", description: "Net Promoter Score 0–10", icon: Gauge, group: "Rating", isRating: true, allowsLogic: true },
  { type: "YES_NO", label: "Yes / No", description: "Binary choice", icon: ToggleLeft, group: "Choice", allowsLogic: true },
  { type: "TEXT", label: "Short answer", description: "Single line text", icon: Type, group: "Text", isText: true },
  { type: "LONG_TEXT", label: "Long answer", description: "Paragraph text area", icon: AlignLeft, group: "Text", isText: true },
  { type: "SECTION", label: "Section break", description: "Opening statement or divider", icon: Heading, group: "Layout" },
];

export const QUESTION_TYPE_MAP: Record<QuestionTypeKey, QuestionTypeMeta> = QUESTION_TYPES.reduce(
  (acc, q) => {
    acc[q.type] = q;
    return acc;
  },
  {} as Record<QuestionTypeKey, QuestionTypeMeta>
);

export const RATING_TYPES: QuestionTypeKey[] = ["STAR_RATING", "NUMERIC_RATING", "LINEAR_SCALE", "NPS"];

export const OPTION_TYPES: QuestionTypeKey[] = ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "DROPDOWN", "MULTIPLE_SELECT"];

export const LOGIC_OPERATORS = [
  { value: "equals", label: "is answered with" },
  { value: "not_equals", label: "is not answered with" },
  { value: "includes", label: "includes option" },
  { value: "gt", label: "is greater than" },
  { value: "lt", label: "is less than" },
  { value: "answered", label: "is answered" },
  { value: "not_answered", label: "is left blank" },
] as const;

export function ratingMax(type: string, q?: { maxRating?: number | null; scaleMax?: number | null }) {
  if (type === "STAR_RATING") return q?.maxRating ?? 5;
  if (type === "NPS") return 10;
  if (type === "LINEAR_SCALE") return q?.scaleMax ?? 5;
  if (type === "NUMERIC_RATING") return q?.scaleMax ?? q?.maxRating ?? 10;
  return 5;
}

/** Normalise a raw rating answer to a 0–5 scale for cross-question analytics. */
export function normalizeRating(type: string, value: number, q?: { maxRating?: number | null; scaleMax?: number | null }) {
  const max = ratingMax(type, q);
  if (type === "NPS") return Math.max(0, Math.min(5, (value / 10) * 5));
  if (type === "NUMERIC_RATING") return Math.max(0, Math.min(5, (value / max) * 5));
  if (type === "LINEAR_SCALE") {
    const span = Math.max(1, max - 1);
    return Math.max(0, Math.min(5, ((value - 1) / span) * 5));
  }
  return Math.max(0, Math.min(5, (value / max) * 5));
}

export type FormStatusKey = "DRAFT" | "PUBLISHED" | "CLOSED" | "ARCHIVED";

export const STATUS_META: Record<FormStatusKey, { label: string; className: string; dot: string }> = {
  DRAFT: { label: "Draft", className: "bg-slate-500/10 text-slate-300 border-slate-400/20", dot: "bg-slate-400" },
  PUBLISHED: { label: "Published", className: "bg-emerald-500/10 text-emerald-300 border-emerald-400/25", dot: "bg-emerald-400" },
  CLOSED: { label: "Closed", className: "bg-amber-500/10 text-amber-300 border-amber-400/25", dot: "bg-amber-400" },
  ARCHIVED: { label: "Archived", className: "bg-slate-500/10 text-slate-400 border-slate-400/20", dot: "bg-slate-500" },
};

export function formIsLive(form: { status: string; startAt?: Date | string | null; deadline?: Date | string | null }) {
  if (form.status !== "PUBLISHED") return false;
  const now = Date.now();
  if (form.startAt && new Date(form.startAt).getTime() > now) return false;
  if (form.deadline && new Date(form.deadline).getTime() < now) return false;
  return true;
}

export function formPhase(form: { status: string; startAt?: Date | string | null; deadline?: Date | string | null }) {
  if (form.status === "DRAFT") return "draft" as const;
  if (form.status === "ARCHIVED") return "archived" as const;
  if (form.status === "CLOSED") return "closed" as const;
  const now = Date.now();
  if (form.startAt && new Date(form.startAt).getTime() > now) return "scheduled" as const;
  if (form.deadline && new Date(form.deadline).getTime() < now) return "expired" as const;
  return "live" as const;
}

export const CHART_COLORS = ["#8b5cf6", "#3b82f6", "#22d3ee", "#34d399", "#fbbf24", "#fb7185", "#c084fc", "#60a5fa"];

export function questionTypeLabel(type: string) {
  return QUESTION_TYPE_MAP[type as QuestionTypeKey]?.label ?? type;
}
