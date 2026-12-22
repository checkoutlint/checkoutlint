import { insertInterestLead, queryGlobalBenchmarkStats } from "../db/repository.js";
import type { WorkerEnv } from "../types.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const STATS_KV_KEY = "agg:stats:v1";

export async function handleGlobalStats(env: WorkerEnv): Promise<Response> {
  const cached = await env.SCAN_CACHE.get(STATS_KV_KEY, "text");
  if (cached) {
    return new Response(cached, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=300, s-maxage=1800",
        "X-KV-Cache": "HIT",
      },
    });
  }

  const stats = await queryGlobalBenchmarkStats(env.DB);
  const body = JSON.stringify({
    rubricVersion: env.RUBRIC_VERSION ?? "2026.4",
    computedAt: new Date().toISOString(),
    stats,
  });

  try {
    await env.SCAN_CACHE.put(STATS_KV_KEY, body, { expirationTtl: 300 });
  } catch {
    // Non-fatal KV write failure
  }

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=1800",
      "X-KV-Cache": "MISS",
    },
  });
}

export async function handleInterestLead(request: Request, env: WorkerEnv): Promise<Response> {
  let body: {
    planTier?: string;
    workEmail?: string;
    primaryDomain?: string;
    notes?: string;
  } = {};

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "INVALID_JSON", message: "Invalid JSON payload." }, { status: 400 });
  }

  const email = (body.workEmail ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 200) {
    return Response.json(
      { error: "INVALID_EMAIL", message: "Provide a valid work email address." },
      { status: 400 }
    );
  }

  const planTier =
    body.planTier === "agency" || body.planTier === "enterprise" ? body.planTier : "pro_monitor";
  const primaryDomain = body.primaryDomain?.trim().slice(0, 120) || null;
  const notes = body.notes?.trim().slice(0, 600) || null;
  const id = crypto.randomUUID();

  await insertInterestLead(env.DB, {
    id,
    planTier,
    workEmail: email,
    primaryDomain,
    notes,
  });

  console.log(JSON.stringify({ event: "interest_lead_saved", planTier, hasDomain: Boolean(primaryDomain) }));

  return Response.json(
    {
      ok: true,
      id,
      planTier,
      message: "Request recorded. We will contact you when onboarding opens for your selected tier.",
    },
    { status: 201 }
  );
}
