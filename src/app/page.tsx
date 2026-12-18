import { prisma } from "@/lib/prisma";
import { LandingPage, type LandingStats } from "@/components/landing/landing-page";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let stats: LandingStats = { students: 0, forms: 0, responses: 0, courses: [] };
  try {
    const [students, forms, responses, courses] = await Promise.all([
      prisma.student.count({ where: { isActive: true } }),
      prisma.feedbackForm.count({ where: { status: "PUBLISHED" } }),
      prisma.feedbackSubmission.count({ where: { status: "SUBMITTED" } }),
      prisma.course.findMany({ select: { code: true }, orderBy: { name: "asc" } }),
    ]);
    stats = { students, forms, responses, courses: courses.map((c) => c.code) };
  } catch {
    // The landing page stays reachable even if the database is still starting up.
  }
  return <LandingPage stats={stats} />;
}
