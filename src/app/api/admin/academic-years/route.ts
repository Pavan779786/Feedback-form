import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { academicYearSchema } from "@/lib/validation";
import { logActivity } from "@/lib/audit";
import { Prisma } from "@prisma/client";

export const GET = handler(async () => {
  await requireAdminApi();
  const years = await prisma.academicYear.findMany({
    include: { _count: { select: { courses: true, batches: true } } },
    orderBy: { startDate: "desc" },
  });
  return json({ years });
});

export const POST = handler(async (req: Request) => {
  const session = await requireAdminApi();
  const parsed = academicYearSchema.parse(await readJson(req));
  try {
    const created = await prisma.$transaction(async (tx) => {
      if (parsed.isActive) await tx.academicYear.updateMany({ data: { isActive: false } });
      return tx.academicYear.create({
        data: { name: parsed.name, startDate: new Date(parsed.startDate), endDate: new Date(parsed.endDate), isActive: parsed.isActive ?? false },
      });
    });
    await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, "Created academic year", "AcademicYear", created.id, { name: created.name });
    return json({ year: created }, { status: 201 });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ApiError("An academic year with this name already exists", 409);
    throw e;
  }
});
