import "server-only";
import { prisma } from "./prisma";

export type Actor = { type: "ADMIN" | "STUDENT" | "SYSTEM"; id?: string | null; name: string };

export async function logActivity(
  actor: Actor,
  action: string,
  entityType?: string,
  entityId?: string,
  meta?: Record<string, unknown>,
) {
  try {
    await prisma.activityLog.create({
      data: {
        actorType: actor.type,
        actorId: actor.id ?? null,
        actorName: actor.name,
        action,
        entityType: entityType ?? null,
        entityId: entityId ?? null,
        meta: meta ? (JSON.parse(JSON.stringify(meta)) as object) : undefined,
      },
    });
  } catch (e) {
    console.error("[activity] failed to log", e);
  }
}
