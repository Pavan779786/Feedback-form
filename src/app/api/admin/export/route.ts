import { handler, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { getAnalytics, parseAnalyticsFilters, endOfDay, startOfDay } from "@/lib/analytics";
import { fetchResponseExportData, formatAnswerText, type ResponseQuery } from "@/lib/responses";
import { logActivity } from "@/lib/audit";

export const runtime = "nodejs";
export const maxDuration = 60;

/* --------------------------------- helpers -------------------------------- */

const fmt = (d: Date | null | undefined) =>
  d ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d) : "";
const day = (d: Date | null | undefined) => (d ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(d) : "");
const pct = (n: number) => `${Math.round(n * 100)}%`;
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const num = (n: number | null | undefined, d = 2) => (n === null || n === undefined ? "" : Number(n.toFixed(d)));

function csvEscape(v: unknown) {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function toCsv(rows: unknown[][]) {
  return "\uFEFF" + rows.map((r) => r.map(csvEscape).join(",")).join("\r\n");
}

type Sheet = { name: string; headers: string[]; rows: unknown[][]; widths?: number[] };

function autoWidths(headers: string[], rows: unknown[][]) {
  return headers.map((h, i) => {
    let max = String(h).length;
    for (const r of rows.slice(0, 400)) max = Math.max(max, String(r[i] ?? "").length);
    return Math.min(52, Math.max(12, max + 2));
  });
}

/* ------------------------------ data assembly ------------------------------ */

function exportRange(url: URL) {
  const parse = (v: string | null, end?: boolean) => {
    if (!v) return undefined;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return undefined;
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? (end ? endOfDay(d) : startOfDay(d)) : d;
  };
  return { from: parse(url.searchParams.get("from")), to: parse(url.searchParams.get("to"), true) };
}

async function buildResponseExport(url: URL) {
  const { from, to } = exportRange(url);
  const statusParam = url.searchParams.get("status") || "ALL";
  const q: ResponseQuery = {
    formId: url.searchParams.get("formId") || undefined,
    status: (["ALL", "SUBMITTED", "IN_PROGRESS"].includes(statusParam) ? statusParam : "ALL") as ResponseQuery["status"],
    courseId: url.searchParams.get("courseId") || undefined,
    batchId: url.searchParams.get("batchId") || undefined,
    search: url.searchParams.get("search") || undefined,
    from,
    to,
  };
  const { subs, forms } = await fetchResponseExportData({ ...q, limit: 5000 });
  const form = q.formId ? forms.find((f) => f.id === q.formId) : undefined;
  if (q.formId && !form) throw new ApiError("The selected form no longer exists", 404);

  const questions = form ? form.questions.filter((qq) => qq.type !== "SECTION") : [];
  const baseHeaders = ["Response ID", "Form", "Student", "Roll Number", "Email", "Course", "Batch", "Status", "Started At", "Submitted At", "Avg Rating (/5)", "Time Spent (s)"];
  const qHeaders = questions.map((qq, i) => `Q${i + 1}. ${qq.title}`);
  const headers = form ? [...baseHeaders, ...qHeaders] : [...baseHeaders, "Answers"];
  const ratingType = new Set(["STAR_RATING", "NUMERIC_RATING", "LINEAR_SCALE", "NPS"]);

  const rows: unknown[][] = subs.map((s) => {
    const anon = s.form.isAnonymous;
    const base: unknown[] = [
      s.id,
      s.form.title,
      anon ? "Anonymous student" : s.student.name,
      anon ? "—" : s.student.rollNumber,
      anon ? "—" : s.student.email,
      anon ? "—" : s.student.course?.code ?? "",
      anon ? "—" : s.student.batch?.name ?? "",
      s.status === "SUBMITTED" ? "Submitted" : "In Progress",
      fmt(s.startedAt),
      s.submittedAt ? fmt(s.submittedAt) : "",
      s.averageRating !== null ? num(s.averageRating) : "",
      s.timeSpentSecs ?? "",
    ];
    const answerByQ = new Map(s.answers.map((a) => [a.questionId, a]));
    if (form) {
      return [
        ...base,
        ...questions.map((qq) => {
          const a = answerByQ.get(qq.id);
          if (!a) return "";
          const txt = formatAnswerText(qq, a);
          return ratingType.has(qq.type) && a.numberValue !== null ? `${a.numberValue} — ${txt}` : txt;
        }),
      ];
    }
    const answersText = s.answers
      .slice()
      .sort((a, b) => a.question.order - b.question.order)
      .filter((a) => a.question.type !== "SECTION")
      .map((a) => `${a.question.title}: ${formatAnswerText(a.question, a)}`)
      .join(" | ");
    return [...base, answersText];
  });

  const meta = {
    title: form ? `Responses — ${form.title}` : "All feedback responses",
    subtitle: `Generated ${fmt(new Date())} · ${rows.length} record(s)${q.status !== "ALL" ? ` · status: ${q.status}` : ""}${from ? ` · from ${day(from)}` : ""}${to ? ` · to ${day(to)}` : ""}`,
    fileBase: form ? `feedback-${form.id.slice(-6)}` : "all-responses",
  };
  return { headers, rows, meta, sheetName: "Responses" };
}

async function buildSummaryExport(url: URL) {
  const data = await getAnalytics(parseAnalyticsFilters(url.searchParams));
  const k = data.kpis;
  const overview: unknown[][] = [
    ["Date range", `${day(new Date(data.range.from))} – ${day(new Date(data.range.to))}`],
    ["Total students", k.totalStudents],
    ["Active feedback forms", k.activeForms],
    ["Responses in period", k.totalResponses],
    ["Pending responses", k.pendingResponses],
    ["Average rating (/5)", k.avgRating ?? "—"],
    ["Participation rate", pct(k.participationRate)],
    ["Positive sentiment", pct(k.positiveRate)],
    ["NPS score", k.npsScore ?? "—"],
    ["Average completion time", k.avgTimeSecs ? `${Math.round(k.avgTimeSecs)}s` : "—"],
  ];
  const distribution = data.distribution.map((d) => [`${d.rating} — ${d.label}`, d.count]);
  const courses = data.coursePerformance.map((c) => [c.code, c.name, c.faculty, c.students, c.responses, num(c.avgRating), pct(c.participation)]);
  const batches = data.batchComparison.map((b) => [b.name, b.course, b.students, b.responses, num(b.avgRating), pct(b.participation)]);
  const faculty = data.facultyPerformance.map((f) => [f.faculty, f.course, f.students, f.responses, num(f.avgRating)]);
  const questions = data.questionAnalysis.map((qq) => [qq.formTitle, qq.title, qq.responses, num(qq.avg), qq.max, num(qq.avgNormalized)]);
  const forms = data.formPerformance.map((f) => [f.title, f.status, f.expected, f.submitted, f.draft, pct(f.participation), num(f.avgRating)]);

  const meta = {
    title: "Feedback Analytics Report",
    subtitle: `Period ${day(new Date(data.range.from))} – ${day(new Date(data.range.to))} · generated ${fmt(new Date())}`,
    fileBase: "analytics-report",
  };
  const sheets: Sheet[] = [
    { name: "Overview", headers: ["Metric", "Value"], rows: overview },
    { name: "Distribution", headers: ["Rating", "Responses"], rows: distribution },
    { name: "Courses", headers: ["Code", "Course", "Faculty", "Students", "Responses", "Avg Rating", "Participation"], rows: courses },
    { name: "Batches", headers: ["Batch", "Course", "Students", "Responses", "Avg Rating", "Participation"], rows: batches },
    { name: "Faculty", headers: ["Faculty", "Course", "Students", "Responses", "Avg Rating"], rows: faculty },
    { name: "Questions", headers: ["Form", "Question", "Responses", "Avg", "Max", "Avg (/5)"], rows: questions },
    { name: "Forms", headers: ["Form", "Status", "Expected", "Submitted", "In Progress", "Participation", "Avg Rating"], rows: forms },
  ];
  return { sheets, meta, data };
}

/* ---------------------------------- CSV ----------------------------------- */

function csvResponse(name: string, csv: string) {
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

/* --------------------------------- XLSX ----------------------------------- */

async function buildXlsx(sheets: Sheet[], meta: { title: string; subtitle: string }) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "PAVAN POLAKA — Student Feedback Management System";
  wb.created = new Date();

  const info = wb.addWorksheet("About");
  info.addRow(["PAVAN POLAKA"]);
  info.addRow(["Student Feedback Management System"]);
  info.addRow([]);
  info.addRow(["Report", meta.title]);
  info.addRow(["Details", meta.subtitle]);
  info.getCell("A1").font = { bold: true, size: 16, color: { argb: "FF7C3AED" } };
  info.getCell("A2").font = { bold: true, size: 11, color: { argb: "FF475569" } };
  info.getColumn(1).width = 16;
  info.getColumn(2).width = 80;

  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name.slice(0, 31), { views: [{ state: "frozen", ySplit: 1 }] });
    const widths = s.widths ?? autoWidths(s.headers, s.rows);
    ws.columns = widths.map((w) => ({ width: w }));
    ws.addRow(s.headers);
    const header = ws.getRow(1);
    header.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF6D28D9" } };
    header.alignment = { vertical: "middle", horizontal: "left" };
    header.height = 22;
    for (const r of s.rows) ws.addRow(r);
    ws.eachRow((row, n) => {
      if (n === 1) return;
      if (n % 2 === 0) row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF5F3FF" } };
      row.alignment = { vertical: "top", wrapText: true };
    });
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: s.headers.length } };
  }

  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}

/* ---------------------------------- PDF ----------------------------------- */

async function buildPdf(sheets: Sheet[], meta: { title: string; subtitle: string }, landscape = false) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Cover band
  doc.setFillColor(9, 11, 26);
  doc.rect(0, 0, pageWidth, 104, "F");
  doc.setFillColor(124, 58, 237);
  doc.rect(0, 100, pageWidth, 4, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("PAVAN POLAKA", 40, 42);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(196, 181, 253);
  doc.text("Student Feedback Management System", 40, 59);
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(meta.title, 40, 82);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(180, 190, 210);
  doc.text(meta.subtitle, pageWidth - 40, 82, { align: "right" });

  let cursorY = 126;
  for (const sheet of sheets) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(40, 30, 80);
    doc.text(sheet.name, 40, cursorY);
    const body = sheet.rows.slice(0, 400).map((r) => r.map((c) => (c === null || c === undefined ? "" : String(c))));
    autoTable(doc, {
      startY: cursorY + 8,
      head: [sheet.headers],
      body,
      margin: { left: 40, right: 40, bottom: 40 },
      styles: { fontSize: 7.5, cellPadding: 4, textColor: [40, 44, 60], overflow: "linebreak" },
      headStyles: { fillColor: [109, 40, 217], textColor: 255, fontStyle: "bold", fontSize: 7.5 },
      alternateRowStyles: { fillColor: [246, 244, 255] },
      didDrawPage: () => {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(130, 140, 160);
        doc.text("PAVAN POLAKA · Student Feedback Management System", 40, pageHeight - 18);
        doc.text(`Page ${doc.getNumberOfPages()}`, pageWidth - 40, pageHeight - 18, { align: "right" });
      },
    });
    const last = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? cursorY + 40;
    cursorY = last + 30;
    if (cursorY > pageHeight - 100) {
      doc.addPage();
      cursorY = 50;
    }
  }
  if (sheets[0]?.rows?.length) {
    doc.setFontSize(7.5);
    doc.setTextColor(120, 130, 150);
  }
  const arr = doc.output("arraybuffer");
  return new Uint8Array(arr);
}

/* --------------------------------- route ---------------------------------- */

export const GET = handler(async (req: Request) => {
  const session = await requireAdminApi();
  const url = new URL(req.url);
  const format = (url.searchParams.get("format") || "csv").toLowerCase();
  const type = url.searchParams.get("type") || "responses";
  if (!["csv", "xlsx", "pdf"].includes(format)) throw new ApiError("Unsupported export format", 400);
  if (!["responses", "summary"].includes(type)) throw new ApiError("Unsupported export type", 400);

  const safe = (s: string) => s.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase().slice(0, 48);

  if (type === "responses") {
    const { headers, rows, meta, sheetName } = await buildResponseExport(url);
    await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Exported feedback data", "Export", undefined, { format, type, rows: rows.length, title: meta.title });
    const filename = `${safe(meta.fileBase)}-${stamp()}`;
    if (format === "csv") return csvResponse(filename, toCsv([headers, ...rows]));
    const sheets: Sheet[] = [{ name: sheetName, headers, rows }];
    if (format === "xlsx") {
      const buf = await buildXlsx(sheets, meta);
      return new Response(buf, {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
          "Cache-Control": "no-store",
        },
      });
    }
    const buf = await buildPdf(sheets, meta, headers.length > 7);
    return new Response(buf, {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${filename}.pdf"`, "Cache-Control": "no-store" },
    });
  }

  const { sheets, meta } = await buildSummaryExport(url);
  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Exported analytics report", "Export", undefined, { format, type });
  const filename = `${safe(meta.fileBase)}-${stamp()}`;
  if (format === "csv") {
    const lines: unknown[][] = [[meta.title], [meta.subtitle], []];
    for (const s of sheets) {
      lines.push([s.name]);
      lines.push(s.headers);
      lines.push(...s.rows);
      lines.push([]);
    }
    return csvResponse(filename, toCsv(lines));
  }
  if (format === "xlsx") {
    const buf = await buildXlsx(sheets, meta);
    return new Response(buf, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  }
  const pdfSheets: Sheet[] = [
    { name: "Overview", headers: sheets[0].headers, rows: sheets[0].rows, widths: undefined },
    { name: "Feedback Distribution", headers: sheets[1].headers, rows: sheets[1].rows },
    ...sheets.slice(2),
  ];
  const buf = await buildPdf(pdfSheets, meta, false);
  return new Response(buf, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${filename}.pdf"`, "Cache-Control": "no-store" },
  });
});
