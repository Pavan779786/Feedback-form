import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const ADMIN_COOKIE = "pp_admin_session";
const STUDENT_COOKIE = "pp_student_session";

async function valid(token: string | undefined, role: "admin" | "student") {
  if (!token || !process.env.AUTH_SECRET) return false;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.AUTH_SECRET));
    return payload.role === role;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (pathname.startsWith("/admin")) {
    const isLogin = pathname === "/admin/login";
    const authed = await valid(req.cookies.get(ADMIN_COOKIE)?.value, "admin");
    if (isLogin && authed) return NextResponse.redirect(new URL("/admin", req.url));
    if (!isLogin && !authed) {
      const url = new URL("/admin/login", req.url);
      if (pathname !== "/admin") url.searchParams.set("next", pathname + search);
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/student") || pathname === "/login") {
    const isLogin = pathname === "/login";
    const authed = await valid(req.cookies.get(STUDENT_COOKIE)?.value, "student");
    if (isLogin && authed) return NextResponse.redirect(new URL("/student", req.url));
    if (!isLogin && !authed) {
      const url = new URL("/login", req.url);
      if (pathname !== "/student") url.searchParams.set("next", pathname + search);
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/student/:path*", "/login"],
};
