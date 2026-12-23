import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { anonymizeClosedRequests } from "@/lib/anonymization";
import { pruneExpiredRateLimits } from "@/lib/rate-limit";

export const runtime = "nodejs";

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  const expected = secret ? `Bearer ${secret}` : "";
  const providedBytes = Buffer.from(authorization);
  const expectedBytes = Buffer.from(expected);
  return Boolean(secret && secret.length >= 32) &&
    providedBytes.length === expectedBytes.length &&
    timingSafeEqual(providedBytes, expectedBytes);
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    let anonymized = 0;
    for (let batch = 0; batch < 10; batch += 1) {
      const count = await anonymizeClosedRequests();
      anonymized += count;
      if (count < 500) break;
    }
    const expiredRateLimits = await pruneExpiredRateLimits();
    return NextResponse.json({ anonymized, expiredRateLimits });
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "unknown";
    console.error("Scheduled maintenance failed.", { code });
    return NextResponse.json({ error: "Maintenance failed" }, { status: 500 });
  }
}
