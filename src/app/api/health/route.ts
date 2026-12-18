import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Deployment health check — open /api/health after deploying to confirm that
 * the runtime environment variables and the hosted database are wired up.
 */
export async function GET() {
  const env = {
    databaseUrl: Boolean(process.env.DATABASE_URL),
    directUrl: Boolean(process.env.DIRECT_URL),
    authSecret: Boolean(process.env.AUTH_SECRET),
    appUrl: Boolean(process.env.APP_URL || process.env.URL),
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
    const [admins, students, forms] = await Promise.all([
      prisma.admin.count(),
      prisma.student.count(),
      prisma.feedbackForm.count(),
    ]);
    return NextResponse.json(
      { ok: true, database: "connected", env, counts: { admins, students, forms } },
      { status: 200 },
    );
  } catch (error) {
    console.error("[health] database check failed", error);
    return NextResponse.json(
      {
        ok: false,
        database: "unavailable",
        env,
        error:
          process.env.NODE_ENV === "production"
            ? "Database connection failed. Check DATABASE_URL and that the schema has been pushed."
            : (error as Error)?.message || "Database connection failed",
      },
      { status: 503 },
    );
  }
}
