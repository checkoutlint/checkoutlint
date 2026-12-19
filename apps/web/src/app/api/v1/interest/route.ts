import { proxyToScanner } from "@/lib/cf-bridge";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text();
  const svcRes = await proxyToScanner("/api/v1/interest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: rawBody,
  });
  if (svcRes) return svcRes;

  // Local dev fallback validation
  try {
    const body = JSON.parse(rawBody) as { workEmail?: string; planTier?: string };
    if (!body.workEmail || !body.workEmail.includes("@")) {
      return Response.json(
        { error: "INVALID_EMAIL", message: "Provide a valid work email address." },
        { status: 400 }
      );
    }
    return Response.json(
      {
        ok: true,
        planTier: body.planTier ?? "pro_monitor",
        message: "Request recorded (local mode).",
      },
      { status: 201 }
    );
  } catch {
    return Response.json({ error: "INVALID_JSON", message: "Invalid JSON payload." }, { status: 400 });
  }
}
