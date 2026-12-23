import { toNextJsHandler } from "better-auth/next-js";
import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { consumeRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const handlers = toNextJsHandler(auth);

export const GET = handlers.GET;

export async function POST(request: NextRequest): Promise<Response> {
  if (new URL(request.url).pathname.endsWith("/sign-in/email")) {
    let body: unknown;
    try {
      body = await request.clone().json();
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }

    if (body && typeof body === "object" && "email" in body && typeof body.email === "string") {
      const email = body.email.trim().toLowerCase();
      const ip = request.headers.get("x-forwarded-for")?.trim() || "unknown";
      if (!(await consumeRateLimit("admin-login-account", `${ip}:${email}`, 10, 15 * 60))) {
        return Response.json(
          { code: "TOO_MANY_REQUESTS", message: "Too many sign-in attempts." },
          { status: 429, headers: { "X-Retry-After": "900" } },
        );
      }
    }
  }

  return handlers.POST(request);
}
