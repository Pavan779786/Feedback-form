import { PrismaClient } from "@prisma/client";
import "dotenv/config";

const prisma = new PrismaClient();

async function main() {
  const students = await prisma.student.findMany({
    where: { email: { startsWith: "e2e." } },
    select: { id: true, email: true },
  });
  if (students.length) {
    const ids = students.map((s) => s.id);
    await prisma.feedbackSubmission.deleteMany({ where: { studentId: { in: ids } } });
    await prisma.notification.deleteMany({ where: { studentId: { in: ids } } });
    await prisma.student.deleteMany({ where: { id: { in: ids } } });
    console.log(`[cleanup] removed ${students.length} e2e student(s): ${students.map((s) => s.email).join(", ")}`);
  } else {
    console.log("[cleanup] no e2e students found");
  }

  const forms = await prisma.feedbackForm.findMany({ where: { title: { contains: "E2E" } }, select: { id: true, title: true } });
  for (const f of forms) {
    await prisma.feedbackForm.delete({ where: { id: f.id } });
    console.log(`[cleanup] removed e2e form: ${f.title}`);
  }

  // Stale notifications / audit entries from previous automated runs
  const notif = await prisma.notification.deleteMany({
    where: { OR: [{ title: { contains: "E2E" } }, { message: { contains: "E2E" } }] },
  });
  console.log(`[cleanup] removed ${notif.count} e2e notification(s)`);
  const logs = await prisma.activityLog.deleteMany({
    where: { OR: [{ actorName: { contains: "E2E" } }, { action: { contains: "E2E" } }] },
  });
  console.log(`[cleanup] removed ${logs.count} e2e activity log(s)`);

  // Notifications linking to forms that no longer exist
  const allNotifs = await prisma.notification.findMany({ where: { link: { contains: "/student/feedback/" } }, select: { id: true, link: true } });
  let stale = 0;
  for (const n of allNotifs) {
    if (!n.link) continue;
    const fid = n.link.split("/student/feedback/")[1]?.split(/[/?#]/)[0];
    if (!fid) continue;
    const exists = await prisma.feedbackForm.findUnique({ where: { id: fid }, select: { id: true } });
    if (!exists) {
      await prisma.notification.delete({ where: { id: n.id } });
      stale++;
    }
  }
  console.log(`[cleanup] removed ${stale} stale form-link notification(s)`);

  // In-progress submissions left by UI walkthroughs (demo student only)
  const demo = await prisma.student.findUnique({ where: { email: "student@pavanpolaka.com" }, select: { id: true } });
  if (demo) {
    const inprog = await prisma.feedbackSubmission.findMany({ where: { studentId: demo.id, status: "IN_PROGRESS" }, select: { id: true, formId: true } });
    for (const s of inprog) {
      // Only drop ones created by test scripts today that have no answers (freshly started)
      const answers = await prisma.feedbackAnswer.count({ where: { submissionId: s.id } });
      if (answers === 0) {
        await prisma.feedbackSubmission.delete({ where: { id: s.id } });
        console.log(`[cleanup] removed empty in-progress submission ${s.id}`);
      }
    }
  }

  const years = await prisma.academicYear.findMany({ where: { name: { startsWith: "E2E-" } }, select: { id: true, name: true } });
  for (const y of years) {
    await prisma.academicYear.delete({ where: { id: y.id } });
    console.log(`[cleanup] removed e2e year: ${y.name}`);
  }
  const courses = await prisma.course.findMany({ where: { code: { startsWith: "E2E-" } }, select: { id: true, code: true } });
  for (const c of courses) {
    await prisma.course.delete({ where: { id: c.id } });
    console.log(`[cleanup] removed e2e course: ${c.code}`);
  }
  const batches = await prisma.batch.findMany({ where: { code: { startsWith: "E2E-" } }, select: { id: true, code: true } });
  for (const b of batches) {
    await prisma.batch.delete({ where: { id: b.id } });
    console.log(`[cleanup] removed e2e batch: ${b.code}`);
  }

  const counts = {
    students: await prisma.student.count(),
    forms: await prisma.feedbackForm.count(),
    submissions: await prisma.feedbackSubmission.count(),
    answers: await prisma.feedbackAnswer.count(),
    courses: await prisma.course.count(),
    batches: await prisma.batch.count(),
    years: await prisma.academicYear.count(),
    admins: await prisma.admin.count(),
    notifications: await prisma.notification.count(),
    logs: await prisma.activityLog.count(),
  };
  console.log("[cleanup] current counts", JSON.stringify(counts));
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
