import { proxyToScanner } from "@/lib/cf-bridge";

export const dynamic = "force-dynamic";

const ALLOWED_ACTIONS = new Set(["register", "login", "logout"]);

export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> }
): Promise<Response> {
  const { action } = await context.params;
  if (!ALLOWED_ACTIONS.has(action)) {
    return Response.json(
      { error: "NOT_FOUND", message: "Unsupported auth action." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  const bodyText = await request.text();
  const forwardHeaders: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const cookie = request.headers.get("cookie");
  if (cookie) forwardHeaders["Cookie"] = cookie;
  const cfIp = request.headers.get("CF-Connecting-IP");
  if (cfIp) forwardHeaders["CF-Connecting-IP"] = cfIp;

  const svcRes = await proxyToScanner(`/api/v1/auth/${action}`, {
    method: "POST",
    headers: forwardHeaders,
    body: bodyText,
  });

  if (!svcRes) {
    return Response.json(
      {
        error: "SERVICE_UNAVAILABLE",
        message: "Monitoring auth service requires Cloudflare Workers binding.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const headers = new Headers({
    "Content-Type": svcRes.headers.get("content-type") ?? "application/json",
    "Cache-Control": "no-store",
  });

  const setCookie = svcRes.headers.get("set-cookie");
  if (setCookie) {
    headers.set("Set-Cookie", setCookie);
  }

  return new Response(svcRes.body, {
    status: svcRes.status,
    headers,
  });
}
