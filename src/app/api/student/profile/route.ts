import { handler, readJson, json } from "@/lib/api";
import { requireStudentApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { studentProfileSchema } from "@/lib/validation";

export const PATCH = handler(async (req: Request) => {
  const session = await requireStudentApi();
  const parsed = studentProfileSchema.parse(await readJson(req));
  const updated = await prisma.student.update({
    where: { id: session.sub },
    data: { name: parsed.name, phone: parsed.phone || null },
    select: { id: true, name: true, phone: true },
  });
  return json({ student: updated });
});
