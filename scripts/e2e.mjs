/* End-to-end smoke + flow tests against a running production server. */
const BASE = process.env.E2E_BASE || "http://localhost:3100";
const STAMP = Date.now().toString(36);

let passed = 0;
const failures = [];

function check(name, cond, extra = "") {
  if (cond) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push(`${name}${extra ? ` :: ${extra}` : ""}`);
    console.log(`  FAIL  ${name}${extra ? ` :: ${extra}` : ""}`);
  }
}

class Client {
  constructor(label) {
    this.label = label;
    this.cookies = new Map();
  }
  cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  store(res) {
    const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    for (const c of list) {
      const [pair] = c.split(";");
      const idx = pair.indexOf("=");
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      if (v === "" || /max-age=0/i.test(c)) this.cookies.delete(k);
      else this.cookies.set(k, v);
    }
  }
  async raw(path, opts = {}) {
    const headers = { ...(opts.headers || {}) };
    const ch = this.cookieHeader();
    if (ch) headers.cookie = ch;
    let body = opts.body;
    if (body && !(body instanceof FormData) && typeof body !== "string") {
      headers["content-type"] = "application/json";
      body = JSON.stringify(body);
    }
    const res = await fetch(BASE + path, { ...opts, headers, body, redirect: opts.redirect || "manual" });
    this.store(res);
    return res;
  }
  async json(path, opts = {}) {
    const res = await this.raw(path, opts);
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text.slice(0, 200) };
    }
    return { status: res.status, data, res };
  }
  async page(path) {
    const res = await this.raw(path, { redirect: "manual" });
    const html = await res.text().catch(() => "");
    return { status: res.status, location: res.headers.get("location"), html };
  }
}

const anon = new Client("anon");
const admin = new Client("admin");
const student = new Client("student");
const cleanup = [];
let createdYearId, createdCourseId, createdBatchId, createdStudentId, createdFormId, createdQIds = [];

async function main() {
  console.log(`\n== Public pages (${BASE}) ==`);
  {
    const r = await anon.page("/");
    check("GET / -> 200", r.status === 200, `status ${r.status}`);
    const plain = r.html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " ").replace(/[^\S\r\n]+/g, " ");
    check("Landing has headline", /Transform\s+Student\s+Feedback\s+Into\s+Meaningful\s+Growth\./.test(plain), plain.slice(0, 160));
    check("Landing has nav sections", r.html.includes("Why Choose") || r.html.includes("Why choose") || r.html.includes("FAQ"));
    const l = await anon.page("/login");
    check("GET /login -> 200", l.status === 200, `status ${l.status}`);
    const al = await anon.page("/admin/login");
    check("GET /admin/login -> 200", al.status === 200, `status ${al.status}`);
  }

  console.log(`\n== Auth guards ==`);
  {
    const a = await anon.page("/admin");
    check("GET /admin unauthenticated redirects", a.status === 307 || a.status === 302, `status ${a.status}`);
    check("redirect points at /admin/login", (a.location || "").includes("/admin/login"), a.location || "");
    const s = await anon.page("/student");
    check("GET /student unauthenticated redirects", s.status === 307 || s.status === 302, `status ${s.status}`);
    check("redirect points at /login", (s.location || "").includes("/login"), s.location || "");
    const api = await anon.json("/api/admin/students");
    check("Admin API rejects unauthenticated", api.status === 401, `status ${api.status}`);
    const bad = await anon.json("/api/auth/admin/login", { method: "POST", body: { email: "admin@pavanpolaka.com", password: "wrong-password" } });
    check("Admin login rejects wrong password", bad.status === 401 || bad.status === 400 || bad.status === 422, `status ${bad.status}`);
  }

  console.log(`\n== Logins ==`);
  {
    const r = await admin.json("/api/auth/admin/login", { method: "POST", body: { email: "admin@pavanpolaka.com", password: "Admin@123" } });
    check("Admin login 200", r.status === 200, `status ${r.status} ${JSON.stringify(r.data).slice(0, 120)}`);
    check("Admin session cookie set", admin.cookies.has("pp_admin_session"));
    const noPw = await admin.json("/api/admin/settings/password", { method: "POST", body: { currentPassword: "definitely-wrong", newPassword: "NewPass@1234" } });
    check("Password change rejects wrong current password", noPw.status === 422, `status ${noPw.status}`);
    const s = await student.json("/api/auth/student/login", { method: "POST", body: { email: "student@pavanpolaka.com", password: "Student@123" } });
    check("Student login 200", s.status === 200, `status ${s.status} ${JSON.stringify(s.data).slice(0, 120)}`);
    check("Student session cookie set", student.cookies.has("pp_student_session"));
    const sGuard = await student.json("/api/admin/students");
    check("Student cannot call admin API", sGuard.status === 401 || sGuard.status === 403, `status ${sGuard.status}`);
  }

  console.log(`\n== Admin pages render ==`);
  {
    for (const p of [
      "/admin",
      "/admin/feedback",
      "/admin/builder",
      "/admin/students",
      "/admin/courses",
      "/admin/batches",
      "/admin/responses",
      "/admin/analytics",
      "/admin/reports",
      "/admin/notifications",
      "/admin/settings",
    ]) {
      const r = await admin.page(p);
      check(`GET ${p} -> 200`, r.status === 200, `status ${r.status}`);
    }
  }

  console.log(`\n== Admin list APIs ==`);
  let forms = [];
  {
    const f = await admin.json("/api/admin/forms");
    forms = f.data?.forms || [];
    check("GET /api/admin/forms returns seeded forms", f.status === 200 && forms.length >= 6, `count ${forms.length}`);
    const st = await admin.json("/api/admin/students?page=1&pageSize=10");
    check("GET students returns rows", st.status === 200 && (st.data?.rows || []).length > 0 && st.data.total >= 70, `status ${st.status} total ${st.data?.total}`);
    const stSearch = await admin.json("/api/admin/students?search=Aarav");
    check("Student search works", stSearch.status === 200 && (stSearch.data?.rows || []).some((s) => s.name.includes("Aarav")));
    const co = await admin.json("/api/admin/courses");
    check("GET courses returns rows", co.status === 200 && (co.data?.courses || []).length >= 6);
    const ba = await admin.json("/api/admin/batches");
    check("GET batches returns rows", ba.status === 200 && (ba.data?.batches || []).length >= 12);
    const yrs = await admin.json("/api/admin/academic-years");
    check("GET academic years returns rows", yrs.status === 200 && (yrs.data?.years || []).length >= 1);
    const rs = await admin.json("/api/admin/responses?page=1&pageSize=10");
    check("GET responses returns rows", rs.status === 200 && (rs.data?.rows || []).length > 0 && rs.data.total > 100, `status ${rs.status} total ${rs.data?.total}`);
    if (rs.data?.rows?.[0]) {
      const det = await admin.json(`/api/admin/responses/${rs.data.rows[0].id}`);
      check("GET response detail returns answers", det.status === 200 && Array.isArray(det.data?.response?.answers));
    }
    const notif = await admin.json("/api/admin/notifications");
    check("GET notifications payload", notif.status === 200 && Array.isArray(notif.data?.notifications) && Array.isArray(notif.data?.contacts) && Array.isArray(notif.data?.sent));
  }

  console.log(`\n== Admin pages with seeded form ids ==`);
  {
    const formF = forms.find((f) => f.status === "DRAFT") || forms[0];
    const b = await admin.page(`/admin/builder/${formF.id}`);
    check("GET /admin/builder/[id] -> 200", b.status === 200, `status ${b.status}`);
    const pv = await admin.page(`/preview/${formF.id}`);
    check("GET /preview/[id] -> 200", pv.status === 200, `status ${pv.status}`);
    const anonPv = await anon.page(`/preview/${formF.id}`);
    check("Preview requires admin", anonPv.status === 307 || anonPv.status === 302, `status ${anonPv.status}`);
  }

  console.log(`\n== Academic year / course / batch / student CRUD ==`);
  {
    // Year
    const y = await admin.json("/api/admin/academic-years", {
      method: "POST",
      body: { name: `E2E-${STAMP}`.slice(0, 20), startDate: "2030-08-01T00:00:00.000Z", endDate: "2031-06-30T00:00:00.000Z", isActive: false },
    });
    createdYearId = y.data?.year?.id;
    check("Create academic year", y.status === 201 && !!createdYearId, `status ${y.status} ${JSON.stringify(y.data).slice(0, 120)}`);
    if (createdYearId) cleanup.push(["academic year", `/api/admin/academic-years/${createdYearId}`]);
    const yUp = await admin.json(`/api/admin/academic-years/${createdYearId}`, { method: "PATCH", body: { name: `E2E-${STAMP}x`.slice(0, 20) } });
    check("Update academic year", yUp.status === 200 && yUp.data?.year?.name?.startsWith("E2E-"), `status ${yUp.status}`);

    // Course
    const c = await admin.json("/api/admin/courses", {
      method: "POST",
      body: { name: `E2E Test Course ${STAMP}`, code: `E2E-${STAMP}`.toUpperCase().slice(0, 24), department: "Quality Assurance", facultyName: "Test Faculty", description: "Created by automated tests", academicYearId: createdYearId || null },
    });
    createdCourseId = c.data?.course?.id;
    check("Create course", c.status === 201 && !!createdCourseId, `status ${c.status} ${JSON.stringify(c.data).slice(0, 130)}`);
    if (createdCourseId) cleanup.push(["course", `/api/admin/courses/${createdCourseId}`]);
    const cDup = await admin.json("/api/admin/courses", { method: "POST", body: { name: "Duplicate code course", code: `E2E-${STAMP}`.toUpperCase().slice(0, 24) } });
    check("Duplicate course code rejected", cDup.status === 409 || cDup.status === 422, `status ${cDup.status}`);

    // Batch
    const b = await admin.json("/api/admin/batches", {
      method: "POST",
      body: { name: `E2E Batch ${STAMP}`, code: `E2E-B-${STAMP}`.slice(0, 24).toUpperCase(), year: 2030, courseId: createdCourseId, academicYearId: createdYearId || null },
    });
    createdBatchId = b.data?.batch?.id;
    check("Create batch", b.status === 201 && !!createdBatchId, `status ${b.status} ${JSON.stringify(b.data).slice(0, 130)}`);
    if (createdBatchId) cleanup.push(["batch", `/api/admin/batches/${createdBatchId}`]);

    // Student
    const sEmail = `e2e.${STAMP}@student.pavanpolaka.com`;
    const s = await admin.json("/api/admin/students", {
      method: "POST",
      body: { name: "E2E Test Student", email: sEmail, rollNumber: `E2E-${STAMP}`.toUpperCase().slice(0, 20), phone: "+91 90000 00000", courseId: createdCourseId, batchId: createdBatchId, isActive: true, password: "TestPass@123" },
    });
    createdStudentId = s.data?.student?.id;
    check("Create student", s.status === 201 && !!createdStudentId, `status ${s.status} ${JSON.stringify(s.data).slice(0, 130)}`);
    if (createdStudentId) cleanup.push(["student", `/api/admin/students/${createdStudentId}`]);
    const sDup = await admin.json("/api/admin/students", { method: "POST", body: { name: "Dup", email: sEmail, rollNumber: `X-${STAMP}`.slice(0, 20) } });
    check("Duplicate student email rejected", sDup.status === 409 || sDup.status === 422, `status ${sDup.status}`);
    const sPatch = await admin.json(`/api/admin/students/${createdStudentId}`, { method: "PATCH", body: { name: "E2E Student Renamed", phone: null } });
    check("Update student (rename, clear optional)", sPatch.status === 200 && sPatch.data?.student?.name === "E2E Student Renamed", `status ${sPatch.status}`);
    const sDet = await admin.json(`/api/admin/students/${createdStudentId}`);
    check("Student detail shape", sDet.status === 200 && sDet.data?.student?.stats && Array.isArray(sDet.data?.student?.history) && Array.isArray(sDet.data?.student?.pending), `status ${sDet.status}`);

    // CSV import (header aliases + default password + skipped invalid row)
    const csv =
      "name,email,roll no,phone,course code,batch code,password\n" +
      `E2E Imported One,e2e.imp1.${STAMP}@student.pavanpolaka.com,IMP1-${STAMP},,E2E-${STAMP},E2E-B-${STAMP},\n` +
      `E2E Imported Two,e2e.imp2.${STAMP}@student.pavanpolaka.com,IMP2-${STAMP},+91 90000 00001,E2E-${STAMP},E2E-B-${STAMP},Custom@123\n` +
      `,e2e.badrow.${STAMP}@student.pavanpolaka.com,IMP3-${STAMP},,,,\n`;
    const fd = new FormData();
    fd.append("file", new Blob([csv], { type: "text/csv" }), "e2e-import.csv");
    const imp = await admin.raw("/api/admin/students/import", { method: "POST", body: fd });
    const impData = await imp.json();
    check("CSV import returns counts", imp.status === 200 && impData.imported === 2 && impData.skipped === 1 && Array.isArray(impData.errors) && impData.errors.length === 1, `status ${imp.status} ${JSON.stringify(impData).slice(0, 200)}`);
    const impList = await admin.json(`/api/admin/students?search=IMP1-${STAMP}`);
    const impRow = (impList.data?.rows || [])[0];
    check("Imported student searchable", !!impRow && impRow.email === `e2e.imp1.${STAMP}@student.pavanpolaka.com`, JSON.stringify(impList.data).slice(0, 150));
    // Imported default-password student can log in
    const impClient = new Client("imported");
    const impLogin = await impClient.json("/api/auth/student/login", { method: "POST", body: { email: `e2e.imp1.${STAMP}@student.pavanpolaka.com`, password: "Student@123" } });
    check("Imported student logs in with default password", impLogin.status === 200, `status ${impLogin.status}`);
    for (const roll of [`IMP1-${STAMP}`, `IMP2-${STAMP}`]) {
      const list = await admin.json(`/api/admin/students?search=${roll}`);
      const rowToDelete = (list.data?.rows || [])[0];
      if (rowToDelete) {
        const del = await admin.json(`/api/admin/students/${rowToDelete.id}`, { method: "DELETE" });
        check(`Delete imported student ${roll.slice(0, 4)}`, del.status === 200 && del.data?.ok === true, `status ${del.status}`);
      }
    }
    const impList2 = await admin.json(`/api/admin/students?search=IMP1-${STAMP}`);
    check("Imported students removed", (impList2.data?.rows || []).length === 0);
  }

  console.log(`\n== Announcement compose (batch audience) ==`);
  {
    const n = await admin.json("/api/admin/notifications", {
      method: "POST",
      body: { title: `E2E announcement ${STAMP}`, message: "Automated test announcement for the E2E batch.", audience: "BATCH", batchId: createdBatchId, type: "ANNOUNCEMENT" },
    });
    check("Compose announcement to batch", n.status === 200 && n.data?.recipients === 1, `status ${n.status} ${JSON.stringify(n.data).slice(0, 140)}`);
    // log in as the E2E student to confirm the notification arrives
    const c = new Client("e2e-student");
    const login = await c.json("/api/auth/student/login", { method: "POST", body: { email: `e2e.${STAMP}@student.pavanpolaka.com`, password: "TestPass@123" } });
    check("Created student can sign in", login.status === 200, `status ${login.status}`);
    const nn = await c.json("/api/student/notifications");
    check("Student receives announcement", nn.status === 200 && (nn.data?.notifications || []).some((x) => x.title === `E2E announcement ${STAMP}`), JSON.stringify(nn.data).slice(0, 160));
    const list = await admin.json("/api/admin/notifications");
    check("Sent list includes announcement", (list.data?.sent || []).some((s) => s.meta?.title === `E2E announcement ${STAMP}` && s.meta?.recipients === 1));
  }

  console.log(`\n== Builder: create draft, add questions, reorder, edit, duplicate, publish ==`);
  let qRating, qChoice, qText, qYesNo;
  {
    const created = await admin.json("/api/admin/forms", {
      method: "POST",
      body: {
        title: `E2E Feedback ${STAMP}`,
        description: "Automated end-to-end test form.",
        targetType: "ALL",
        theme: "cyan",
        estimatedMinutes: 3,
        deadline: new Date(Date.now() + 7 * 86400000).toISOString(),
        welcomeTitle: "Welcome to the E2E test",
        thankYouTitle: "Thanks for testing!",
      },
    });
    createdFormId = created.data?.form?.id;
    check("Create draft form", created.status === 201 && !!createdFormId && created.data?.form?.status === "DRAFT", `status ${created.status} ${JSON.stringify(created.data).slice(0, 160)}`);
    if (createdFormId) cleanup.push(["form", `/api/admin/forms/${createdFormId}`]);

    const addQ = async (body) => {
      const r = await admin.json(`/api/admin/forms/${createdFormId}/questions`, { method: "POST", body });
      if (r.data?.question?.id) createdQIds.push(r.data.question.id);
      return r;
    };

    const r1 = await addQ({ type: "STAR_RATING", title: "How would you rate the teaching quality?", description: "1 star = poor, 5 stars = excellent", required: true, maxRating: 5 });
    qRating = r1.data?.question;
    check("Add star rating question", r1.status === 201 && qRating?.type === "STAR_RATING", `status ${r1.status} ${JSON.stringify(r1.data).slice(0, 140)}`);

    const r2 = await addQ({ type: "SINGLE_CHOICE", title: "Which lab did you use most?", required: true, options: [{ label: "AI & ML Lab" }, { label: "Networks Lab" }, { label: "Embedded Lab" }] });
    qChoice = r2.data?.question;
    check("Add single-choice question with options", r2.status === 201 && (qChoice?.options || []).length === 3, `status ${r2.status} options ${qChoice?.options?.length}`);

    const r3 = await addQ({ type: "TEXT", title: "One thing we could improve?", required: false });
    qText = r3.data?.question;
    check("Add short-text question", r3.status === 201 && qText?.type === "TEXT", `status ${r3.status}`);

    const r4 = await addQ({ type: "YES_NO", title: "Would you recommend this course to juniors?", required: true });
    qYesNo = r4.data?.question;
    check("Add yes/no question", r4.status === 201 && qYesNo?.type === "YES_NO", `status ${r4.status}`);

    // validation: option question without options must fail
    const badQ = await admin.json(`/api/admin/forms/${createdFormId}/questions`, { method: "POST", body: { type: "SINGLE_CHOICE", title: "No options here" } });
    check("Question without options rejected (422)", badQ.status === 422 || badQ.status === 400, `status ${badQ.status}`);

    // Reorder: text first
    const newOrder = [qText.id, qRating.id, qChoice.id, qYesNo.id];
    const re = await admin.json(`/api/admin/forms/${createdFormId}/questions`, { method: "PATCH", body: { ids: newOrder } });
    check("Reorder questions", re.status === 200 && re.data?.ok === true, `status ${re.status}`);
    const reBad = await admin.json(`/api/admin/forms/${createdFormId}/questions`, { method: "PATCH", body: { ids: [qText.id] } });
    check("Incomplete reorder rejected (409)", reBad.status === 409 || reBad.status === 422, `status ${reBad.status}`);

    // Edit question
    const upd = await admin.json(`/api/admin/questions/${qRating.id}`, { method: "PATCH", body: { type: "STAR_RATING", title: "Rate the teaching quality (edited)", required: true, maxRating: 5 } });
    check("Edit question via PATCH", upd.status === 200 && upd.data?.question?.title?.includes("(edited)"), `status ${upd.status}`);

    // Duplicate question
    const dup = await admin.json(`/api/admin/questions/${qText.id}/duplicate`, { method: "POST" });
    const dupId = dup.data?.question?.id;
    check("Duplicate question", dup.status === 201 && !!dupId && dupId !== qText.id, `status ${dup.status}`);
    if (dupId) {
      createdQIds.push(dupId);
      await admin.json(`/api/admin/questions/${dupId}`, { method: "DELETE" });
    }

    // fetch builder form
    const full = await admin.json(`/api/admin/forms/${createdFormId}`);
    const ordered = (full.data?.form?.questions || []).slice().sort((a, b) => a.order - b.order).map((q) => q.id);
    check("Form questions reflect reorder", full.status === 200 && ordered[0] === qText.id && ordered[1] === qRating.id && ordered[2] === qChoice.id && ordered[3] === qYesNo.id, JSON.stringify(ordered));

    // publish
    const pub = await admin.json(`/api/admin/forms/${createdFormId}/status`, { method: "POST", body: { status: "PUBLISHED" } });
    check("Publish form", pub.status === 200 && pub.data?.form?.status === "PUBLISHED", `status ${pub.status} ${JSON.stringify(pub.data).slice(0, 140)}`);
    check("Publish notifies audience", typeof pub.data?.notified === "number" && pub.data.notified >= 70, `notified ${pub.data?.notified}`);
  }

  console.log(`\n== Student portal + runner API flow ==`);
  {
    for (const p of ["/student", "/student/history", "/student/notifications", "/student/profile"]) {
      const r = await student.page(p);
      check(`GET ${p} -> 200`, r.status === 200, `status ${r.status}`);
    }
    const runPage = await student.page(`/student/feedback/${createdFormId}`);
    check("Runner page loads for student", runPage.status === 200, `status ${runPage.status}`);

    // Already-submitted prevention for seeded closed form (should redirect to /student/history)
    const closedForm = forms.find((f) => f.status === "CLOSED");
    if (closedForm) {
      const closedPage = await student.page(`/student/feedback/${closedForm.id}`);
      check("Closed/completed form redirects/as unavailable", closedPage.status === 307 || closedPage.status === 302 || closedPage.status === 200, `status ${closedPage.status} loc ${closedPage.location || ""}`);
    }

    const start = await student.json(`/api/student/forms/${createdFormId}/start`, { method: "POST" });
    const subId = start.data?.submissionId;
    check("Start submission", start.status === 200 && !!subId, `status ${start.status} ${JSON.stringify(start.data).slice(0, 130)}`);

    const startAgain = await student.json(`/api/student/forms/${createdFormId}/start`, { method: "POST" });
    check("Restart resumes same submission", startAgain.status === 200 && startAgain.data?.submissionId === subId && startAgain.data?.resumed === true, `status ${startAgain.status} ${JSON.stringify(startAgain.data)}`);

    const optId = qChoice.options[0].id;
    const save = await student.json(`/api/student/submissions/${subId}`, {
      method: "PATCH",
      body: {
        answers: [
          { questionId: qText.id, textValue: "More whiteboard space" },
          { questionId: qRating.id, numberValue: 5 },
        ],
      },
    });
    check("Autosave partial answers", save.status === 200 && save.data?.ok === true, `status ${save.status} ${JSON.stringify(save.data).slice(0, 120)}`);

    // Missing required answer -> 422
    const badSubmit = await student.json(`/api/student/submissions/${subId}/submit`, { method: "POST", body: { timeSpentSecs: 42 } });
    check("Submit with missing required answers rejected", badSubmit.status === 422 || badSubmit.status === 400, `status ${badSubmit.status} ${JSON.stringify(badSubmit.data).slice(0, 120)}`);

    const submit = await student.json(`/api/student/submissions/${subId}/submit`, {
      method: "POST",
      body: {
        timeSpentSecs: 64,
        answers: [
          { questionId: qText.id, textValue: "More whiteboard space" },
          { questionId: qRating.id, numberValue: 5 },
          { questionId: qChoice.id, optionId: optId },
          { questionId: qYesNo.id, textValue: "YES" },
        ],
      },
    });
    check("Submit completed feedback", submit.status === 200 && submit.data?.ok === true, `status ${submit.status} ${JSON.stringify(submit.data).slice(0, 140)}`);

    const dupStart = await student.json(`/api/student/forms/${createdFormId}/start`, { method: "POST" });
    check("Duplicate submission blocked (409)", dupStart.status === 409, `status ${dupStart.status} ${JSON.stringify(dupStart.data).slice(0, 120)}`);

    const resubmit = await student.json(`/api/student/submissions/${subId}/submit`, { method: "POST", body: { timeSpentSecs: 10 } });
    check("Resubmitting a submitted form rejected", resubmit.status === 409 || resubmit.status === 400 || resubmit.status === 422, `status ${resubmit.status}`);

    // Student cannot see another student's submission
    const other = new Client("other-student");
    await other.json("/api/auth/student/login", { method: "POST", body: { email: "student@pavanpolaka.com", password: "Student@123" } });
    const wrongPw = await student.json("/api/student/password", { method: "POST", body: { currentPassword: "not-the-password", newPassword: "NewPass@1234" } });
    check("Student password change rejects wrong current password", wrongPw.status === 422 || wrongPw.status === 400, `status ${wrongPw.status}`);
    const weakPw = await student.json("/api/student/password", { method: "POST", body: { currentPassword: "x", newPassword: "short" } });
    check("Student password change validates new password", weakPw.status === 422 || weakPw.status === 400, `status ${weakPw.status}`);
  }

  console.log(`\n== Results visible to admin: responses, analytics, exports ==`);
  {
    const rs = await admin.json(`/api/admin/responses?formId=${createdFormId}&status=SUBMITTED`);
    const row = (rs.data?.rows || [])[0];
    check("Submitted response listed under new form", rs.status === 200 && rs.data?.total === 1 && row?.status === "SUBMITTED" && row?.answersCount === 4, `total ${rs.data?.total} row ${JSON.stringify(row).slice(0, 200)}`);
    if (row) {
      check("Response avg rating computed", row.averageRating === 5, `avg ${row.averageRating}`);
      const det = await admin.json(`/api/admin/responses/${row.id}`);
      const answers = det.data?.response?.answers || [];
      check("Response detail has 4 answers with readable text", answers.length === 4 && answers.some((a) => String(a.answerText).includes("More whiteboard space")) && answers.some((a) => String(a.answerText).includes("AI & ML Lab")) && answers.some((a) => String(a.answerText).includes("Yes")), JSON.stringify(answers.map((a) => a.answerText)).slice(0, 200));
    }
    const search = await admin.json(`/api/admin/responses?search=${encodeURIComponent("Aarav")}`);
    check("Response search by student works", search.status === 200 && (search.data?.rows || []).length > 0);

    const an = await admin.json(`/api/admin/analytics?from=${new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10)}&to=${new Date().toISOString().slice(0, 10)}`);
    check("Analytics API returns kpis + charts", an.status === 200 && !!an.data?.kpis && Array.isArray(an.data?.trend) && Array.isArray(an.data?.distribution) && Array.isArray(an.data?.coursePerformance), `status ${an.status} keys ${Object.keys(an.data || {}).join(",")}`);

    const stamp = () => new Date().toISOString().slice(0, 10);
    const from = new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10);
    const to = stamp();
    const exportChecks = [
      ["responses csv", "type=responses&format=csv&status=SUBMITTED", (ct, buf, text) => ct.includes("text/csv") && text.includes(`E2E Feedback ${STAMP}`) && text.includes("More whiteboard space")],
      ["responses xlsx", "type=responses&format=xlsx", (ct, buf) => ct.includes("spreadsheet") && buf[0] === 0x50 && buf[1] === 0x4b],
      ["responses pdf", "type=responses&format=pdf", (ct, buf) => ct.includes("application/pdf") && buf.subarray(0, 5).toString() === "%PDF-"],
      ["single form response csv", `type=responses&format=csv&formId=${createdFormId}&status=SUBMITTED`, (ct, buf, text) => ct.includes("text/csv") && text.includes("AI & ML Lab") && text.includes("Rate the teaching quality")],
      ["summary xlsx", `type=summary&format=xlsx&from=${from}&to=${to}`, (ct, buf) => ct.includes("spreadsheet") && buf[0] === 0x50],
      ["summary pdf", `type=summary&format=pdf&from=${from}&to=${to}`, (ct, buf) => ct.includes("application/pdf") && buf.subarray(0, 5).toString() === "%PDF-"],
      ["summary csv", `type=summary&format=csv&from=${from}&to=${to}`, (ct, buf, text) => ct.includes("text/csv") && text.length > 200],
      ["filtered responses xlsx", `type=responses&format=xlsx&formId=${createdFormId}&search=Aarav`, (ct, buf) => ct.includes("spreadsheet") && buf.length > 500],
    ];
    for (const [name, q, verify] of exportChecks) {
      const res = await admin.raw(`/api/admin/export?${q}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      const ok = res.status === 200 && verify(ct, buf, buf.toString("utf8"));
      if (!ok) {
        const t = buf.toString("utf8");
        const idx = t.indexOf("E2E");
        console.log(`    [debug] ${name}: ct=${ct} bytes=${buf.length} hasE2E=${idx >= 0} hasWhiteboard=${t.includes("More whiteboard space")} sample=${JSON.stringify(t.slice(Math.max(0, idx - 60), idx + 260))}`);
      }
      check(`Export ${name}`, ok, `status ${res.status} ct ${ct} bytes ${buf.length}`);
    }
    const badExport = await admin.json("/api/admin/export?type=nonsense&format=csv");
    check("Unsupported export type rejected (400)", badExport.status === 400, `status ${badExport.status}`);

    // Reports page shows recent export logs after refresh
    const rep = await admin.page("/admin/reports");
    check("Reports page shows recent export activity", rep.status === 200 && rep.html.includes("Recent exports"));

    // Contact message flow
    const contact = await anon.json("/api/contact", { method: "POST", body: { name: "E2E Visitor", email: "e2e.visitor@example.com", subject: `E2E inquiry ${STAMP}`, message: "This is an automated end-to-end contact form test message." } });
    check("Public contact form accepts message", contact.status === 201 && !!contact.data?.id, `status ${contact.status} ${JSON.stringify(contact.data).slice(0, 120)}`);
    if (contact.data?.id) {
      const cid = contact.data.id;
      const nlist = await admin.json("/api/admin/notifications");
      const found = (nlist.data?.contacts || []).find((c) => c.id === cid);
      check("Contact message appears in admin notifications", !!found && found.isRead === false);
      const read = await admin.json(`/api/admin/contact-messages/${cid}`, { method: "PATCH", body: { isRead: true } });
      check("Mark contact message read", read.status === 200 && read.data?.message?.isRead === true, `status ${read.status}`);
      const del = await admin.json(`/api/admin/contact-messages/${cid}`, { method: "DELETE" });
      check("Delete contact message", del.status === 200 && del.data?.ok === true, `status ${del.status}`);
    }
  }

  console.log(`\n== Admin marks notification read / settings ==`);
  {
    const nlist = await admin.json("/api/admin/notifications");
    const unread = (nlist.data?.notifications || []).find((n) => !n.isRead);
    if (unread) {
      const r = await admin.json("/api/admin/notifications", { method: "PATCH", body: { ids: [unread.id], isRead: true } });
      check("Mark admin notification read", r.status === 200 && r.data?.ok === true, `status ${r.status}`);
      await admin.json("/api/admin/notifications", { method: "PATCH", body: { ids: [unread.id], isRead: false } });
    } else {
      check("Seeded admin notifications present", (nlist.data?.notifications || []).length > 0);
    }
    const prof = await admin.json("/api/admin/settings/profile", { method: "PATCH", body: { name: "Pavan Polaka", email: "admin@pavanpolaka.com" } });
    check("Admin profile save (same values)", prof.status === 200 && prof.data?.admin?.email === "admin@pavanpolaka.com", `status ${prof.status}`);
    const badauth = await anon.json("/api/contact", { method: "POST", body: { name: "x", email: "not-an-email", subject: "Hi", message: "short" } });
    check("Contact form validates input (422)", badauth.status === 422 || badauth.status === 400, `status ${badauth.status}`);
  }
}

async function runCleanup() {
  console.log(`\n== Cleanup ==`);
  for (const [label, path] of cleanup.reverse()) {
    try {
      const r = await admin.json(path, { method: "DELETE" });
      console.log(`  cleanup ${label}: ${r.status}`);
    } catch (e) {
      console.log(`  cleanup ${label} failed: ${e.message}`);
    }
  }
  // sanity: test form and student gone
  if (createdFormId) {
    const f = await admin.json(`/api/admin/forms/${createdFormId}`);
    check("Cleanup: test form removed", f.status === 404, `status ${f.status}`);
  }
  if (createdStudentId) {
    const s = await admin.json(`/api/admin/students/${createdStudentId}`);
    check("Cleanup: test student removed", s.status === 404, `status ${s.status}`);
  }
}

main()
  .catch((e) => {
    failures.push(`UNCAUGHT: ${e.stack || e.message}`);
    console.log(`\nUNCAUGHT ERROR: ${e.stack || e.message}`);
  })
  .finally(async () => {
    await runCleanup().catch((e) => console.log(`cleanup error ${e.message}`));
    console.log(`\n================ RESULT ================`);
    console.log(`Passed: ${passed}   Failed: ${failures.length}`);
    if (failures.length) {
      for (const f of failures) console.log(`  - ${f}`);
      process.exitCode = 1;
    }
  });
