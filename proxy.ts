import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Security polish:
 * - API routes only accept requests from this app's own origin,
 *   so other websites cannot spend the Gemini/Simli quota.
 * - Basic security headers on every response.
 */
export default function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) {
    const origin = request.headers.get("origin");
    if (origin) {
      try {
        if (new URL(origin).host !== request.nextUrl.host) {
          return NextResponse.json(
            { error: "Ye request is app se nahi aayi." },
            { status: 403 },
          );
        }
      } catch {
        return NextResponse.json(
          { error: "Ye request theek nahi hai." },
          { status: 403 },
        );
      }
    }
  }

  const response = NextResponse.next();
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "same-origin");
  response.headers.set(
    "Permissions-Policy",
    "microphone=(self), camera=(self), geolocation=()",
  );
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
