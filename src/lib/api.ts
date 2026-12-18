import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status = 400, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function json<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function errorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message, details: error.details }, { status: error.status });
  }
  if (error instanceof ZodError) {
    const first = error.issues[0];
    return NextResponse.json(
      { error: first ? `${first.path.join(".") || "Input"}: ${first.message}` : "Invalid input", details: error.flatten() },
      { status: 422 },
    );
  }
  const status = (error as { status?: number })?.status;
  if (status === 401) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (status === 403) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (status === 404) return NextResponse.json({ error: "Not found" }, { status: 404 });
  console.error("[api]", error);
  const raw = (error as Error)?.message || "";
  const name = (error as Error)?.name || "";
  if (raw.includes("AUTH_SECRET is not configured")) {
    return NextResponse.json({ error: "Server configuration error: AUTH_SECRET is not set." }, { status: 500 });
  }
  if (
    name.includes("PrismaClientInitializationError") ||
    /can't reach database server|database server at|tenant or user not found|connection (refused|terminated|closed)|ECONNREFUSED|ENOTFOUND|P1001|P1000|P1017|P2021/i.test(raw)
  ) {
    return NextResponse.json(
      {
        error:
          "Database is unavailable. Check that DATABASE_URL points to a running PostgreSQL database and that the schema has been pushed.",
      },
      { status: 503 },
    );
  }
  const message = process.env.NODE_ENV === "production" ? "Something went wrong" : raw || "Something went wrong";
  return NextResponse.json({ error: message }, { status: 500 });
}

/** Wraps a route handler with consistent error handling. */
export function handler<Ctx = unknown>(fn: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (req: Request, ctx: Ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export async function readJson(req: Request) {
  try {
    return await req.json();
  } catch {
    throw new ApiError("Invalid JSON body", 400);
  }
}

export function parsePagination(url: URL, defaultSize = 10) {
  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const rawSize = Number(url.searchParams.get("pageSize") || defaultSize) || defaultSize;
  const pageSize = Math.min(100, Math.max(1, rawSize));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}
