/* Headless Chrome UI validation over raw CDP (no extra dependencies). */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = process.env.E2E_BASE || "http://localhost:3100";
const PORT = 9223;
const SHOTS = process.env.SHOT_DIR || path.join(os.tmpdir(), "pp-shots");
const CHROME = process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let passed = 0;
const failures = [];
const allIssues = [];
const check = (name, ok, extra = "") => {
  if (ok) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push(`${name}${extra ? ` :: ${extra}` : ""}`);
    console.log(`  FAIL  ${name}${extra ? ` :: ${extra}` : ""}`);
  }
};

async function waitForJson(url, timeout = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
    } catch {}
    await sleep(250);
  }
  throw new Error(`timeout waiting for ${url}`);
}

class Page {
  constructor(ws) {
    this.ws = ws;
    this.seq = 0;
    this.pending = new Map();
    this.issues = [];
    this.step = "init";
    this.loadWaiters = [];
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id) {
        const p = this.pending.get(msg.id);
        if (p) {
          this.pending.delete(msg.id);
          if (msg.error) p.reject(new Error(msg.error.message));
          else p.resolve(msg.result);
        }
        return;
      }
      if (msg.method === "Runtime.exceptionThrown") {
        const d = msg.params.exceptionDetails;
        const text = d.exception?.description || d.text || "exception";
        this.issues.push({ step: this.step, kind: "exception", text: String(text).split("\n").slice(0, 3).join(" | ") });
      } else if (msg.method === "Runtime.consoleAPICalled") {
        if (msg.params.type === "error" || msg.params.type === "warning") {
          const text = (msg.params.args || []).map((a) => a.value ?? a.description ?? "").join(" ");
          this.issues.push({ step: this.step, kind: `console.${msg.params.type}`, text: text.slice(0, 400) });
        }
      } else if (msg.method === "Log.entryAdded") {
        const e = msg.params.entry;
        // Wrong-password attempts are expected to answer 401; don't count those as app console errors.
        const expectedAuth401 = e.url && /\/api\/auth\/(admin|student)\/login$/.test(e.url);
        if (e.level === "error" && !expectedAuth401) this.issues.push({ step: this.step, kind: "log.error", text: `${e.text} ${e.url || ""}`.slice(0, 300) });
      } else if (msg.method === "Page.loadEventFired") {
        const w = this.loadWaiters.splice(0);
        w.forEach((fn) => fn());
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async init() {
    await this.send("Page.enable");
    await this.send("Runtime.enable");
    await this.send("Log.enable");
    await this.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  }
  async viewport(width, height) {
    await this.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 });
  }
  async eval(expression) {
    const res = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) {
      const d = res.exceptionDetails;
      throw new Error(`eval error: ${d.exception?.description || d.text}`);
    }
    return res.result?.value;
  }
  async waitFor(expr, timeout = 15000, label = expr) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      try {
        if (await this.eval(expr)) return true;
      } catch {}
      await sleep(200);
    }
    throw new Error(`waitFor timed out: ${label}`);
  }
  async goto(url, settle = 2200, waitForExpr = "document.readyState === 'complete' && document.body && document.body.innerText.length > 50") {
    const target = url.startsWith("http") ? url : BASE + url;
    this.step = url;
    const prev = this.eval("window.__ppNavId || 0").catch(() => 0);
    await this.send("Page.navigate", { url: target });
    await sleep(500);
    const t0 = Date.now();
    while (Date.now() - t0 < 20000) {
      try {
        if (await this.eval(waitForExpr)) break;
      } catch {}
      await sleep(250);
    }
    await sleep(settle);
    await prev;
  }
  async clickText(text, selector = "button, a, [role=tab], [role=button]") {
    const ok = await this.eval(`(() => {
      const norm = (s) => (s || "").replace(/\\s+/g, " ").trim();
      const want = norm(${JSON.stringify(text)});
      const els = [...document.querySelectorAll(${JSON.stringify(selector)})].filter((e) => e.offsetParent !== null && !e.disabled);
      const el = els.find((e) => norm(e.innerText) === want) || els.find((e) => norm(e.innerText).includes(want)) || els.find((e) => norm(e.getAttribute("aria-label")) === want) || els.find((e) => norm(e.getAttribute("title")) === want);
      if (!el) return false;
      el.scrollIntoView({ block: "center", inline: "center" });
      el.click();
      return true;
    })()`);
    if (!ok) throw new Error(`clickText: no visible clickable element containing "${text}"`);
    await sleep(450);
  }
  async setInput(selector, value) {
    const ok = await this.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
      el.focus();
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`);
    if (!ok) throw new Error(`setInput: selector not found ${selector}`);
    await sleep(120);
  }
  async text(selector = "body") {
    return (await this.eval(`(document.querySelector(${JSON.stringify(selector)}) || document.body).innerText || ""`)) || "";
  }
  async hasText(s) {
    return await this.eval(`(document.body.innerText || "").replace(/\\s+/g, " ").includes(${JSON.stringify(s.replace(/\s+/g, " "))})`);
  }
  async key(key) {
    await this.send("Input.dispatchKeyEvent", { type: "keyDown", key, code: key, windowsVirtualKeyCode: key === "Escape" ? 27 : 0 });
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", key, code: key, windowsVirtualKeyCode: key === "Escape" ? 27 : 0 });
    await sleep(350);
  }
  async shot(name) {
    try {
      const res = await this.send("Page.captureScreenshot", { format: "png" });
      fs.mkdirSync(SHOTS, { recursive: true });
      fs.writeFileSync(path.join(SHOTS, `${name}.png`), Buffer.from(res.data, "base64"));
    } catch (e) {
      console.log(`  (screenshot ${name} failed: ${e.message})`);
    }
  }
  drainIssues() {
    const out = this.issues.splice(0);
    allIssues.push(...out);
    return out;
  }
}

async function main() {
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), "pp-chrome-"));
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${userDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--disable-extensions",
      "--disable-background-networking",
      "--window-size=1440,900",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  let ws;
  try {
    await waitForJson(`http://127.0.0.1:${PORT}/json/version`);
    const target = await (
      await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" })
    ).json();
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.addEventListener("open", res, { once: true });
      ws.addEventListener("error", rej, { once: true });
    });
    const page = new Page(ws);
    await page.init();

    /* ------------------------------ Landing ------------------------------ */
    console.log("\n== Landing page (headless Chrome) ==");
    await page.goto("/", 3200);
    let t = await page.text("body");
    check("Landing renders hero headline", /Transform\s+Student\s+Feedback\s+Into\s+Meaningful\s+Growth/.test(t.replace(/\s+/g, " ")), t.slice(0, 120));
    check("Landing renders subheadline", await page.hasText("A smarter, faster, and more intelligent platform"));
    check("Landing renders FAQ section", await page.hasText("Frequently Asked") || (await page.hasText("Have questions")) || (await page.hasText("FAQ")));
    check("Landing renders footer", await page.hasText("PAVAN POLAKA"));
    check("Landing renders contact form", !!(await page.eval(`!!document.querySelector('form')`)));
    check("Landing has no horizontal overflow at 1440px", await page.eval(`document.documentElement.scrollWidth <= window.innerWidth + 1`), `scrollW ${await page.eval("document.documentElement.scrollWidth")}`);
    await page.shot("01-landing-desktop");
    await page.viewport(390, 844);
    await sleep(700);
    check("Landing no horizontal overflow at 390px", await page.eval(`document.documentElement.scrollWidth <= window.innerWidth + 1`), `scrollW ${await page.eval("document.documentElement.scrollWidth")}`);
    await page.shot("02-landing-mobile");
    await page.viewport(1440, 900);

    /* ---------------------------- Admin login ---------------------------- */
    console.log("\n== Admin login via UI ==");
    await page.goto("/admin/login", 1800, `!!document.querySelector('#login-email')`);
    await page.setInput("#login-email", "admin@pavanpolaka.com");
    await page.setInput("#login-password", "wrong-password");
    await page.clickText("Sign in", "button[type=submit]");
    await sleep(1200);
    const wrongText = await page.text("body");
    check("Wrong password shows error message in UI", /invalid|incorrect|wrong/i.test(wrongText), wrongText.slice(0, 160).replace(/\n/g, " | "));
    await page.setInput("#login-password", "Admin@123");
    await page.clickText("Sign in", "button[type=submit]");
    try {
      await page.waitFor(`location.pathname === "/admin"`, 15000);
    } catch {}
    await sleep(2800);
    check("Admin login navigates to /admin", (await page.eval("location.pathname")) === "/admin", await page.eval("location.pathname"));
    t = await page.text("body");
    check("Admin dashboard renders content", /Total Students|Overview|Active Feedback/i.test(t) && t.length > 400, t.slice(0, 140).replace(/\n/g, " | "));
    await page.shot("03-admin-overview");
    let issues = page.drainIssues();
    if (issues.length) console.log("  [issues after admin login]", JSON.stringify(issues).slice(0, 900));

    /* --------------------------- Admin pages ---------------------------- */
    console.log("\n== Admin pages via UI ==");
    const adminPages = [
      ["/admin/feedback", ["Feedback Management", "New feedback form"]],
      ["/admin/builder", ["Question Builder", "Open in builder"]],
      ["/admin/students", ["Students", "Add student", "Total students"]],
      ["/admin/courses", ["Courses", "Add course"]],
      ["/admin/batches", ["Batches", "Add batch"]],
      ["/admin/responses", ["Responses", "CSV", "Excel"]],
      ["/admin/analytics", ["Analytics"]],
      ["/admin/reports", ["Reports", "Generate"]],
      ["/admin/notifications", ["Notifications", "Alerts", "Compose"]],
      ["/admin/settings", ["Settings", "Profile", "Academic years", "Activity log"]],
    ];
    for (const [p, expects] of adminPages) {
      await page.goto(p, 2600);
      t = await page.text("body");
      const missing = [];
      for (const e of expects) if (!(await page.hasText(e))) missing.push(e);
      check(`${p} renders (${expects.join(", ")})`, missing.length === 0 && t.length > 300, missing.length ? `missing: ${missing.join(", ")}` : `len ${t.length}`);
      check(`${p} no horizontal overflow at 1440px`, await page.eval(`document.documentElement.scrollWidth <= window.innerWidth + 1`), `scrollW ${await page.eval("document.documentElement.scrollWidth")}`);
      issues = page.drainIssues();
      if (issues.length) console.log(`  [issues on ${p}]`, JSON.stringify(issues).slice(0, 1100));
    }

    // Screenshots + deep interactions
    await page.goto("/admin/students", 2500);
    await page.shot("04-admin-students");
    await page.clickText("Add student");
    await sleep(500);
    check("Students: Add student opens modal", await page.hasText("Add a new student"));
    await page.shot("05-admin-student-modal");
    await page.clickText("Cancel");
    await sleep(500);
    check("Students: Cancel closes modal", !(await page.hasText("Add a new student")));
    issues = page.drainIssues();
    if (issues.length) console.log("  [issues students interaction]", JSON.stringify(issues).slice(0, 1100));

    await page.goto("/admin/analytics", 3200);
    const charts = await page.eval(`document.querySelectorAll('.recharts-surface, svg.recharts-surface').length`);
    check("Analytics renders charts (SVG)", charts >= 2, `svg count ${charts}`);
    await page.shot("06-admin-analytics");
    issues = page.drainIssues();
    if (issues.length) console.log("  [issues analytics]", JSON.stringify(issues).slice(0, 1100));

    await page.goto("/admin/feedback", 2400);
    await page.shot("07-admin-feedback");

    // Builder for the seeded draft form
    const draftId = await page.eval(`fetch('/api/admin/forms').then(r => r.json()).then(d => (d.forms.find(f => f.status === 'DRAFT') || d.forms[0]).id)`);
    await page.goto(`/admin/builder/${draftId}`, 3200, `document.body.innerText.length > 200`);
    t = await page.text("body");
    check("Builder loads a seeded form", /Design & settings|Question|Add question|Preview/i.test(t), t.slice(0, 160).replace(/\n/g, " | "));
    check("Builder shows question cards", (await page.eval(`document.querySelectorAll('[data-question-id], [draggable="true"]').length`)) > 0 || /Question \d+|Required|Untitled/i.test(t), "no question markers found");
    await page.shot("08-admin-builder");
    // switch to preview tab
    try {
      const clicked = await page.eval(`(() => { const b = [...document.querySelectorAll('button')].find(x => (x.innerText||'').trim() === 'Preview'); if (b) { b.click(); return true; } return false; })()`);
      await sleep(900);
      check("Builder: Preview tab switches", clicked === true && (await page.hasText("Previewing") || await page.hasText("Submit") || await page.hasText("Start")));
      await page.shot("09-admin-builder-preview");
    } catch (e) {
      check("Builder: Preview tab switches", false, e.message);
    }
    issues = page.drainIssues();
    if (issues.length) console.log("  [issues builder]", JSON.stringify(issues).slice(0, 1400));

    // Notifications tab interaction
    await page.goto("/admin/notifications", 2400);
    await page.clickText("Compose", "button");
    await sleep(600);
    check("Notifications: Compose tab opens form", await page.hasText("New announcement"));
    await page.shot("10-admin-notifications-compose");
    await page.clickText("Contact inquiries", "button");
    await sleep(600);
    check("Notifications: inquiries tab renders", (await page.hasText("Contact inquiries")) && ((await page.hasText("No inquiries")) || (await page.hasText("Search name")) || (await page.hasText("New"))));
    issues = page.drainIssues();
    if (issues.length) console.log("  [issues notifications]", JSON.stringify(issues).slice(0, 1200));

    // Settings tabs interaction
    await page.goto("/admin/settings", 2400);
    await page.clickText("Security", "button");
    await sleep(500);
    check("Settings: Security tab shows password form", await page.hasText("Change password"));
    await page.clickText("Academic years", "button");
    await sleep(600);
    check("Settings: Academic years tab renders", (await page.hasText("Add academic year")) && ((await page.hasText("Make active")) || (await page.hasText("In use")) || (await page.hasText("Active"))));
    await page.shot("11-admin-settings-years");
    await page.clickText("Activity log", "button");
    await sleep(600);
    check("Settings: Activity log renders events", (await page.hasText("Signed in to admin workspace")) || (await page.hasText("Created feedback form")) || (await page.hasText("Exported")), "no known audit events found");
    issues = page.drainIssues();
    if (issues.length) console.log("  [issues settings]", JSON.stringify(issues).slice(0, 1200));

    // Responsive spot-check
    await page.viewport(390, 844);
    await page.goto("/admin", 2200);
    check("Admin overview no horizontal overflow at 390px", await page.eval(`document.documentElement.scrollWidth <= window.innerWidth + 2`), `scrollW ${await page.eval("document.documentElement.scrollWidth")}`);
    await page.shot("12-admin-mobile");
    await page.viewport(1440, 900);

    /* --------------------------- Student UI ----------------------------- */
    console.log("\n== Student login via UI ==");
    await page.goto("/login", 1800, `!!document.querySelector('#login-email')`);
    await page.setInput("#login-email", "student@pavanpolaka.com");
    await page.setInput("#login-password", "Student@123");
    await page.clickText("Sign in", "button[type=submit]");
    try {
      await page.waitFor(`location.pathname === "/student"`, 15000);
    } catch {}
    await sleep(2600);
    check("Student login navigates to /student", (await page.eval("location.pathname")) === "/student", await page.eval("location.pathname"));
    t = await page.text("body");
    check("Student dashboard renders", /Aarav|Pending|Upcoming|Completed/i.test(t) && t.length > 300, t.slice(0, 140).replace(/\n/g, " | "));
    await page.shot("13-student-dashboard");
    issues = page.drainIssues();
    if (issues.length) console.log("  [issues student login]", JSON.stringify(issues).slice(0, 1200));

    for (const p of ["/student/history", "/student/notifications", "/student/profile"]) {
      await page.goto(p, 2400);
      t = await page.text("body");
      check(`${p} renders`, t.length > 250, `len ${t.length}`);
      issues = page.drainIssues();
      if (issues.length) console.log(`  [issues ${p}]`, JSON.stringify(issues).slice(0, 1100));
    }
    await page.goto("/student/profile", 2200);
    await page.shot("14-student-profile");

    // Runner UI: open the top pending form from the student dashboard and walk into it
    await page.goto("/student", 2600);
    const pendingHref = await page.eval(`(() => { const a = [...document.querySelectorAll('a[href^="/student/feedback/"]')].find(x => /Start|Resume/i.test(x.innerText || "")); return a ? a.getAttribute("href") : null; })()`);
    if (pendingHref) {
      await page.eval(`(() => { const a = [...document.querySelectorAll('a[href^="/student/feedback/"]')].find(x => /Start|Resume/i.test(x.innerText || "")); a.click(); return true; })()`);
      await sleep(3000);
      t = await page.text("body");
      check("Dashboard pending CTA navigates to runner", (await page.eval("location.pathname")).startsWith("/student/feedback/"), await page.eval("location.pathname"));
      check("Runner welcome screen renders", /Start|Resume|question/i.test(t) && t.length > 120, t.slice(0, 160).replace(/\\n/g, " | "));
      await page.shot("15-student-runner-welcome");
      const started = await page.eval(`(() => { const b = [...document.querySelectorAll('button')].find(x => /^(start|resume) feedback$/i.test((x.innerText||"").trim())); if (b) { b.click(); return b.innerText.trim(); } return null; })()`);
      check("Runner: Start button found & clicked", !!started, String(started));
      await sleep(2200);
      t = await page.text("body");
      await page.shot("16-student-runner-question");
      check("Runner: question screen appears after Start", /Question\\s+\\d+\\s+of\\s+\\d+/i.test(t) && t.length > 120, t.slice(0, 220).replace(/\\n/g, " | "));
      issues = page.drainIssues();
      if (issues.length) console.log("  [issues runner]", JSON.stringify(issues).slice(0, 1400));
    } else {
      check("Dashboard has a pending feedback CTA", false, "no pending form link found");
    }

    /* ----------------------- Summary of browser issues ------------------- */
    console.log("\n== Browser console / runtime issues ==");
    if (allIssues.length === 0) {
      console.log("  none");
    } else {
      const uniq = [];
      for (const i of allIssues) {
        const key = `${i.kind}::${i.text}`;
        if (!uniq.find((u) => `${u.kind}::${u.text}` === key)) uniq.push(i);
      }
      for (const u of uniq.slice(0, 25)) console.log(`  [${u.kind}] @${u.step}: ${u.text}`);
      check("No browser console errors/warnings or runtime exceptions", false, `${allIssues.length} issue(s)`);
    }
    check("Headless browser had zero runtime exceptions", !allIssues.some((i) => i.kind === "exception"), JSON.stringify(allIssues.filter((i) => i.kind === "exception").slice(0, 3)));
  } finally {
    try {
      ws?.close();
    } catch {}
    try {
      chrome.kill();
    } catch {}
    await sleep(400);
    try {
      fs.rmSync(userDir, { recursive: true, force: true });
    } catch {}
  }
}

main()
  .catch((e) => {
    failures.push(`UNCAUGHT ${e.message}`);
    console.log(`\nUNCAUGHT ${e.stack || e.message}`);
  })
  .finally(() => {
    console.log(`\n================ BROWSER RESULT ================`);
    console.log(`Passed: ${passed}  Failed: ${failures.length}`);
    for (const f of failures) console.log(`  - ${f}`);
    process.exitCode = failures.length ? 1 : 0;
  });
