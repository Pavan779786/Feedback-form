import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi, signSession, setAdminCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { adminProfileSchema } from "@/lib/validation";
import { logActivity } from "@/lib/audit";
import { Prisma } from "@prisma/client";

export const PATCH = handler(async (req: Request) => {
  const session = await requireAdminApi();
  const parsed = adminProfileSchema.parse(await readJson(req));
  const existing = await prisma.admin.findUnique({ where: { id: session.sub } });
  if (!existing) throw new ApiError("Admin not found", 404);
  try {
    const updated = await prisma.admin.update({
      where: { id: session.sub },
      data: { name: parsed.name, email: parsed.email },
      select: { id: true, name: true, email: true, role: true },
    });
    const token = await signSession({ sub: updated.id, role: "admin", name: updated.name, email: updated.email, adminRole: updated.role });
    await setAdminCookie(token);
    await logActivity({ type: "ADMIN", id: updated.id, name: updated.name }, "Updated admin profile");
    return json({ admin: updated });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ApiError("That email is already in use", 409);
    throw e;
  }
});
