import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  const serviceUrl = process.env.PDF_SERVICE_URL;
  let pdfStatus = "unknown";
  let pdfOk = false;

  if (serviceUrl) {
    try {
      const response = await fetch(`${serviceUrl.replace(/\/$/, "")}/health`, {
        signal: AbortSignal.timeout(5_000),
        cache: "no-store",
      });
      pdfOk = response.ok;
      pdfStatus = response.ok ? "ok" : "degraded";
    } catch {
      pdfStatus = "unreachable";
    }
  } else {
    pdfStatus = "not_configured";
  }

  const status = pdfOk ? 200 : 503;
  return NextResponse.json(
    {
      status: pdfOk ? "ok" : "degraded",
      pdf: pdfStatus,
      redis: process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN ? "configured" : "local_fallback",
    },
    { status },
  );
}
