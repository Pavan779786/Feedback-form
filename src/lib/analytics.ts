import "server-only";
import { prisma } from "./prisma";
import { matchesForm, type FormTargetShape } from "./audience";
import { QuestionType } from "@prisma/client";
import { normalizeRating, RATING_TYPES } from "./constants";

export type AnalyticsFilters = {
  from: Date;
  to: Date;
  courseId?: string;
  batchId?: string;
  formId?: string;
};

export type AnalyticsData = {
  range: { from: string; to: string };
  kpis: {
    totalStudents: number;
    activeForms: number;
    totalResponses: number;
    avgRating: number | null;
    participationRate: number;
    pendingResponses: number;
    expectedResponses: number;
    submittedAllTime: number;
    positiveRate: number;
    neutralRate: number;
    negativeRate: number;
    npsScore: number | null;
    promoters: number;
    passives: number;
    detractors: number;
    avgTimeSecs: number | null;
    deltas: { responses: number | null; rating: number | null };
  };
  trend: { date: string; label: string; submissions: number; avgRating: number | null }[];
  distribution: { rating: number; label: string; count: number }[];
  sentiment: { positive: number; neutral: number; negative: number };
  coursePerformance: {
    id: string;
    name: string;
    code: string;
    faculty: string;
    students: number;
    responses: number;
    avgRating: number | null;
    participation: number;
  }[];
  batchComparison: {
    id: string;
    name: string;
    course: string;
    students: number;
    responses: number;
    avgRating: number | null;
    participation: number;
  }[];
  facultyPerformance: { faculty: string; course: string; responses: number; avgRating: number | null; students: number }[];
  questionAnalysis: {
    id: string;
    title: string;
    type: string;
    formTitle: string;
    formId: string;
    avg: number | null;
    avgNormalized: number | null;
    max: number;
    responses: number;
    distribution: { value: number; count: number }[];
  }[];
  formPerformance: {
    id: string;
    title: string;
    status: string;
    expected: number;
    submitted: number;
    draft: number;
    avgRating: number | null;
    participation: number;
    deadline: string | null;
    anonymous: boolean;
  }[];
  recent: {
    id: string;
    studentName: string;
    formTitle: string;
    submittedAt: string;
    avgRating: number | null;
    anonymous: boolean;
    course: string | null;
  }[];
};

const DAY = 86400000;
const DIST_LABELS = ["Very poor", "Poor", "Average", "Good", "Excellent"];

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

/** Parses URL search params into a safe date range (defaults to last 30 days). */
export function parseAnalyticsFilters(sp: URLSearchParams | Record<string, string | string[] | undefined>): AnalyticsFilters {
  const get = (k: string) => {
    if (sp instanceof URLSearchParams) return sp.get(k) ?? undefined;
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const parse = (v?: string, end?: boolean) => {
    if (!v) return undefined;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return undefined;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return end ? endOfDay(d) : startOfDay(d);
    return d;
  };
  let to = parse(get("to"), true) ?? new Date();
  let from = parse(get("from")) ?? new Date(to.getTime() - 29 * DAY);
  from = startOfDay(from);
  if (!get("to")) to = endOfDay(to);
  if (from > to) [from, to] = [to, from];
  // guard against absurdly large ranges (max 2 years)
  if (to.getTime() - from.getTime() > 730 * DAY) from = new Date(to.getTime() - 730 * DAY);
  const formId = get("formId") || undefined;
  const courseId = get("courseId") || undefined;
  const batchId = get("batchId") || undefined;
  return { from, to, formId, courseId, batchId };
}

type StudentFull = Awaited<ReturnType<typeof loadStudents>>[number];

async function loadStudents() {
  return prisma.student.findMany({
    where: { isActive: true },
    select: {
      id: true,
      isActive: true,
      courseId: true,
      batchId: true,
      course: { select: { id: true, name: true, code: true, facultyName: true } },
      batch: { select: { id: true, name: true, courseId: true } },
    },
  });
}

async function loadForms() {
  return prisma.feedbackForm.findMany({
    select: {
      id: true,
      title: true,
      status: true,
      targetType: true,
      isAnonymous: true,
      deadline: true,
      startAt: true,
      publishedAt: true,
      formBatches: { select: { batchId: true } },
      formCourses: { select: { courseId: true } },
    },
  });
}

type FormLite = Awaited<ReturnType<typeof loadForms>>[number];

function mean(nums: number[]): number | null {
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

const round = (n: number | null, d = 2) => (n === null ? null : Math.round(n * 10 ** d) / 10 ** d);

export async function getAnalytics(filters: AnalyticsFilters): Promise<AnalyticsData> {
  const { from, to, courseId, batchId, formId } = filters;
  const prevFrom = new Date(from.getTime() - (to.getTime() - from.getTime()));
  const prevTo = from;
  const now = new Date();

  const [allStudents, forms] = await Promise.all([loadStudents(), loadForms()]);

  const inScope = (s: { courseId: string | null; batchId: string | null }) =>
    (!courseId || s.courseId === courseId) && (!batchId || s.batchId === batchId);
  const scopedStudents = allStudents.filter(inScope);
  const scopedIds = new Set(scopedStudents.map((s) => s.id));

  const studentWhere = {
    ...(courseId || batchId ? { student: { is: { ...(courseId ? { courseId } : {}), ...(batchId ? { batchId } : {}) } } } : {}),
  };
  const formWhere = formId ? { formId } : {};

  const [subsInRange, prevSubs, answers, allTimeSubs, drafts, liveSubs] = await Promise.all([
    prisma.feedbackSubmission.findMany({
      where: { status: "SUBMITTED", submittedAt: { gte: from, lte: to }, ...studentWhere, ...formWhere },
      select: {
        id: true,
        formId: true,
        studentId: true,
        submittedAt: true,
        averageRating: true,
        timeSpentSecs: true,
        form: { select: { id: true, title: true, isAnonymous: true } },
        student: { select: { id: true, name: true, courseId: true, batchId: true, course: { select: { code: true } } } },
      },
      orderBy: { submittedAt: "desc" },
    }),
    prisma.feedbackSubmission.findMany({
      where: { status: "SUBMITTED", submittedAt: { gte: prevFrom, lt: prevTo }, ...studentWhere, ...formWhere },
      select: { id: true, averageRating: true },
    }),
    prisma.feedbackAnswer.findMany({
      where: {
        numberValue: { not: null },
        submission: { status: "SUBMITTED", submittedAt: { gte: from, lte: to }, ...studentWhere, ...formWhere },
        question: { type: { in: RATING_TYPES as QuestionType[] }, ...(formId ? { formId } : {}) },
      },
      select: {
        numberValue: true,
        question: {
          select: {
            id: true,
            title: true,
            type: true,
            maxRating: true,
            scaleMin: true,
            scaleMax: true,
            formId: true,
            form: { select: { title: true } },
          },
        },
      },
    }),
    prisma.feedbackSubmission.findMany({
      where: { status: "SUBMITTED", ...(formId ? { formId } : {}) },
      select: { id: true, formId: true, studentId: true, submittedAt: true },
    }),
    prisma.feedbackSubmission.groupBy({
      by: ["formId"],
      where: { status: "IN_PROGRESS", ...studentWhere, ...formWhere },
      _count: { _all: true },
    }),
    prisma.feedbackSubmission.findMany({
      where: { status: "SUBMITTED", ...(formId ? { formId } : {}) },
      select: { formId: true, studentId: true },
    }),
  ]);

  /* ------------------------- expected / participation ------------------------ */

  const nonDraftForms = forms.filter((f) => f.status === "PUBLISHED" || f.status === "CLOSED");
  const expectedForms = formId ? nonDraftForms.filter((f) => f.id === formId) : nonDraftForms;
  const expectedFormIds = new Set(expectedForms.map((f) => f.id));
  const expectedByStudent = new Map<string, number>();
  const expectedByForm = new Map<string, number>();
  for (const f of expectedForms) {
    let count = 0;
    for (const s of allStudents) {
      if (matchesForm(s, f as FormTargetShape)) {
        expectedByStudent.set(s.id, (expectedByStudent.get(s.id) ?? 0) + 1);
        count++;
      }
    }
    expectedByForm.set(f.id, count);
  }
  const expectedInScope = scopedStudents.reduce((sum, s) => sum + (expectedByStudent.get(s.id) ?? 0), 0);

  // form filter affects which all-time submissions count toward participation
  const allTimeSubmitted = new Map<string, { formId: string; studentId: string }>();
  for (const s of allTimeSubs) {
    if (!expectedFormIds.has(s.formId)) continue;
    if (!scopedIds.has(s.studentId)) continue;
    if (!expectedByStudent.has(s.studentId)) continue;
    allTimeSubmitted.set(`${s.formId}:${s.studentId}`, { formId: s.formId, studentId: s.studentId });
  }
  // Only count submissions for forms the student actually belongs to
  const validAllTime = [...allTimeSubmitted.values()].filter((s) => {
    const f = expectedForms.find((x) => x.id === s.formId);
    const st = allStudents.find((x) => x.id === s.studentId);
    return f && st && matchesForm(st, f as FormTargetShape);
  });

  /* ------------------------------- live forms ------------------------------- */

  const isLive = (f: FormLite) => {
    if (f.status !== "PUBLISHED") return false;
    if (f.startAt && f.startAt.getTime() > now.getTime()) return false;
    if (f.deadline && f.deadline.getTime() < now.getTime()) return false;
    return true;
  };
  const liveForms = (formId ? forms.filter((f) => f.id === formId) : forms).filter((f) => {
    if (!isLive(f)) return false;
    return allStudents.some((s) => scopedIds.has(s.id) && matchesForm(s, f as FormTargetShape));
  });
  const liveIds = new Set(liveForms.map((f) => f.id));
  const liveSubmittedSet = new Set(liveSubs.filter((s) => liveIds.has(s.formId) && scopedIds.has(s.studentId)).map((s) => `${s.formId}:${s.studentId}`));
  let pendingResponses = 0;
  for (const f of liveForms) {
    for (const s of scopedStudents) {
      if (matchesForm(s, f as FormTargetShape) && !liveSubmittedSet.has(`${f.id}:${s.id}`)) pendingResponses++;
    }
  }

  /* --------------------------------- KPIs ---------------------------------- */

  const inRangeRatings = subsInRange.map((s) => s.averageRating).filter((v): v is number => v !== null && v !== undefined);
  const avgRating = mean(inRangeRatings);
  const prevRatings = prevSubs.map((s) => s.averageRating).filter((v): v is number => v !== null && v !== undefined);
  const prevAvg = mean(prevRatings);

  const responseDelta = prevSubs.length > 0 ? (subsInRange.length - prevSubs.length) / prevSubs.length : null;
  const ratingDelta = avgRating !== null && prevAvg !== null ? avgRating - prevAvg : null;

  /* -------------------------- distribution & NPS --------------------------- */

  const distribution = [1, 2, 3, 4, 5].map((rating) => ({ rating, label: DIST_LABELS[rating - 1], count: 0 }));
  let promoters = 0;
  let passives = 0;
  let detractors = 0;

  const questionMap = new Map<
    string,
    {
      id: string;
      title: string;
      type: string;
      formTitle: string;
      formId: string;
      maxRating: number | null;
      scaleMax: number | null;
      raw: number[];
      norm: number[];
      dist: Map<number, number>;
    }
  >();

  for (const a of answers) {
    const q = a.question;
    const value = a.numberValue as number;
    const norm = normalizeRating(q.type, value, q);
    const bucket = Math.max(1, Math.min(5, Math.round(norm)));
    distribution[bucket - 1].count += 1;

    if (q.type === "NPS") {
      if (value >= 9) promoters++;
      else if (value >= 7) passives++;
      else detractors++;
    }

    let entry = questionMap.get(q.id);
    if (!entry) {
      entry = {
        id: q.id,
        title: q.title,
        type: q.type,
        formTitle: q.form.title,
        formId: q.formId,
        maxRating: q.maxRating,
        scaleMax: q.scaleMax,
        raw: [],
        norm: [],
        dist: new Map(),
      };
      questionMap.set(q.id, entry);
    }
    entry.raw.push(value);
    entry.norm.push(norm);
    entry.dist.set(value, (entry.dist.get(value) ?? 0) + 1);
  }

  const totalBuckets = distribution.reduce((s, d) => s + d.count, 0);
  const positive = distribution[3].count + distribution[4].count;
  const neutral = distribution[2].count;
  const negative = distribution[0].count + distribution[1].count;
  const npsTotal = promoters + passives + detractors;
  const npsScore = npsTotal ? Math.round(((promoters - detractors) / npsTotal) * 100) : null;

  /* --------------------------------- trend --------------------------------- */

  const totalDays = Math.max(1, Math.ceil((to.getTime() - from.getTime()) / DAY));
  const bucketDays = Math.max(1, Math.ceil(totalDays / 90));
  const bucketCount = Math.max(1, Math.ceil(totalDays / bucketDays));
  const buckets: { start: Date; end: Date; count: number; ratings: number[] }[] = [];
  for (let i = 0; i < bucketCount; i++) {
    const start = new Date(from.getTime() + i * bucketDays * DAY);
    const end = new Date(Math.min(to.getTime(), start.getTime() + bucketDays * DAY));
    buckets.push({ start, end, count: 0, ratings: [] });
  }
  for (const s of subsInRange) {
    if (!s.submittedAt) continue;
    const t = s.submittedAt.getTime();
    const idx = Math.min(buckets.length - 1, Math.max(0, Math.floor((t - from.getTime()) / (bucketDays * DAY))));
    buckets[idx].count += 1;
    if (s.averageRating !== null) buckets[idx].ratings.push(s.averageRating);
  }
  const monthShort = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const trend = buckets.map((b, i) => {
    const hasRange = bucketDays > 1 && bucketCount > 1;
    const label = hasRange && i > 0 ? `${monthShort(b.start)} – ${monthShort(b.end)}` : monthShort(b.start);
    return {
      date: b.start.toISOString(),
      label,
      submissions: b.count,
      avgRating: round(mean(b.ratings), 2),
    };
  });

  /* --------------------------- course / batch ------------------------------ */

  const courseAgg = new Map<
    string,
    { id: string; name: string; code: string; faculty: string; students: number; ratings: number[]; responses: number; expected: number; submitted: number }
  >();
  for (const s of allStudents) {
    if (!s.course) continue;
    if (!courseAgg.has(s.course.id)) {
      courseAgg.set(s.course.id, {
        id: s.course.id,
        name: s.course.name,
        code: s.course.code,
        faculty: s.course.facultyName || "Unassigned",
        students: 0,
        ratings: [],
        responses: 0,
        expected: 0,
        submitted: 0,
      });
    }
    const c = courseAgg.get(s.course.id)!;
    if (inScope(s)) {
      c.students += 1;
      c.expected += expectedByStudent.get(s.id) ?? 0;
    }
  }
  for (const sub of subsInRange) {
    const c = courseAgg.get(sub.student.courseId ?? "");
    if (c) {
      c.responses += 1;
      if (sub.averageRating !== null) c.ratings.push(sub.averageRating);
    }
  }
  for (const s of validAllTime) {
    const st = allStudents.find((x) => x.id === s.studentId);
    const c = courseAgg.get(st?.courseId ?? "");
    if (c) c.submitted += 1;
  }
  const coursePerformance = [...courseAgg.values()]
    .filter((c) => c.students > 0)
    .map((c) => ({
      id: c.id,
      name: c.name,
      code: c.code,
      faculty: c.faculty,
      students: c.students,
      responses: c.responses,
      avgRating: round(mean(c.ratings), 2),
      participation: c.expected ? Math.min(1, c.submitted / c.expected) : 0,
    }))
    .sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0));

  const facultyMap = new Map<string, { faculty: string; course: string; ratings: number[]; responses: number; students: number }>();
  for (const s of scopedStudents) {
    if (!s.course) continue;
    const key = `${s.course.facultyName || "Unassigned"}::${s.course.code}`;
    if (!facultyMap.has(key)) {
      facultyMap.set(key, { faculty: s.course.facultyName || "Unassigned", course: s.course.name, ratings: [], responses: 0, students: 0 });
    }
    facultyMap.get(key)!.students += 1;
  }
  for (const sub of subsInRange) {
    const st = allStudents.find((x) => x.id === sub.studentId);
    if (!st?.course) continue;
    const key = `${st.course.facultyName || "Unassigned"}::${st.course.code}`;
    const f = facultyMap.get(key);
    if (f) {
      f.responses += 1;
      if (sub.averageRating !== null) f.ratings.push(sub.averageRating);
    }
  }
  const facultyPerformance = [...facultyMap.values()]
    .map((f) => ({ faculty: f.faculty, course: f.course, responses: f.responses, avgRating: round(mean(f.ratings), 2), students: f.students }))
    .sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0));

  const batchAgg = new Map<
    string,
    { id: string; name: string; course: string; students: number; ratings: number[]; responses: number; expected: number; submitted: number }
  >();
  for (const s of allStudents) {
    if (!s.batch) continue;
    if (!batchAgg.has(s.batch.id)) {
      batchAgg.set(s.batch.id, {
        id: s.batch.id,
        name: s.batch.name,
        course: s.course?.code ?? "—",
        students: 0,
        ratings: [],
        responses: 0,
        expected: 0,
        submitted: 0,
      });
    }
    const b = batchAgg.get(s.batch.id)!;
    if (inScope(s)) {
      b.students += 1;
      b.expected += expectedByStudent.get(s.id) ?? 0;
    }
  }
  for (const sub of subsInRange) {
    const st = allStudents.find((x) => x.id === sub.studentId);
    const b = batchAgg.get(st?.batchId ?? "");
    if (b) {
      b.responses += 1;
      if (sub.averageRating !== null) b.ratings.push(sub.averageRating);
    }
  }
  for (const s of validAllTime) {
    const st = allStudents.find((x) => x.id === s.studentId);
    const b = batchAgg.get(st?.batchId ?? "");
    if (b) b.submitted += 1;
  }
  const batchComparison = [...batchAgg.values()]
    .filter((b) => b.students > 0)
    .map((b) => ({
      id: b.id,
      name: b.name,
      course: b.course,
      students: b.students,
      responses: b.responses,
      avgRating: round(mean(b.ratings), 2),
      participation: b.expected ? Math.min(1, b.submitted / b.expected) : 0,
    }))
    .sort((a, b) => b.participation - a.participation);

  /* ---------------------------- question analysis -------------------------- */

  const questionAnalysis = [...questionMap.values()]
    .map((q) => ({
      id: q.id,
      title: q.title,
      type: q.type,
      formTitle: q.formTitle,
      formId: q.formId,
      avg: round(mean(q.raw), 2),
      avgNormalized: round(mean(q.norm), 2),
      max: q.type === "STAR_RATING" ? q.maxRating ?? 5 : q.type === "NPS" ? 10 : q.scaleMax ?? 10,
      responses: q.raw.length,
      distribution: [...q.dist.entries()].sort((a, b) => a[0] - b[0]).map(([value, count]) => ({ value, count })),
    }))
    .sort((a, b) => b.responses - a.responses);

  /* ------------------------------ form table ------------------------------- */

  const allSubsByForm = new Map<string, Set<string>>();
  for (const s of validAllTime) {
    if (!allSubsByForm.has(s.formId)) allSubsByForm.set(s.formId, new Set());
    allSubsByForm.get(s.formId)!.add(s.studentId);
  }
  const draftByForm = new Map<string, number>();
  for (const d of drafts) draftByForm.set(d.formId, d._count._all);
  const rangeByForm = new Map<string, { ratings: number[]; count: number }>();
  for (const s of subsInRange) {
    if (!rangeByForm.has(s.formId)) rangeByForm.set(s.formId, { ratings: [], count: 0 });
    const r = rangeByForm.get(s.formId)!;
    r.count += 1;
    if (s.averageRating !== null) r.ratings.push(s.averageRating);
  }
  const formPerformance = forms
    .filter((f) => (formId ? f.id === formId : true))
    .filter((f) => {
      if (!courseId && !batchId) return true;
      return allStudents.some((s) => scopedIds.has(s.id) && matchesForm(s, f as FormTargetShape));
    })
    .map((f) => {
      const expected = expectedByForm.get(f.id) ?? 0;
      const submitted = allSubsByForm.get(f.id)?.size ?? 0;
      const rr = rangeByForm.get(f.id);
      return {
        id: f.id,
        title: f.title,
        status: f.status,
        expected,
        submitted,
        draft: draftByForm.get(f.id) ?? 0,
        avgRating: round(mean(rr?.ratings ?? []), 2),
        participation: expected ? Math.min(1, submitted / expected) : 0,
        deadline: f.deadline ? f.deadline.toISOString() : null,
        anonymous: f.isAnonymous,
      };
    })
    .sort((a, b) => b.submitted - a.submitted);

  /* -------------------------------- recent --------------------------------- */

  const recent = subsInRange.slice(0, 10).map((s) => ({
    id: s.id,
    studentName: s.form.isAnonymous ? "Anonymous student" : s.student.name,
    formTitle: s.form.title,
    submittedAt: (s.submittedAt as Date).toISOString(),
    avgRating: round(s.averageRating, 2),
    anonymous: s.form.isAnonymous,
    course: s.form.isAnonymous ? null : s.student.course?.code ?? null,
  }));

  const activeFormsCount = forms.filter((f) => {
    if (formId && f.id !== formId) return false;
    if (!isLive(f)) return false;
    return allStudents.some((s) => scopedIds.has(s.id) && matchesForm(s, f as FormTargetShape));
  }).length;

  return {
    range: { from: from.toISOString(), to: to.toISOString() },
    kpis: {
      totalStudents: scopedStudents.length,
      activeForms: activeFormsCount,
      totalResponses: subsInRange.length,
      avgRating: round(avgRating, 2),
      participationRate: expectedInScope ? Math.min(1, validAllTime.length / expectedInScope) : 0,
      pendingResponses,
      expectedResponses: expectedInScope,
      submittedAllTime: validAllTime.length,
      positiveRate: totalBuckets ? positive / totalBuckets : 0,
      neutralRate: totalBuckets ? neutral / totalBuckets : 0,
      negativeRate: totalBuckets ? negative / totalBuckets : 0,
      npsScore,
      promoters,
      passives,
      detractors,
      avgTimeSecs: mean(subsInRange.map((s) => s.timeSpentSecs).filter((v): v is number => typeof v === "number")),
      deltas: { responses: responseDelta, rating: ratingDelta },
    },
    trend,
    distribution,
    sentiment: { positive, neutral, negative },
    coursePerformance,
    batchComparison,
    facultyPerformance,
    questionAnalysis,
    formPerformance,
    recent,
  };
}

export { startOfDay, endOfDay };
export type { StudentFull };
