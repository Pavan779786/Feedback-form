import type { LogicRule } from "./logic";
import type { QuestionTypeKey } from "./constants";

export type OptionDTO = { id: string; label: string; order: number };

export type QuestionDTO = {
  id: string;
  type: QuestionTypeKey;
  title: string;
  description: string | null;
  required: boolean;
  order: number;
  maxRating: number | null;
  scaleMin: number | null;
  scaleMax: number | null;
  minLabel: string | null;
  maxLabel: string | null;
  logic: LogicRule | null;
  options: OptionDTO[];
};

export type FormDTO = {
  id: string;
  title: string;
  description: string | null;
  status: "DRAFT" | "PUBLISHED" | "CLOSED" | "ARCHIVED";
  targetType: "ALL" | "BATCH" | "COURSE";
  isAnonymous: boolean;
  theme: string;
  estimatedMinutes: number;
  startAt: string | null;
  deadline: string | null;
  publishedAt: string | null;
  welcomeTitle: string | null;
  welcomeMessage: string | null;
  thankYouTitle: string | null;
  thankYouMessage: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
  batchIds: string[];
  courseIds: string[];
  questions: QuestionDTO[];
};

export type FormStats = {
  expected: number;
  submitted: number;
  drafts: number;
  participation: number;
  avgRating: number | null;
};

export type FormListItem = FormDTO & { stats: FormStats };

export type StudentListItem = {
  id: string;
  name: string;
  email: string;
  rollNumber: string;
  phone: string | null;
  isActive: boolean;
  courseId: string | null;
  batchId: string | null;
  courseName: string | null;
  courseCode: string | null;
  batchName: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  submissions: number;
  pending: number;
  avgRating: number | null;
};

export type ResponseRow = {
  id: string;
  formId: string;
  formTitle: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  courseCode: string | null;
  batchName: string | null;
  anonymous: boolean;
  status: "IN_PROGRESS" | "SUBMITTED";
  submittedAt: string | null;
  startedAt: string;
  lastSavedAt: string;
  averageRating: number | null;
  timeSpentSecs: number | null;
  answersCount: number;
};

export type ResponseDetail = ResponseRow & {
  answers: {
    questionId: string;
    questionTitle: string;
    questionType: string;
    answerText: string;
    numericValue: number | null;
  }[];
};
