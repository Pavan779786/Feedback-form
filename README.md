<<<<<<< HEAD
# PAVAN POLAKA — Student Feedback Management System

A complete, production-grade feedback platform for institutes: a cinematic marketing site, a secure admin workspace for building and analysing feedback, and a focused one-question-at-a-time student portal. Everything is wired to a real PostgreSQL database — there is no mock data in the application.

Built with **Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Framer Motion · Recharts · Prisma · PostgreSQL**.

---

## Highlights

### Public website (`/`)
- Animated hero with the headline **“Transform Student Feedback Into Meaningful Growth.”**, floating glass cards, live counters and an animated admin dashboard preview.
- Platform overview, feature grid, admin & student experience previews, real-time analytics, how-it-works timeline, “Why choose” section, FAQ accordion, working contact form (stored in PostgreSQL and delivered to the admin inbox) and footer.
- Fully responsive, custom cursor glow, particles, scroll reveals, 3D tilt cards and `prefers-reduced-motion` support.

### Admin workspace (`/admin`)
- **Overview** — Total Students, Active Forms, Total Responses, Pending Responses, Average Rating and Participation Rate, computed live from the database, with 7/30/90-day/custom date filters and charts.
- **Feedback Management** — filter by status, search, create forms, publish/unpublish, duplicate, delete, open previews and jump into the builder.
- **Question Builder** — drag-and-drop ordering (`framer-motion` `Reorder`), 12 question types, add / edit / duplicate / delete questions, required toggles, descriptions, options, section breaks, conditional logic, themes, welcome & thank-you screens, audience targeting, deadlines, draft save, publish and a live preview.
- **Students** — search, filter by course/batch, sort, paginate, add/edit/delete, detail view with history and pending forms, CSV/Excel import with downloadable template, and bulk-friendly data handling.
- **Courses** — cards with faculty, department, credits, enrolled counts and linked batches; full CRUD.
- **Batches** — section, year, strength, course and academic-year assignment; full CRUD and links to filtered students.
- **Responses** — explorer across all submissions with search, form/status/course/batch/date filters, sorting, pagination, answer-by-answer detail modal, delete and CSV / Excel / PDF export.
- **Analytics** — rating distribution, submission trend, course performance, question-level breakdowns, sentiment and NPS-style metrics for the selected period.
- **Reports** — report builder for response exports and analytics summaries in CSV, Excel (`.xlsx`) or PDF; recent exports are tracked in the audit log.
- **Notifications** — alerts inbox (mark read / mark all), compose announcements to all students, a course or a batch with live preview, contact inquiries (read/delete), and a sent archive.
- **Settings** — profile, password change, academic years (create, edit, activate, delete) and a filterable activity log.

### Student portal (`/student`)
- Secure login, profile and password management.
- Dashboard with pending, in-progress, upcoming and completed feedback plus personal stats.
- Full-screen feedback runner: welcome screen → one question at a time → review → animated success screen. Autosaves after every answer, resumes where the student left off, supports keyboard navigation, progress tracking and conditional question visibility.
- Notifications centre and complete submission history.

### Backend
- REST API routes under `src/app/api` for every screen and action.
- JWT sessions (`jose`, HS256) stored in `httpOnly`, `sameSite=lax` cookies (`pp_admin_session`, `pp_student_session`), 7-day expiry; passwords hashed with `bcryptjs`; in-memory login throttling; route protection via `src/middleware.ts`.
- Zod validation on every write endpoint, consistent error envelope (`{ error }`), audit logging of key actions.
- Exports generated server-side: CSV, Excel via `exceljs` and PDF via `jspdf` + `jspdf-autotable`.
- Anonymous forms never attach a student's identity to answers in responses, exports or analytics.

---

## Demo credentials

| Role    | Email                     | Password      | Entry point   |
| ------- | ------------------------- | ------------- | ------------- |
| Admin   | `admin@pavanpolaka.com`   | `Admin@123`   | `/admin/login` |
| Student | `student@pavanpolaka.com` | `Student@123` | `/login`       |

The login screens also include an **Auto-fill** button for the demo credentials.

The seeded demo student (Aarav Sharma, CSE 2026 · Section A) has submitted the closed forms, has live pending forms and one scheduled upcoming form.

---

## Tech stack

| Layer      | Choices |
| ---------- | ------- |
| Framework  | Next.js 15.5 (App Router, server components, route handlers) |
| UI         | React 19, Tailwind CSS v4, Framer Motion 12, Lucide icons, Recharts |
| Data       | Prisma 6 + PostgreSQL (local embedded Postgres via `embedded-postgres`) |
| Auth       | `jose` (JWT), `bcryptjs` |
| Validation | Zod |
| Exports    | `exceljs`, `jspdf`, `jspdf-autotable`, hand-written CSV |
| Tooling    | TypeScript 5.9, `tsx`, `dotenv` |

---

## Getting started

### Prerequisites
- Node.js 20+ and npm
- Windows, macOS or Linux — **no external PostgreSQL server is required**; the project ships a controller for an embedded local PostgreSQL instance.

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

`.env` is **not committed** (it contains secrets). Copy the template and fill in your hosted PostgreSQL URLs:

```bash
cp .env.example .env
```

| Variable       | Purpose                                                                 |
| -------------- | ----------------------------------------------------------------------- |
| `DATABASE_URL` | Pooled PostgreSQL connection string used by the app at runtime          |
| `DIRECT_URL`   | Direct PostgreSQL connection string used by `prisma db push` / seed     |
| `AUTH_SECRET`  | Secret used to sign session JWTs (generate a long random hex string)    |
| `APP_URL`      | Public base URL of the app (optional on Netlify — `URL` is used instead) |
| `PG_PORT`, `PG_USER`, `PG_PASSWORD`, `PG_DATABASE` | Optional values for the local embedded PostgreSQL controller |

A hosted Prisma Postgres database is already provisioned for this project; its connection strings are in the local `.env` (and `.env.netlify` for importing into Netlify). Open the claim link from the final setup notes before the deletion date to keep it permanently for free.

> Generate a production `AUTH_SECRET` with:
> `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

### 3. Push the schema and seed

```bash
npm run db:sync       # prisma db push + seed (seed skips itself if already seeded)
npm run db:seed:force # reset all data back to the demo dataset
```

You can also run the steps individually:

```bash
npm run db:push       # sync Prisma schema
npm run db:seed       # seed demo data (only if the database is empty)
npm run db:studio     # open Prisma Studio
```

#### Optional: fully local embedded PostgreSQL

If you prefer not to use a hosted database for development, start the bundled embedded PostgreSQL and point `DATABASE_URL` at `127.0.0.1:5433` (see `.env.example`):

```bash
npm run setup         # start embedded PG + db push + seed
npm run db:status     # show database status
npm run db:stop       # stop PostgreSQL
```

The database files live in `.pgdata/` and are git-ignored.

### 4. Run

```bash
npm run dev           # development server → http://localhost:3000
```

Production build:

```bash
npm run build
npm run start         # or: npm run start -- -p 3100
```

`npm run build` runs `prisma generate`, `scripts/deploy-db.mjs` (a no-op locally, but on Netlify it pushes the schema and seeds the hosted database once) and the Next.js production build with TypeScript type-checking (no ESLint config is bundled).

---

## Seeded data

- 2 admins, 72 students, 6 courses, 13 batches, 2 academic years
- 8 feedback forms covering every lifecycle state (live, scheduled, draft, closed) with 225 submissions and 1,315 answers
- Sample notifications, contact messages, audit logs and a draft form complete with section breaks and conditional logic

To reset everything, run `npm run db:seed:force`.

---

## Deploying to Netlify

The project is pre-configured for Netlify (`netlify.toml`, Prisma `rhel-openssl-3.0.x` engine for Netlify Functions, automatic schema sync + first-time seed during the build).

1. **Set environment variables** in **Netlify → Site configuration → Environment variables** (available to Builds and Functions):
   - `DATABASE_URL` — pooled hosted PostgreSQL URL (in `.env` / `.env.netlify`)
   - `DIRECT_URL` — direct hosted PostgreSQL URL (used by `prisma db push` during the build)
   - `AUTH_SECRET` — long random secret (in `.env` / `.env.netlify`)
   - `APP_URL` — optional, e.g. `https://your-site.netlify.app` (Netlify's built-in `URL` is used as a fallback)

   Or import the ready-made file with the Netlify CLI:

   ```bash
   npx netlify-cli login
   npx netlify-cli link
   npx netlify-cli env:import .env.netlify
   ```

2. **Push to GitHub** (`main`). Netlify runs `npm run build`: generates the Prisma client, runs `prisma db push` against `DIRECT_URL`, seeds the database the first time (existing data is preserved on later deploys), then builds Next.js.

3. **Verify the deployment**:
   - Open `https://<your-site>/api/health` — expect `{"ok":true,"database":"connected", ...}`.
   - Sign in with the demo admin (`admin@pavanpolaka.com` / `Admin@123`) and student (`student@pavanpolaka.com` / `Student@123`).

If `/api/health` reports missing environment variables, add them in Netlify and trigger **Clear cache and deploy site**. Never commit `.env` to Git — it is now listed in `.gitignore`.

---

## Project structure

```
prisma/
  schema.prisma            # Admin, Student, Course, Batch, AcademicYear, FeedbackForm,
                           # FeedbackQuestion, QuestionOption, FeedbackSubmission,
                           # FeedbackAnswer, Notification, ActivityLog, ContactMessage
  seed.ts                  # deterministic demo data
scripts/
  db.mjs                   # embedded PostgreSQL controller (optional local DB)
  deploy-db.mjs            # Netlify build hook: db push + idempotent seed
  ensure-build-dir.mjs     # OneDrive build-output guard (see Notes)
  e2e.mjs                  # HTTP end-to-end test suite
  browser-check.mjs        # headless Chrome UI check (raw CDP, no dependencies)
  e2e-cleanup.ts           # removes test records and stale notifications
src/
  app/
    page.tsx               # landing page
    login/                 # student login
    admin/login/           # admin login
    admin/(dashboard)/     # admin pages (overview, feedback, builder, students, courses,
                           # batches, responses, analytics, reports, notifications, settings)
    student/(portal)/      # student dashboard, history, notifications, profile
    student/feedback/[formId]/  # full-screen feedback runner
    preview/[id]/          # admin-only form preview
    api/                   # REST route handlers (admin, student, auth, public contact)
  components/
    landing/               # landing page sections and particles
    admin/                 # admin shell + feature clients
    student/               # student shell, runner, question inputs, clients
    auth/                  # shared login view
    ui/                    # design-system primitives, overlays, charts, effects
    providers/             # toast provider, cursor glow
  lib/
    auth.ts, api.ts, prisma.ts, validation.ts, audit.ts, logic.ts, answers.ts,
    analytics.ts, forms.ts, questions.ts, responses.ts, student.ts, students.ts,
    audience.ts, constants.ts, types.ts, utils.ts, client.ts
  middleware.ts            # route guards for /admin/*, /preview/*, /student/*, /login
```

### Data model notes
- **Question types:** `SINGLE_CHOICE`, `MULTIPLE_CHOICE`, `DROPDOWN`, `MULTIPLE_SELECT`, `STAR_RATING`, `NUMERIC_RATING`, `LINEAR_SCALE`, `NPS`, `YES_NO`, `TEXT`, `LONG_TEXT`, `SECTION`.
- **Section breaks** are stored as `SECTION` questions so they participate in ordering.
- **Conditional logic** is stored as JSON on the question (`{ questionId, operator, value }`) and validated server-side; the student runner evaluates visibility live.
- **Audience targeting:** `ALL`, `COURSE` (one or more courses) or `BATCH` (one or more batches).
- **Answers** keep typed values (`textValue`, `numberValue`, `optionId`, `optionIds`); `averageRating` on a submission is the mean of normalised 0–5 ratings.
- **Form lifecycle:** `DRAFT → PUBLISHED → CLOSED`; publishing validates questions, audience and deadline, and notifies the targeted students in-app.

---

## Verification

With a production server running on port 3100 (`npm run start -- -p 3100`) and the database seeded:

```bash
node scripts/e2e.mjs            # 111 HTTP checks: auth, CRUD, builder, runner, exports, cleanup
node scripts/browser-check.mjs  # 52 headless-Chrome checks: rendering, overflow, interactions
```

- `scripts/e2e.mjs` creates its own temporary records (form, questions, student, course, batch, academic year, announcement, contact message), verifies them end-to-end and deletes them in a `finally` block. Override the target with `E2E_BASE`.
- `scripts/browser-check.mjs` uses Chrome over the DevTools Protocol (no Playwright/Puppeteer dependency). Set `CHROME_PATH` if Chrome is not in the default location; it also checks desktop and mobile layouts for horizontal overflow and captures screenshots to `SHOT_DIR` (defaults to a temp folder).
- If a run is interrupted, `npx tsx scripts/e2e-cleanup.ts` removes leftover E2E records, stale form-link notifications and empty in-progress test submissions.

Type-check on its own:

```bash
npm run typecheck
```

---

## Notes

- **OneDrive on Windows.** When the project lives inside a synced OneDrive folder, Files On-Demand can turn freshly written files in `.next` into cloud placeholders, which makes Next's build cleanup fail with `EINVAL … readlink`. The `prebuild` / `predev` script (`scripts/ensure-build-dir.mjs`) pins `.next` (`attrib +P`) so OneDrive keeps build files hydrated. Nothing else is needed; the script is a no-op on other platforms.
- **Embedded PostgreSQL** is started on `127.0.0.1:5433` and persists in `.pgdata/`. After a machine restart, run `npm run db:start` (or `npm run setup`) before starting the app.
- **No ESLint config is bundled**; `npm run build` performs Next.js type-checking and `npm run typecheck` runs `tsc --noEmit`.
- **Questions or feedback?** Use the contact form on the landing page — messages appear under **Admin → Notifications → Contact inquiries**.
=======
# Feedback-form
>>>>>>> 382be55154830fedfd8f0229509f869735c91b11
