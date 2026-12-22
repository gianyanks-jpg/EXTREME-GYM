import { NextRequest, NextResponse } from "next/server";

const rolePrefixes: Record<string, string> = {
  admin: "/admin",
  coach: "/coach",
  member: "/member",
};

export function proxy(request: NextRequest) {
  const role = request.cookies.get("gym_role")?.value;
  const pathname = request.nextUrl.pathname;

  for (const [allowedRole, prefix] of Object.entries(rolePrefixes)) {
    if (pathname.startsWith(prefix) && role !== allowedRole) {
      return NextResponse.redirect(new URL(role ? rolePrefixes[role] : "/login", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/coach/:path*", "/member/:path*"],
};
