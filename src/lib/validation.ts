import { z } from "zod";
import { ApiError } from "./api";

export const optionalDate = (v: unknown): Date | null | undefined => {
  if (v === undefined) return undefined;
  if (v === null || v === "") return null;
  if (v instanceof Date) return v;
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) throw new ApiError("Invalid date value", 422);
  return d;
};

export function optionalDateField<T extends z.ZodRawShape>(shape: T) {
  return shape;
}

/* ---------------------------------- auth ---------------------------------- */

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(8, "New password must be at least 8 characters").max(100),
  })
  .refine((d) => d.currentPassword !== d.newPassword, { message: "New password must be different", path: ["newPassword"] });

/* ---------------------------------- forms --------------------------------- */

export const themeEnum = z.enum(["violet", "blue", "cyan", "emerald", "amber", "rose"]);

export const formMetaSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(160, "Title is too long"),
  description: z.string().trim().max(3000, "Description is too long").nullish(),
  targetType: z.enum(["ALL", "BATCH", "COURSE"]).optional(),
  batchIds: z.array(z.string().min(1)).max(200).optional(),
  courseIds: z.array(z.string().min(1)).max(200).optional(),
  isAnonymous: z.boolean().optional(),
  theme: themeEnum.optional(),
  estimatedMinutes: z.coerce.number().int().min(1).max(120).optional(),
  startAt: z.union([z.string(), z.null()]).optional(),
  deadline: z.union([z.string(), z.null()]).optional(),
  welcomeTitle: z.string().trim().max(160).nullish(),
  welcomeMessage: z.string().trim().max(1500).nullish(),
  thankYouTitle: z.string().trim().max(160).nullish(),
  thankYouMessage: z.string().trim().max(1500).nullish(),
});
export const formCreateSchema = formMetaSchema.refine((d) => d.targetType !== "BATCH" || (d.batchIds?.length ?? 0) > 0, {
  message: "Select at least one batch",
  path: ["batchIds"],
}).refine((d) => d.targetType !== "COURSE" || (d.courseIds?.length ?? 0) > 0, {
  message: "Select at least one course",
  path: ["courseIds"],
});
export const formUpdateSchema = formMetaSchema.partial();

export const formStatusSchema = z.object({
  status: z.enum(["DRAFT", "PUBLISHED", "CLOSED", "ARCHIVED"]),
});

export const QUESTION_TYPE_VALUES = [
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "DROPDOWN",
  "MULTIPLE_SELECT",
  "STAR_RATING",
  "NUMERIC_RATING",
  "LINEAR_SCALE",
  "NPS",
  "YES_NO",
  "TEXT",
  "LONG_TEXT",
  "SECTION",
] as const;

export const OPTION_BASED = ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "DROPDOWN", "MULTIPLE_SELECT"];
export const RATING_BASED = ["STAR_RATING", "NUMERIC_RATING", "LINEAR_SCALE", "NPS"];

export const logicSchema = z.object({
  questionId: z.string().min(1),
  operator: z.enum(["equals", "not_equals", "includes", "gt", "lt", "answered", "not_answered"]),
  value: z.union([z.string(), z.number(), z.boolean()]).optional(),
});

export const optionInputSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1, "Option label is required").max(200, "Option label is too long"),
});

export const questionInputSchema = z
  .object({
    type: z.enum(QUESTION_TYPE_VALUES),
    title: z.string().trim().min(1, "Question title is required").max(600, "Question title is too long"),
    description: z.string().trim().max(1500, "Description is too long").nullish(),
    required: z.boolean().optional(),
    maxRating: z.coerce.number().int().min(2).max(10).nullish(),
    scaleMin: z.coerce.number().int().min(0).max(10).nullish(),
    scaleMax: z.coerce.number().int().min(2).max(10).nullish(),
    minLabel: z.string().trim().max(80).nullish(),
    maxLabel: z.string().trim().max(80).nullish(),
    options: z.array(optionInputSchema).max(60).optional(),
    logic: logicSchema.nullish(),
  })
  .superRefine((q, ctx) => {
    if (OPTION_BASED.includes(q.type) && (!q.options || q.options.length < 1)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Add at least one answer option", path: ["options"] });
    }
    if (q.type === "LINEAR_SCALE") {
      const min = q.scaleMin ?? 1;
      const max = q.scaleMax ?? 5;
      if (max <= min) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Scale maximum must be greater than minimum", path: ["scaleMax"] });
      if (max - min > 10) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Scale range is too large", path: ["scaleMax"] });
    }
  });
export const questionUpdateSchema = questionInputSchema;

export const reorderSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
});

/* -------------------------------- students -------------------------------- */

export const studentCreateSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: emailSchema,
  rollNumber: z.string().trim().min(2, "Roll number is required").max(40),
  phone: z.string().trim().max(24).nullish(),
  courseId: z.string().nullish(),
  batchId: z.string().nullish(),
  password: z.string().min(6, "Password must be at least 6 characters").max(100).optional(),
  isActive: z.boolean().optional(),
});
export const studentUpdateSchema = studentCreateSchema.partial();

/* --------------------------------- courses -------------------------------- */

export const courseSchema = z.object({
  name: z.string().trim().min(2, "Course name is required").max(160),
  code: z.string().trim().min(2, "Course code is required").max(30),
  department: z.string().trim().max(120).nullish(),
  facultyName: z.string().trim().max(120).nullish(),
  description: z.string().trim().max(1500).nullish(),
  academicYearId: z.string().nullish(),
});
export const courseUpdateSchema = courseSchema.partial();

export const batchSchema = z.object({
  name: z.string().trim().min(2, "Batch name is required").max(120),
  code: z.string().trim().max(30).nullish(),
  year: z.coerce.number().int().min(2000).max(2100).nullish(),
  courseId: z.string().min(1, "Course is required"),
  academicYearId: z.string().nullish(),
});
export const batchUpdateSchema = batchSchema.partial();

const academicYearBase = z.object({
  name: z.string().trim().min(4, "Name is required (e.g. 2026-27)").max(20),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().min(1, "End date is required"),
  isActive: z.boolean().optional(),
});
export const academicYearSchema = academicYearBase.refine((d) => new Date(d.startDate) < new Date(d.endDate), {
  message: "End date must be after start date",
  path: ["endDate"],
});
export const academicYearUpdateSchema = academicYearBase.partial();

/* ------------------------------- notifications ----------------------------- */

export const composeNotificationSchema = z.object({
  title: z.string().trim().min(3, "Title is required").max(140),
  message: z.string().trim().min(3, "Message is required").max(1200),
  audience: z.enum(["ALL", "COURSE", "BATCH"]),
  courseId: z.string().optional(),
  batchId: z.string().optional(),
  type: z.enum(["ANNOUNCEMENT", "DEADLINE", "FORM", "SYSTEM"]).optional(),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(120),
  email: emailSchema,
  subject: z.string().trim().min(3, "Subject is required").max(160),
  message: z.string().trim().min(10, "Message should be at least 10 characters").max(3000),
});

/* ------------------------------ admin settings ----------------------------- */

export const adminProfileSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: emailSchema,
});

export const studentProfileSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  phone: z.string().trim().max(24).nullish(),
});

/* ------------------------------ student answers ---------------------------- */

export const answerInputSchema = z.object({
  questionId: z.string().min(1),
  textValue: z.string().max(5000).nullish(),
  numberValue: z.coerce.number().nullish(),
  optionId: z.string().nullish(),
  optionIds: z.array(z.string()).max(60).optional(),
});

export const saveAnswersSchema = z.object({
  answers: z.array(answerInputSchema).max(200),
});

export const submitSchema = z.object({
  timeSpentSecs: z.coerce.number().int().min(0).max(86400).optional(),
  answers: z.array(answerInputSchema).max(200).optional(),
});
