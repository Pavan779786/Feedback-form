import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/audit";

export const runtime = "nodejs";

const HEADER_ALIASES: Record<string, string[]> = {
  name: ["name", "studentname", "fullname", "student"],
  email: ["email", "emailaddress", "mail", "studentemail"],
  rollNumber: ["rollnumber", "rollno", "roll", "rollid", "enrollmentno", "enrollmentnumber", "id"],
  phone: ["phone", "mobile", "phonenumber", "contact", "contactnumber"],
  course: ["coursecode", "course", "coursename", "program", "programcode", "branch"],
  batch: ["batch", "batchname", "batchcode", "section"],
  password: ["password", "temppassword"],
};

const normHeader = (h: string) => h.toLowerCase().replace(/[\s_\-./]+/g, "").replace(/[^a-z0-9]/g, "");

function mapHeader(raw: string): string | null {
  const key = normHeader(raw);
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.includes(key)) return field;
  }
  return null;
}

function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQuotes = false;
      } else cur += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cur);
      cur = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cur);
      cur = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else {
      cur += ch;
    }
  }
  row.push(cur);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

function tableToRecords(table: string[][]): Record<string, string>[] {
  if (!table.length) return [];
  const headers = table[0].map((h) => mapHeader(String(h ?? "")));
  const records: Record<string, string>[] = [];
  for (let r = 1; r < table.length; r++) {
    const row = table[r];
    if (!row.some((c) => String(c ?? "").trim() !== "")) continue;
    const rec: Record<string, string> = {};
    headers.forEach((field, i) => {
      if (field) rec[field] = String(row[i] ?? "").trim();
    });
    records.push(rec);
  }
  return records;
}

function cellText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    const o = v as { text?: string; result?: unknown; hyperlink?: string; richText?: { text: string }[] };
    if (typeof o.text === "string") return o.text;
    if (o.result !== undefined) return String(o.result ?? "");
    if (o.hyperlink) return o.hyperlink;
    if (Array.isArray(o.richText)) return o.richText.map((t) => t.text).join("");
  }
  return String(v).trim();
}

async function parseSpreadsheet(file: File): Promise<Record<string, string>[]> {
  const name = file.name.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());
  if (name.endsWith(".xlsx") || name.endsWith(".xlsm")) {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    const ws = wb.worksheets[0];
    if (!ws) throw new ApiError("The spreadsheet has no sheets", 422);
    const table: string[][] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const values: string[] = [];
      const count = Array.isArray(row.values) ? row.values.length : 1;
      for (let i = 1; i < count; i++) values.push(cellText(row.getCell(i).value));
      table.push(values);
    });
    return tableToRecords(table);
  }
  if (name.endsWith(".csv") || name.endsWith(".txt")) {
    return tableToRecords(parseCsv(buffer.toString("utf8")));
  }
  throw new ApiError("Unsupported file type. Upload a .csv or .xlsx file.", 422);
}

export const POST = handler(async (req: Request) => {
  const session = await requireAdminApi();
  const ct = req.headers.get("content-type") || "";
  let records: Record<string, string>[] = [];

  if (ct.includes("multipart/form-data")) {
    const fd = await req.formData();
    const file = fd.get("file");
    if (!file || typeof file === "string") throw new ApiError("Choose a CSV or Excel file to import", 422);
    if (file.size > 5 * 1024 * 1024) throw new ApiError("File is too large. Maximum size is 5 MB.", 413);
    records = await parseSpreadsheet(file as File);
  } else {
    const body = await readJson(req);
    const rows = Array.isArray(body?.rows) ? body.rows : [];
    records = rows.map((r: Record<string, unknown>) => {
      const rec: Record<string, string> = {};
      for (const [k, v] of Object.entries(r ?? {})) {
        const field = mapHeader(k);
        if (field) rec[field] = String(v ?? "").trim();
      }
      return rec;
    });
  }

  if (!records.length) throw new ApiError("No student rows were found in the file. Check the column headers.", 422);
  if (records.length > 2000) throw new ApiError("Too many rows at once. Import up to 2000 students per file.", 413);

  const [existingStudents, courses, batches] = await Promise.all([
    prisma.student.findMany({ select: { email: true, rollNumber: true } }),
    prisma.course.findMany({ select: { id: true, code: true, name: true } }),
    prisma.batch.findMany({ select: { id: true, name: true, code: true, courseId: true } }),
  ]);
  const existingEmails = new Set(existingStudents.map((s) => s.email.toLowerCase()));
  const existingRolls = new Set(existingStudents.map((s) => s.rollNumber.toLowerCase()));
  const courseByCode = new Map(courses.map((c) => [c.code.toLowerCase(), c]));
  const courseByName = new Map(courses.map((c) => [c.name.toLowerCase(), c]));
  const batchByKey = new Map<string, (typeof batches)[number]>();
  for (const b of batches) {
    if (b.code) batchByKey.set(b.code.toLowerCase(), b);
    batchByKey.set(b.name.toLowerCase(), b);
  }

  const errors: { row: number; message: string }[] = [];
  const valid: { name: string; email: string; rollNumber: string; phone: string | null; courseId: string | null; batchId: string | null; passwordHash: string; isActive: boolean }[] = [];
  const seenEmails = new Set<string>();
  const seenRolls = new Set<string>();
  const passwordHash = await hashPassword("Student@123");
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  records.forEach((rec, i) => {
    const rowNo = i + 2; // header is row 1
    const name = (rec.name ?? "").trim();
    const email = (rec.email ?? "").trim().toLowerCase();
    const rollNumber = (rec.rollNumber ?? "").trim();
    const phone = (rec.phone ?? "").trim() || null;
    const courseText = (rec.course ?? "").trim();
    const batchText = (rec.batch ?? "").trim();
    const password = (rec.password ?? "").trim();

    if (!name || name.length < 2) return errors.push({ row: rowNo, message: "Name is missing" });
    if (!email || !emailRe.test(email)) return errors.push({ row: rowNo, message: `Invalid email "${email || "(blank)"}"` });
    if (!rollNumber) return errors.push({ row: rowNo, message: "Roll number is missing" });
    if (existingEmails.has(email) || seenEmails.has(email)) return errors.push({ row: rowNo, message: `Duplicate email ${email}` });
    if (existingRolls.has(rollNumber.toLowerCase()) || seenRolls.has(rollNumber.toLowerCase())) return errors.push({ row: rowNo, message: `Duplicate roll number ${rollNumber}` });

    let batchId: string | null = null;
    let courseId: string | null = null;
    if (batchText) {
      const b = batchByKey.get(batchText.toLowerCase());
      if (!b) return errors.push({ row: rowNo, message: `Batch "${batchText}" was not found` });
      batchId = b.id;
      courseId = b.courseId;
    }
    if (courseText) {
      const c = courseByCode.get(courseText.toLowerCase()) ?? courseByName.get(courseText.toLowerCase());
      if (!c) return errors.push({ row: rowNo, message: `Course "${courseText}" was not found` });
      if (batchId && c.id !== courseId) return errors.push({ row: rowNo, message: `Batch "${batchText}" does not belong to course "${courseText}"` });
      courseId = c.id;
    }
    if (password && password.length < 6) return errors.push({ row: rowNo, message: "Password must be at least 6 characters" });

    seenEmails.add(email);
    seenRolls.add(rollNumber.toLowerCase());
    valid.push({ name, email, rollNumber, phone, courseId, batchId, passwordHash: passwordHash, isActive: true });
  });

  // Students with a custom password need individual hashing
  const customPasswords = records.filter((r) => (r.password ?? "").trim().length >= 6);
  let imported = 0;
  if (customPasswords.length === 0 && valid.length) {
    const res = await prisma.student.createMany({ data: valid });
    imported = res.count;
  } else {
    // fall back to per-row creation when custom passwords are present
    let idx = 0;
    for (const rec of records) {
      const email = (rec.email ?? "").trim().toLowerCase();
      const row = valid.find((v) => v.email === email);
      if (!row) continue;
      try {
        const pwd = (rec.password ?? "").trim();
        await prisma.student.create({ data: { ...row, passwordHash: pwd.length >= 6 ? await hashPassword(pwd) : passwordHash } });
        imported++;
      } catch {
        errors.push({ row: idx + 2, message: `Could not import ${email}` });
      }
      idx++;
    }
  }

  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Imported students", "Student", undefined, {
    imported,
    skipped: errors.length,
    source: ct.includes("multipart/form-data") ? "file upload" : "rows",
  });
  return json({ imported, skipped: errors.length, total: records.length, errors: errors.slice(0, 60) });
});
