/**
 * PAVAN POLAKA — Student Feedback Management System
 * Database seed: creates realistic academic data, forms, submissions (with
 * computed answers) and activity. All analytics in the app are derived from
 * these actual database records.
 */
import "dotenv/config";
import {
  PrismaClient,
  Prisma,
  QuestionType,
  FormStatus,
  TargetType,
  SubmissionStatus,
  NotificationType,
  ActorType,
  AdminRole,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { evaluateLogic, parseLogic, type AnswerValue } from "../src/lib/logic";

const prisma = new PrismaClient();

/* ------------------------------- utilities -------------------------------- */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261216);
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const daysAgo = (d: number) => new Date(Date.now() - d * 86400000);
const daysFromNow = (d: number) => new Date(Date.now() + d * 86400000);
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600000);

function weightedIndex(weights: number[]) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

type Mood = "great" | "good" | "mixed";
const MOOD_WEIGHTS: Record<Mood, number[]> = {
  // index 0 => 1 star ... index 4 => 5 stars
  great: [0.01, 0.03, 0.1, 0.3, 0.56],
  good: [0.03, 0.06, 0.16, 0.34, 0.41],
  mixed: [0.07, 0.11, 0.24, 0.32, 0.26],
};

/* -------------------------------- definitions ------------------------------ */

const COURSES = [
  { name: "B.Tech Computer Science", code: "CSE-301", short: "CS", department: "Computer Science & Engineering", facultyName: "Dr. Ananya Rao", description: "Algorithms, systems, AI/ML and software engineering." },
  { name: "B.Tech Information Technology", code: "IT-302", short: "IT", department: "Information Technology", facultyName: "Prof. Vikram Mehta", description: "Networks, cloud, cybersecurity and full-stack development." },
  { name: "B.Tech Electronics & Communication", code: "ECE-303", short: "EC", department: "Electronics & Communication", facultyName: "Dr. Sneha Kulkarni", description: "VLSI, embedded systems, signal processing and IoT." },
  { name: "B.Sc. Data Science", code: "DS-201", short: "DS", department: "Data Science", facultyName: "Dr. Kavya Nair", description: "Statistics, machine learning and data engineering." },
  { name: "Bachelor of Business Administration", code: "BBA-101", short: "BB", department: "School of Management", facultyName: "Prof. Rohan Desai", description: "Management, finance, marketing and entrepreneurship." },
  { name: "Master of Business Administration", code: "MBA-501", short: "MB", department: "School of Management", facultyName: "Prof. Arjun Reddy", description: "Strategy, analytics, leadership and consulting." },
];

const FIRST = ["Aarav", "Ananya", "Vivaan", "Diya", "Aditya", "Ishita", "Arjun", "Saanvi", "Reyansh", "Myra", "Krishna", "Anika", "Ishaan", "Navya", "Rohan", "Pari", "Kabir", "Riya", "Aryan", "Sara", "Dhruv", "Aadhya", "Advik", "Nitya", "Rudra", "Kiara", "Yuvan", "Aarohi", "Shaurya", "Meera", "Atharv", "Zoya", "Siddharth", "Tanvi", "Neel", "Prisha", "Veer", "Ira", "Dev", "Anvi", "Om", "Mahika", "Yash", "Naina", "Kunal", "Tara", "Manav", "Isha"];
const LAST = ["Sharma", "Verma", "Reddy", "Nair", "Patel", "Iyer", "Gupta", "Menon", "Rao", "Desai", "Joshi", "Kulkarni", "Mehta", "Shah", "Bose", "Chopra", "Malhotra", "Kapoor", "Sinha", "Pillai", "Agarwal", "Mishra", "Bhat", "Shetty", "Naidu", "Banerjee", "Ghosh", "Dutta", "Khan", "Saxena"];

type QSeed = {
  key?: string;
  type: QuestionType;
  title: string;
  description?: string;
  required?: boolean;
  options?: string[];
  maxRating?: number;
  scaleMin?: number;
  scaleMax?: number;
  minLabel?: string;
  maxLabel?: string;
  logic?: { key: string; operator: "equals" | "not_equals" | "includes" | "gt" | "lt"; value?: string | number | boolean };
  mood?: Mood;
  texts?: string[];
};

type FormSeed = {
  key: string;
  title: string;
  description: string;
  status: FormStatus;
  targetType: TargetType;
  theme: string;
  estimatedMinutes: number;
  anonymous?: boolean;
  startAt?: Date;
  deadline?: Date;
  publishedAt?: Date;
  welcomeTitle?: string;
  welcomeMessage?: string;
  thankYouTitle?: string;
  thankYouMessage?: string;
  batchFilter?: (b: { name: string; courseCode: string }) => boolean;
  courseCodes?: string[];
  mood: Mood;
  questions: QSeed[];
  submittedWindow?: [number, number]; // days ago range
  submittedRate?: number;
  draftCount?: number;
};

const FORM_SEEDS: FormSeed[] = [
  {
    key: "A",
    title: "Semester 1 Mid-Term Teaching Feedback",
    description: "Share your honest experience of teaching quality, pace and coursework in the first half of the semester.",
    status: FormStatus.PUBLISHED,
    targetType: TargetType.BATCH,
    theme: "violet",
    estimatedMinutes: 6,
    startAt: daysAgo(6),
    deadline: daysFromNow(5),
    publishedAt: daysAgo(6),
    batchFilter: (b) => b.courseCode === "CSE-301",
    welcomeTitle: "Let's shape better classrooms together",
    welcomeMessage: "Your responses help faculty refine how Data Structures & Algorithms is taught. It takes about 6 minutes.",
    thankYouTitle: "Thank you for shaping your classroom",
    thankYouMessage: "Your feedback goes directly to the faculty and the academic committee.",
    mood: "good",
    submittedWindow: [0.2, 5.6],
    submittedRate: 0.67,
    draftCount: 1,
    questions: [
      { key: "a1", type: QuestionType.STAR_RATING, title: "How engaging were the classroom sessions in Data Structures & Algorithms?", description: "Think about lectures, live coding and problem-solving sessions.", maxRating: 5 },
      { key: "a2", type: QuestionType.STAR_RATING, title: "How clearly did the faculty explain complex concepts?", description: "Clarity of explanations, examples and doubt resolution.", maxRating: 5, mood: "great" },
      { key: "a3", type: QuestionType.SINGLE_CHOICE, title: "How well did the faculty pace the syllabus?", options: ["Too slow", "Slightly slow", "Just right", "Slightly fast", "Too fast"] },
      { key: "a4", type: QuestionType.MULTIPLE_CHOICE, title: "Which teaching methods helped you learn best?", description: "Select all that apply.", options: ["Live coding demos", "Whiteboard explanations", "Real-world case studies", "Group problem solving", "Recorded lectures", "Practice assignments"] },
      { key: "a5", type: QuestionType.LINEAR_SCALE, title: "How challenging was the coursework?", scaleMin: 1, scaleMax: 5, minLabel: "Too easy", maxLabel: "Too hard", mood: "mixed" },
      { key: "a6", type: QuestionType.YES_NO, title: "Would you recommend this teaching style to your juniors?" },
      { key: "a7", type: QuestionType.NPS, title: "How likely are you to recommend this course to a friend?", description: "0 = not at all likely, 10 = extremely likely.", minLabel: "Not likely", maxLabel: "Extremely likely" },
      { key: "a8", type: QuestionType.LONG_TEXT, title: "What is one thing the faculty could do to improve the learning experience?", required: false, texts: [
        "More live coding examples before starting new topics would make concepts stick better.",
        "Share lecture slides and annotated notes ahead of each class.",
        "A short recap quiz at the start of every week would help revise the previous topics.",
        "Dedicated doubt-clearing sessions before internal exams would be really helpful.",
        "More real-world problem sets instead of textbook-only exercises.",
        "Slower pace on recursion and dynamic programming; I often fall behind there.",
      ] },
    ],
  },
  {
    key: "B",
    title: "Faculty & Course Experience Survey 2026",
    description: "An institute-wide, anonymous survey on teaching quality, learning resources and overall course experience.",
    status: FormStatus.PUBLISHED,
    targetType: TargetType.ALL,
    theme: "blue",
    estimatedMinutes: 7,
    anonymous: true,
    startAt: daysAgo(12),
    deadline: daysFromNow(10),
    publishedAt: daysAgo(12),
    welcomeTitle: "Your voice, completely anonymous",
    welcomeMessage: "This survey is anonymous — faculty and administrators only see aggregated results. Please be candid.",
    thankYouTitle: "Your voice matters",
    thankYouMessage: "Aggregated insights from this survey are shared with faculty and the academic council.",
    mood: "good",
    submittedWindow: [0.1, 11.5],
    submittedRate: 0.84,
    draftCount: 3,
    questions: [
      { key: "b1", type: QuestionType.STAR_RATING, title: "Overall, how satisfied are you with your course experience this semester?", maxRating: 5, mood: "good" },
      { key: "b2", type: QuestionType.STAR_RATING, title: "How would you rate the quality of lectures and study materials?", maxRating: 5 },
      { key: "b3", type: QuestionType.STAR_RATING, title: "How approachable and supportive are your faculty members?", maxRating: 5, mood: "great" },
      { key: "b4", type: QuestionType.NUMERIC_RATING, title: "Rate the availability of labs, library and learning resources", scaleMin: 1, scaleMax: 10, mood: "mixed" },
      { key: "b5", type: QuestionType.DROPDOWN, title: "How many hours per week do you spend on self-study?", options: ["Less than 2 hours", "2–5 hours", "6–10 hours", "11–15 hours", "More than 15 hours"] },
      { key: "b6", type: QuestionType.MULTIPLE_SELECT, title: "Which areas do you think need the most improvement?", description: "Choose up to three areas.", options: ["Lecture pace", "Lab infrastructure", "Assignment quality", "Exam pattern", "Digital resources", "Industry exposure"] },
      { key: "b7", type: QuestionType.NPS, title: "How likely are you to recommend this institution to a prospective student?", minLabel: "Not likely", maxLabel: "Extremely likely" },
      { key: "b8", type: QuestionType.LONG_TEXT, title: "Share one suggestion to make learning at our institution better.", required: false, texts: [
        "More industry guest lectures and live projects would bridge theory and practice.",
        "Upgrade the lab systems and extend lab hours during exam weeks.",
        "Publish the evaluation rubrics earlier so students can plan better.",
        "Offer elective tracks in emerging areas like cloud security and generative AI.",
        "Reduce the number of assignments per week but make them more meaningful.",
        "Record lectures so students who miss class can catch up.",
      ] },
    ],
  },
  {
    key: "C",
    title: "Lab & Infrastructure Feedback",
    description: "Help us improve laboratory facilities, campus infrastructure and learning spaces across the institute.",
    status: FormStatus.PUBLISHED,
    targetType: TargetType.COURSE,
    theme: "cyan",
    estimatedMinutes: 4,
    startAt: daysAgo(4),
    deadline: daysFromNow(2),
    publishedAt: daysAgo(4),
    courseCodes: ["IT-302", "ECE-303"],
    welcomeTitle: "Labs, libraries & learning spaces",
    welcomeMessage: "Tell us what's working and what needs attention in our campus facilities.",
    mood: "mixed",
    submittedWindow: [0.05, 3.6],
    submittedRate: 0.72,
    draftCount: 1,
    questions: [
      { key: "c1", type: QuestionType.STAR_RATING, title: "How satisfied are you with the laboratory equipment and facilities?", maxRating: 5, mood: "mixed" },
      { key: "c2", type: QuestionType.YES_NO, title: "Were the lab sessions well organised and supervised?" },
      { key: "c3", type: QuestionType.LINEAR_SCALE, title: "Rate the cleanliness and maintenance of lab spaces", scaleMin: 1, scaleMax: 5, minLabel: "Poor", maxLabel: "Excellent", mood: "mixed" },
      { key: "c4", type: QuestionType.SINGLE_CHOICE, title: "How often are lab manuals provided before the session?", options: ["Always", "Most of the time", "Sometimes", "Rarely", "Never"] },
      { key: "c5", type: QuestionType.MULTIPLE_CHOICE, title: "Which campus facilities do you use most often?", options: ["Library", "Computer labs", "Sports complex", "Cafeteria", "Study rooms", "Transport"] },
      { key: "c6", type: QuestionType.TEXT, title: "Any specific facility that needs urgent attention?", required: false, texts: ["Wi-Fi in Block C drops frequently.", "More power sockets in the electronics lab.", "The library reading room needs better lighting.", "Additional printers near the student lounge.", "Lab systems in B-204 are quite slow."] },
    ],
  },
  {
    key: "D",
    title: "Semester 1 Experience Survey",
    description: "End-of-semester reflections on course organisation, communication and overall academic experience.",
    status: FormStatus.CLOSED,
    targetType: TargetType.ALL,
    theme: "emerald",
    estimatedMinutes: 5,
    startAt: daysAgo(46),
    publishedAt: daysAgo(46),
    deadline: daysAgo(18),
    thankYouTitle: "Semester wrapped!",
    thankYouMessage: "Thank you for helping us make the next semester even better.",
    mood: "good",
    submittedWindow: [34, 45.5],
    submittedRate: 0.9,
    draftCount: 0,
    questions: [
      { key: "d1", type: QuestionType.STAR_RATING, title: "How was your overall experience in Semester 1?", maxRating: 5, mood: "great" },
      { key: "d2", type: QuestionType.STAR_RATING, title: "How well were the courses organised and scheduled?", maxRating: 5 },
      { key: "d3", type: QuestionType.STAR_RATING, title: "How would you rate communication from faculty and administration?", maxRating: 5, mood: "good" },
      { key: "d4", type: QuestionType.SINGLE_CHOICE, title: "Did you receive your timetable and syllabus on time?", options: ["Yes, fully", "Mostly", "Partially", "No"], mood: "good" },
      { key: "d5", type: QuestionType.NPS, title: "How likely are you to recommend these courses to a peer?", minLabel: "Not likely", maxLabel: "Extremely likely" },
      { key: "d6", type: QuestionType.LONG_TEXT, title: "What went well this semester?", required: false, texts: [
        "The faculty were approachable and the tutorial sessions were very useful.",
        "Good balance between theory and lab work.",
        "The library resources and digital journals were excellent.",
        "Peer study groups and coding club sessions were great.",
        "The syllabus was completed on time and assessments were fair.",
      ] },
    ],
  },
  {
    key: "E",
    title: "Library & Digital Resources Pulse",
    description: "A quick pulse check on library resources, digital access and campus connectivity.",
    status: FormStatus.CLOSED,
    targetType: TargetType.ALL,
    theme: "amber",
    estimatedMinutes: 3,
    startAt: daysAgo(64),
    publishedAt: daysAgo(64),
    deadline: daysAgo(40),
    mood: "mixed",
    submittedWindow: [48, 60],
    submittedRate: 0.82,
    draftCount: 0,
    questions: [
      { key: "e1", type: QuestionType.STAR_RATING, title: "How useful is the digital library for your coursework?", maxRating: 5, mood: "good" },
      { key: "e2", type: QuestionType.NUMERIC_RATING, title: "Rate the speed and reliability of campus Wi-Fi", scaleMin: 1, scaleMax: 10, mood: "mixed" },
      { key: "e3", type: QuestionType.YES_NO, title: "Were you able to find the reference books you needed?" },
      { key: "e4", type: QuestionType.SINGLE_CHOICE, title: "How often do you use the library portal?", options: ["Daily", "Weekly", "Monthly", "Rarely", "Never"] },
      { key: "e5", type: QuestionType.LONG_TEXT, title: "What resources should the library add next?", required: false, texts: [
        "More e-books on cloud computing and system design.",
        "Access to IEEE and ACM journals off-campus.",
        "A bigger collection of competitive exam material.",
        "More quiet study pods and group discussion rooms.",
        "Subscription to online course platforms like Coursera.",
      ] },
    ],
  },
  {
    key: "F",
    title: "Semester End Feedback — Data Science",
    description: "End-of-semester feedback for the B.Sc. Data Science programme. Draft — ready for review before publishing.",
    status: FormStatus.DRAFT,
    targetType: TargetType.COURSE,
    theme: "rose",
    estimatedMinutes: 8,
    startAt: daysAgo(1),
    deadline: daysFromNow(15),
    courseCodes: ["DS-201"],
    mood: "good",
    questions: [
      { type: QuestionType.SECTION, title: "Welcome, Data Science scholars", description: "Your feedback on the programme, faculty and learning resources helps us improve every semester. This form takes about 8 minutes." },
      { key: "f1", type: QuestionType.STAR_RATING, title: "How would you rate the overall learning experience in the Data Science programme?", maxRating: 5 },
      { key: "f2", type: QuestionType.SINGLE_CHOICE, title: "Which specialisation track are you most interested in?", options: ["Machine Learning", "Data Engineering", "Business Analytics", "Computer Vision", "Natural Language Processing"] },
      { key: "f3", type: QuestionType.MULTIPLE_SELECT, title: "Which tools have you used in your coursework?", options: ["Python", "R", "SQL", "Tableau", "Power BI", "Spark", "TensorFlow", "Excel"] },
      { key: "f4", type: QuestionType.NUMERIC_RATING, title: "Rate your confidence in building end-to-end data pipelines", scaleMin: 1, scaleMax: 10 },
      { key: "f5", type: QuestionType.YES_NO, title: "Would you like more industry-mentor sessions?" },
      { key: "f6", type: QuestionType.TEXT, title: "What industry problem would you like to work on in a mentor session?", required: false, logic: { key: "f5", operator: "equals", value: "YES" } },
      { type: QuestionType.SECTION, title: "Course quality & faculty", description: "A few questions about teaching, assignments and assessment." },
      { key: "f7", type: QuestionType.STAR_RATING, title: "How clearly did the faculty explain statistical and machine learning concepts?", maxRating: 5 },
      { key: "f8", type: QuestionType.LINEAR_SCALE, title: "How challenging were the assignments?", scaleMin: 1, scaleMax: 5, minLabel: "Very easy", maxLabel: "Very hard" },
      { key: "f9", type: QuestionType.DROPDOWN, title: "How many hours do you study per week outside class?", options: ["Less than 3 hours", "3–6 hours", "7–10 hours", "11–15 hours", "More than 15 hours"] },
      { key: "f10", type: QuestionType.NPS, title: "How likely are you to recommend this programme to a friend?", minLabel: "Not likely", maxLabel: "Extremely likely" },
      { key: "f11", type: QuestionType.LONG_TEXT, title: "What is the one change that would improve the programme the most?", required: false },
    ],
  },
  {
    key: "G",
    title: "Industry Readiness Workshop Feedback",
    description: "Feedback for the upcoming two-day Industry Readiness Workshop. Opens automatically on the start date.",
    status: FormStatus.PUBLISHED,
    targetType: TargetType.ALL,
    theme: "violet",
    estimatedMinutes: 3,
    startAt: daysFromNow(3),
    deadline: daysFromNow(17),
    publishedAt: new Date(),
    mood: "good",
    questions: [
      { type: QuestionType.STAR_RATING, title: "How useful was the workshop for your career preparation?", maxRating: 5 },
      { type: QuestionType.SINGLE_CHOICE, title: "Which session was the most valuable?", options: ["Resume & LinkedIn clinic", "Mock interviews", "Aptitude bootcamp", "Communication lab", "Industry panel"] },
      { type: QuestionType.YES_NO, title: "Would you attend an advanced follow-up workshop?" },
      { type: QuestionType.LONG_TEXT, title: "What should we add to the next workshop?", required: false },
    ],
  },
  {
    key: "H",
    title: "Campus Life & Wellbeing Check-in",
    description: "A short, friendly check-in on how you're settling into campus life this semester.",
    status: FormStatus.PUBLISHED,
    targetType: TargetType.ALL,
    theme: "rose",
    estimatedMinutes: 3,
    startAt: hoursAgo(20),
    deadline: daysFromNow(14),
    publishedAt: hoursAgo(20),
    welcomeTitle: "How are you doing this semester?",
    welcomeMessage: "Three quick questions about campus life and wellbeing. Your answers help us build a more supportive campus.",
    thankYouTitle: "Thanks for checking in",
    thankYouMessage: "Take care of yourself — support resources are available at the Student Welfare Office.",
    mood: "good",
    submittedWindow: [0.02, 0.82],
    submittedRate: 0.36,
    draftCount: 2,
    questions: [
      { key: "h1", type: QuestionType.STAR_RATING, title: "How connected do you feel to the campus community?", maxRating: 5, mood: "good" },
      { key: "h2", type: QuestionType.SINGLE_CHOICE, title: "How would you rate your current workload balance?", options: ["Very heavy", "Heavy", "Balanced", "Light", "Very light"], mood: "good" },
      { key: "h3", type: QuestionType.YES_NO, title: "Do you know where to seek support if you feel overwhelmed?" },
      { key: "h4", type: QuestionType.LONG_TEXT, title: "What would make campus life more welcoming for students?", required: false, texts: [
        "More informal mixers between batches and departments.",
        "A dedicated quiet space for students during free periods.",
        "Better awareness about counselling and wellbeing services.",
        "Weekend sports and hobby clubs.",
        "Longer cafeteria hours during exams.",
      ] },
    ],
  },
];

/* ------------------------------- rating math ------------------------------- */

function maxOf(q: QuestionType, s: QSeed) {
  if (q === "STAR_RATING") return s.maxRating ?? 5;
  if (q === "NPS") return 10;
  if (q === "LINEAR_SCALE") return s.scaleMax ?? 5;
  if (q === "NUMERIC_RATING") return s.scaleMax ?? 10;
  return 5;
}

function normalize(type: QuestionType, value: number, s: QSeed) {
  if (type === "STAR_RATING") return (value / (s.maxRating ?? 5)) * 5;
  if (type === "NPS") return (value / 10) * 5;
  if (type === "NUMERIC_RATING") return (value / (s.scaleMax ?? 10)) * 5;
  if (type === "LINEAR_SCALE") return ((value - 1) / Math.max(1, (s.scaleMax ?? 5) - 1)) * 5;
  return value;
}

const RATING_TYPES = new Set<QuestionType>(["STAR_RATING", "NUMERIC_RATING", "LINEAR_SCALE", "NPS"]);

type DbQuestion = Prisma.FeedbackQuestionGetPayload<{ include: { options: true } }>;
type GeneratedAnswer = { questionId: string; textValue?: string | null; numberValue?: number | null; optionId?: string | null; optionIds?: string[] };

function generateAnswers(questions: DbQuestion[], seedByKey: Map<string, QSeed>, formMood: Mood, partial?: number) {
  const ordered = questions.slice(0, partial ?? questions.length);
  const state = new Map<string, AnswerValue>();
  const answers: GeneratedAnswer[] = [];
  const normalized: number[] = [];

  for (const q of ordered) {
    const seed = seedByKey.get(q.id) ?? { type: q.type, title: q.title };
    const rule = parseLogic(q.logic);
    if (rule) {
      const target = questions.find((x) => x.id === rule.questionId);
      const ok = target ? evaluateLogic(rule, { id: target.id, type: target.type, options: target.options }, state.get(rule.questionId)) : true;
      if (!ok) continue;
    }
    if (q.type === "SECTION") continue;

    const weights = MOOD_WEIGHTS[seed.mood ?? formMood];

    if (RATING_TYPES.has(q.type)) {
      const bucket = weightedIndex(weights) + 1; // 1..5 normalized
      let value: number;
      if (q.type === "STAR_RATING") value = bucket;
      else if (q.type === "NPS") value = Math.max(0, Math.min(10, Math.round((bucket / 5) * 10) + (rand() < 0.22 ? -1 : rand() < 0.18 ? 1 : 0)));
      else if (q.type === "NUMERIC_RATING") value = Math.max(1, Math.min(10, Math.round((bucket / 5) * 10) + (rand() < 0.25 ? -1 : 0)));
      else value = Math.max(1, Math.min(seed.scaleMax ?? 5, bucket + (rand() < 0.15 ? 1 : rand() < 0.12 ? -1 : 0)));
      state.set(q.id, { numberValue: value });
      answers.push({ questionId: q.id, numberValue: value });
      normalized.push(normalize(q.type, value, seed));
      continue;
    }

    if (q.type === "YES_NO") {
      const yes = rand() < 0.58 + (bucketFromWeights(weights) / 10);
      const v = yes ? "YES" : "NO";
      state.set(q.id, { textValue: v });
      answers.push({ questionId: q.id, textValue: v });
      continue;
    }

    if (q.type === "SINGLE_CHOICE" || q.type === "DROPDOWN") {
      const opts = q.options.slice().sort((a, b) => a.order - b.order);
      if (!opts.length) continue;
      const idx = weightedIndex(choiceWeights(opts.length, q.type));
      const opt = opts[Math.min(idx, opts.length - 1)];
      state.set(q.id, { optionId: opt.id });
      answers.push({ questionId: q.id, optionId: opt.id });
      continue;
    }

    if (q.type === "MULTIPLE_CHOICE" || q.type === "MULTIPLE_SELECT") {
      const opts = q.options.slice().sort((a, b) => a.order - b.order);
      if (!opts.length) continue;
      const chosen: string[] = [];
      const cap = q.type === "MULTIPLE_SELECT" ? 3 : 4;
      opts.forEach((o, i) => {
        const p = Math.max(0.06, 0.52 - i * 0.085);
        if (chosen.length < cap && rand() < p) chosen.push(o.id);
      });
      if (!chosen.length) chosen.push(opts[0].id);
      state.set(q.id, { optionIds: chosen });
      answers.push({ questionId: q.id, optionIds: chosen });
      continue;
    }

    if (q.type === "TEXT" || q.type === "LONG_TEXT") {
      const pool = seed.texts ?? [];
      const skip = !q.required && rand() < 0.22;
      if (skip || !pool.length) continue;
      const v = pick(pool);
      state.set(q.id, { textValue: v });
      answers.push({ questionId: q.id, textValue: v });
    }
  }

  const avg = normalized.length ? normalized.reduce((a, b) => a + b, 0) / normalized.length : null;
  return { answers, avg };
}

function bucketFromWeights(weights: number[]) {
  return (weightedIndex(weights) + 1) * 1.4;
}

function choiceWeights(n: number, type: QuestionType) {
  if (type === "DROPDOWN") {
    const base = [0.34, 0.27, 0.19, 0.12, 0.08];
    return Array.from({ length: n }, (_, i) => base[Math.min(i, base.length - 1)]);
  }
  if (n === 5) return [0.1, 0.15, 0.33, 0.25, 0.17];
  if (n === 4) return [0.34, 0.3, 0.22, 0.14];
  if (n === 3) return [0.44, 0.34, 0.22];
  if (n === 2) return [0.6, 0.4];
  const base = [0.4, 0.25, 0.15, 0.1, 0.06, 0.04];
  return Array.from({ length: n }, (_, i) => base[Math.min(i, base.length - 1)]);
}

/* ---------------------------------- main ----------------------------------- */

async function main() {
  const force = process.argv.includes("--force");
  const existingAdmins = await prisma.admin.count();
  if (existingAdmins > 0 && !force) {
    console.log("→ Database already initialised — skipping seed (run `npm run db:seed:force` to reset it).");
    return;
  }

  console.log("→ Resetting database…");
  await prisma.feedbackAnswer.deleteMany();
  await prisma.feedbackSubmission.deleteMany();
  await prisma.questionOption.deleteMany();
  await prisma.feedbackQuestion.deleteMany();
  await prisma.formBatch.deleteMany();
  await prisma.formCourse.deleteMany();
  await prisma.feedbackForm.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.contactMessage.deleteMany();
  await prisma.student.deleteMany();
  await prisma.batch.deleteMany();
  await prisma.course.deleteMany();
  await prisma.academicYear.deleteMany();
  await prisma.admin.deleteMany();

  const now = new Date();
  const logPending: Prisma.ActivityLogCreateManyInput[] = [];
  const adminPass = await bcrypt.hash("Admin@123", 10);
  const studentPass = await bcrypt.hash("Student@123", 10);

  /* admins */
  const admin = await prisma.admin.create({
    data: { name: "Pavan Polaka", email: "admin@pavanpolaka.com", passwordHash: adminPass, role: AdminRole.SUPER_ADMIN },
  });
  await prisma.admin.create({
    data: { name: "Priya Sharma", email: "priya@pavanpolaka.com", passwordHash: adminPass, role: AdminRole.ADMIN },
  });

  /* academic years */
  const ayOld = await prisma.academicYear.create({
    data: { name: "2025-26", startDate: new Date("2025-08-01"), endDate: new Date("2026-06-30"), isActive: false },
  });
  const ay = await prisma.academicYear.create({
    data: { name: "2026-27", startDate: new Date("2026-08-01"), endDate: new Date("2027-06-30"), isActive: true },
  });

  /* courses + batches */
  const courseRows: { id: string; code: string; short: string; name: string }[] = [];
  for (const c of COURSES) {
    const row = await prisma.course.create({
      data: {
        name: c.name,
        code: c.code,
        department: c.department,
        facultyName: c.facultyName,
        description: c.description,
        academicYearId: ay.id,
      },
    });
    courseRows.push({ id: row.id, code: row.code, short: c.short, name: row.name });
  }

  const batchRows: { id: string; name: string; courseCode: string; courseId: string; idx: number }[] = [];
  let batchIdx = 0;
  for (const c of courseRows) {
    for (const section of ["A", "B"]) {
      const name = `${c.code.split("-")[0]} 2026 · Section ${section}`;
      const row = await prisma.batch.create({
        data: { name, code: `${c.short}-${section}-26`, year: 2026, courseId: c.id, academicYearId: ay.id },
      });
      batchRows.push({ id: row.id, name: row.name, courseCode: c.code, courseId: c.id, idx: batchIdx++ });
    }
  }
  // one historical batch from last year for visual richness
  await prisma.batch.create({
    data: { name: "CSE 2025 · Section A", code: "CS-A-25", year: 2025, courseId: courseRows[0].id, academicYearId: ayOld.id },
  });

  /* students: 72 (12 per course) */
  const students: { id: string; name: string; email: string; rollNumber: string; courseId: string; batchId: string; courseCode: string }[] = [];
  let firstIdx = 0;
  for (let ci = 0; ci < courseRows.length; ci++) {
    const c = courseRows[ci];
    const cBatches = batchRows.filter((b) => b.courseId === c.id);
    for (let k = 0; k < 12; k++) {
      const isDemo = ci === 0 && k === 0;
      const first = FIRST[(firstIdx * 7 + ci * 5) % FIRST.length];
      const last = LAST[(firstIdx * 11 + ci * 3) % LAST.length];
      const name = isDemo ? "Aarav Sharma" : `${first} ${last}`;
      const roll = isDemo ? "PP26CS001" : `PP26${c.short}${String(k + 1).padStart(3, "0")}`;
      const email = isDemo ? "student@pavanpolaka.com" : `${first.toLowerCase()}.${last.toLowerCase()}${ci + 1}${String(k + 1).padStart(2, "0")}@student.pavanpolaka.com`;
      const batch = cBatches[k % 2];
      const s = await prisma.student.create({
        data: {
          name,
          email,
          rollNumber: roll,
          passwordHash: studentPass,
          phone: `+91 9${String(800000000 + firstIdx * 137).slice(0, 9)}`,
          courseId: c.id,
          batchId: batch.id,
          isActive: true,
          createdAt: daysAgo(64 - Math.floor(rand() * 5)),
        },
      });
      students.push({ id: s.id, name: s.name, email: s.email, rollNumber: roll, courseId: c.id, batchId: batch.id, courseCode: c.code });
      firstIdx++;
    }
  }
  const demo = students[0];

  /* forms */
  const formRecords: Record<string, { id: string; title: string; deadline: Date | null; questions: DbQuestion[] }> = {};
  for (const def of FORM_SEEDS) {
    const form = await prisma.feedbackForm.create({
      data: {
        title: def.title,
        description: def.description,
        status: def.status,
        targetType: def.targetType,
        isAnonymous: def.anonymous ?? false,
        theme: def.theme,
        estimatedMinutes: def.estimatedMinutes,
        startAt: def.startAt ?? null,
        deadline: def.deadline ?? null,
        publishedAt: def.publishedAt ?? null,
        welcomeTitle: def.welcomeTitle ?? null,
        welcomeMessage: def.welcomeMessage ?? null,
        thankYouTitle: def.thankYouTitle ?? null,
        thankYouMessage: def.thankYouMessage ?? null,
        createdById: admin.id,
        createdAt: def.publishedAt ?? def.startAt ?? daysAgo(3),
      },
    });

    if (def.targetType === "BATCH" && def.batchFilter) {
      const ids = batchRows.filter((b) => def.batchFilter!({ name: b.name, courseCode: b.courseCode })).map((b) => b.id);
      await prisma.formBatch.createMany({ data: ids.map((batchId) => ({ formId: form.id, batchId })) });
    }
    if (def.targetType === "COURSE" && def.courseCodes) {
      const ids = courseRows.filter((c) => def.courseCodes!.includes(c.code)).map((c) => c.id);
      await prisma.formCourse.createMany({ data: ids.map((courseId) => ({ formId: form.id, courseId })) });
    }

    const seedByKey = new Map<string, QSeed>();
    const keyToId = new Map<string, string>();
    let order = 0;
    for (const q of def.questions) {
      const isSection = q.type === QuestionType.SECTION;
      const row = await prisma.feedbackQuestion.create({
        data: {
          formId: form.id,
          type: q.type,
          title: q.title,
          description: q.description ?? null,
          required: isSection ? false : q.required ?? true,
          order: order++,
          maxRating: q.maxRating ?? null,
          scaleMin: q.scaleMin ?? null,
          scaleMax: q.scaleMax ?? null,
          minLabel: q.minLabel ?? null,
          maxLabel: q.maxLabel ?? null,
          options: q.options ? { create: q.options.map((label, i) => ({ label, order: i })) } : undefined,
        },
      });
      if (q.key) keyToId.set(q.key, row.id);
      seedByKey.set(row.id, q);
    }
    // conditional logic (second pass, needs ids)
    for (const q of def.questions) {
      if (!q.logic || !q.key) continue;
      const id = keyToId.get(q.key);
      const targetId = keyToId.get(q.logic.key);
      if (id && targetId) {
        await prisma.feedbackQuestion.update({
          where: { id },
          data: { logic: { questionId: targetId, operator: q.logic.operator, value: q.logic.value } as Prisma.InputJsonValue },
        });
      }
    }
    const questions = await prisma.feedbackQuestion.findMany({
      where: { formId: form.id },
      include: { options: { orderBy: { order: "asc" } } },
      orderBy: { order: "asc" },
    });
    for (const q of questions) {
      const s = def.questions.find((d) => (d.key && keyToId.get(d.key) === q.id) || d.title === q.title);
      if (s) seedByKey.set(q.id, s);
    }
    formRecords[def.key] = { id: form.id, title: form.title, deadline: form.deadline, questions };
    formRecords[def.key].questions = questions;
    (formRecords[def.key] as unknown as { seedByKey: Map<string, QSeed> }).seedByKey = seedByKey;

    logPending.push({
      actorType: ActorType.ADMIN,
      actorId: admin.id,
      actorName: admin.name,
      action: def.status === FormStatus.DRAFT ? "Created draft feedback form" : "Published feedback form",
      entityType: "FeedbackForm",
      entityId: form.id,
      meta: { title: form.title },
      createdAt: def.publishedAt ?? daysAgo(3),
    });
  }

  /* submissions + answers */
  let totalSubs = 0;
  let totalAnswers = 0;
  const demoSubmittedByKey: Record<string, string> = {};

  for (const def of FORM_SEEDS) {
    if (!["PUBLISHED", "CLOSED"].includes(def.status)) continue;
    if (!def.submittedWindow || def.submittedRate === undefined) continue;
    const rec = formRecords[def.key];
    const seedByKey = (rec as unknown as { seedByKey: Map<string, QSeed> }).seedByKey;
    let eligible = students.filter((s) => {
      if (def.targetType === "ALL") return true;
      if (def.targetType === "COURSE") return !!def.courseCodes?.includes(s.courseCode);
      if (def.targetType === "BATCH") return s.courseCode === "CSE-301";
      return false;
    });
    const [minAgo, maxAgo] = def.submittedWindow;

    // Build the list of who submits
    const submittedIds = new Set<string>();
    let draftCandidates = eligible.filter((s) => s.id !== demo.id);
    for (const s of eligible) {
      if (s.id === demo.id) {
        // Demo student: completed the two closed forms, has pending live forms.
        if (def.key === "D" || def.key === "E") submittedIds.add(s.id);
        continue;
      }
      if (rand() < def.submittedRate) submittedIds.add(s.id);
    }
    // drafts
    for (let i = 0; i < (def.draftCount ?? 0); i++) {
      const idx = Math.floor(rand() * draftCandidates.length);
      const s = draftCandidates[idx];
      if (!s || submittedIds.has(s.id)) continue;
      draftCandidates = draftCandidates.filter((x) => x.id !== s.id);
      const draftQuestions = rec.questions.filter((q) => q.type !== "SECTION");
      const partialCount = Math.max(2, Math.floor(draftQuestions.length * (0.3 + rand() * 0.35)));
      const partialIds = new Set(draftQuestions.slice(0, partialCount).map((q) => q.id));
      const generated = generateAnswers(rec.questions.filter((q) => partialIds.has(q.id) || q.type === "SECTION"), seedByKey, def.mood);
      await prisma.feedbackSubmission.create({
        data: {
          formId: rec.id,
          studentId: s.id,
          status: SubmissionStatus.IN_PROGRESS,
          startedAt: hoursAgo(2 + rand() * 26),
          lastSavedAt: hoursAgo(rand() * 2),
          answers: {
            create: generated.answers.map((a) => ({
              questionId: a.questionId,
              textValue: a.textValue ?? null,
              numberValue: a.numberValue ?? null,
              optionId: a.optionId ?? null,
              optionIds: a.optionIds ?? [],
            })),
          },
        },
      });
      totalSubs++;
    }

    for (const s of eligible) {
      if (!submittedIds.has(s.id)) continue;
      const ago = minAgo + rand() * (maxAgo - minAgo);
      const submittedAt = new Date(Date.now() - ago * 86400000);
      const generated = generateAnswers(rec.questions, seedByKey, def.mood);
      const timeSpent = Math.round(90 + rand() * 320);
      const sub = await prisma.feedbackSubmission.create({
        data: {
          formId: rec.id,
          studentId: s.id,
          status: SubmissionStatus.SUBMITTED,
          startedAt: new Date(submittedAt.getTime() - timeSpent * 1000),
          submittedAt,
          lastSavedAt: submittedAt,
          averageRating: generated.avg,
          timeSpentSecs: timeSpent,
          answers: {
            create: generated.answers.map((a) => ({
              questionId: a.questionId,
              textValue: a.textValue ?? null,
              numberValue: a.numberValue ?? null,
              optionId: a.optionId ?? null,
              optionIds: a.optionIds ?? [],
            })),
          },
        },
      });
      totalSubs++;
      totalAnswers += generated.answers.length;
      if (s.id === demo.id) demoSubmittedByKey[def.key] = sub.id;
    }
  }

  /* notifications for the demo student */
  const demoNotifs: Prisma.NotificationCreateManyInput[] = [
    { studentId: demo.id, title: "Welcome to the feedback portal", message: "Your feedback helps faculty and the institute make better decisions. Complete your pending forms before the deadline.", type: NotificationType.SYSTEM, isRead: true, createdAt: daysAgo(60) },
    { studentId: demo.id, title: "Faculty & Course Experience Survey 2026 is now open", message: "Share your anonymous feedback on teaching quality, resources and campus life.", type: NotificationType.FORM, link: `/student/feedback/${formRecords.B.id}`, isRead: false, createdAt: daysAgo(12) },
    { studentId: demo.id, title: "New form: Semester 1 Mid-Term Teaching Feedback", message: "Your batch has been invited to give mid-term teaching feedback. It takes about 6 minutes.", type: NotificationType.FORM, link: `/student/feedback/${formRecords.A.id}`, isRead: false, createdAt: daysAgo(6) },
    { studentId: demo.id, title: "Check-in: Campus Life & Wellbeing", message: "A quick three-question check-in on how you're settling into campus life.", type: NotificationType.FORM, link: `/student/feedback/${formRecords.H.id}`, isRead: false, createdAt: hoursAgo(20) },
    { studentId: demo.id, title: "Reminder: Mid-term feedback closes in 5 days", message: "'Semester 1 Mid-Term Teaching Feedback' is due soon. Submit before the deadline to make your voice count.", type: NotificationType.DEADLINE, link: `/student/feedback/${formRecords.A.id}`, isRead: false, createdAt: hoursAgo(2) },
    { studentId: demo.id, title: "Semester 1 results announced", message: "Your Semester 1 results are now available on the student portal.", type: NotificationType.ANNOUNCEMENT, isRead: true, createdAt: daysAgo(20) },
  ];
  // A few more notifications for other students so the system feels alive
  for (let i = 0; i < 10; i++) {
    const s = students[5 + i * 6];
    demoNotifs.push({
      studentId: s.id,
      title: "Reminder: pending feedback forms",
      message: "You have feedback forms waiting for your response. Please complete them before the deadline.",
      type: NotificationType.DEADLINE,
      isRead: i % 3 === 0,
      createdAt: daysAgo(1 + i * 0.4),
    });
  }
  await prisma.notification.createMany({ data: demoNotifs });

  await prisma.notification.createMany({
    data: [
      { adminId: admin.id, title: "3 feedback cycles are closing soon", message: "Lab & Infrastructure Feedback closes in 2 days. Review participation and send a reminder.", type: NotificationType.DEADLINE, isRead: false, createdAt: hoursAgo(3) },
      { adminId: admin.id, title: "New contact message received", message: "Dr. Meera Krishnan from Horizon Institute sent a partnership enquiry.", type: NotificationType.SYSTEM, isRead: false, createdAt: hoursAgo(9) },
      { adminId: admin.id, title: "Weekly digest ready", message: "Last week: 38 new responses, average rating 4.1 / 5. Analytics have been refreshed.", type: NotificationType.SYSTEM, isRead: true, createdAt: daysAgo(2) },
    ],
  });

  await prisma.contactMessage.createMany({
    data: [
      { name: "Dr. Meera Krishnan", email: "meera.krishnan@horizon.edu", subject: "Partnership enquiry — feedback platform", message: "Hello Pavan, we were impressed by the student feedback platform. Would you be open to a short call about deploying it at Horizon Institute for the next academic year?", isRead: false, createdAt: hoursAgo(9) },
      { name: "Rahul Bansal", email: "rahul.bansal@placements.in", subject: "Placement readiness survey for final-year students", message: "We'd love to run a placement readiness survey for final-year students using your platform. Could you share details on custom forms and exports?", isRead: true, createdAt: daysAgo(3) },
    ],
  });

  /* activity log */
  logPending.push(
    { actorType: ActorType.SYSTEM, actorName: "System", action: "Workspace initialised", meta: { workspace: "PAVAN POLAKA" }, createdAt: daysAgo(66) },
    { actorType: ActorType.ADMIN, actorId: admin.id, actorName: admin.name, action: "Imported students from CSV", entityType: "Student", meta: { count: 72, source: "students_master.csv" }, createdAt: daysAgo(64) },
    { actorType: ActorType.ADMIN, actorId: admin.id, actorName: admin.name, action: "Closed feedback form", entityType: "FeedbackForm", entityId: formRecords.E.id, meta: { title: formRecords.E.title }, createdAt: daysAgo(40) },
    { actorType: ActorType.ADMIN, actorId: admin.id, actorName: admin.name, action: "Closed feedback form", entityType: "FeedbackForm", entityId: formRecords.D.id, meta: { title: formRecords.D.title }, createdAt: daysAgo(18) },
    { actorType: ActorType.ADMIN, actorId: admin.id, actorName: admin.name, action: "Scheduled feedback form", entityType: "FeedbackForm", entityId: formRecords.G.id, meta: { title: formRecords.G.title, startAt: formRecords.G.id ? daysFromNow(3).toISOString() : "" }, createdAt: hoursAgo(5) },
    { actorType: ActorType.ADMIN, actorId: admin.id, actorName: admin.name, action: "Viewed analytics dashboard", entityType: "Analytics", meta: { range: "30d" }, createdAt: hoursAgo(1) },
  );
  await prisma.activityLog.createMany({ data: logPending });

  const liveCount = await prisma.feedbackForm.count({ where: { status: "PUBLISHED" } });
  console.log("✓ Seed complete");
  console.log(`  Admin:   admin@pavanpolaka.com / Admin@123 (${admin.name})`);
  console.log(`  Student: student@pavanpolaka.com / Student@123 (${demo.name}, ${demo.rollNumber})`);
  console.log(`  ${students.length} students · ${courseRows.length} courses · ${batchRows.length + 1} batches`);
  console.log(`  ${FORM_SEEDS.length} forms (${liveCount} published) · ${totalSubs} submissions · ${totalAnswers} answers`);
  console.log(`  Demo completed submissions: ${Object.keys(demoSubmittedByKey).join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
