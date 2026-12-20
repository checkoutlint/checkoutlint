import { proxyToScanner } from "@/lib/cf-bridge";

export const dynamic = "force-dynamic";

async function forwardAppRequest(
  request: Request,
  context: { params: Promise<{ path?: string[] }> }
): Promise<Response> {
  const { path = [] } = await context.params;
  if (path.length === 0 || path.length > 3) {
    return Response.json(
      { error: "NOT_FOUND", message: "Unknown app API path." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  const safeSegments = path.map((seg) => encodeURIComponent(seg));
  const targetPath = `/api/v1/app/${safeSegments.join("/")}`;

  const forwardHeaders: Record<string, string> = {};
  const cookie = request.headers.get("cookie");
  if (cookie) forwardHeaders["Cookie"] = cookie;
  const contentType = request.headers.get("content-type");
  if (contentType) forwardHeaders["Content-Type"] = contentType;
  const cfIp = request.headers.get("CF-Connecting-IP");
  if (cfIp) forwardHeaders["CF-Connecting-IP"] = cfIp;

  const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.method !== "DELETE";
  const body = hasBody ? await request.text() : undefined;

  const svcRes = await proxyToScanner(targetPath, {
    method: request.method,
    headers: forwardHeaders,
    body,
  });

  if (!svcRes) {
    return Response.json(
      {
        error: "SERVICE_UNAVAILABLE",
        message: "Monitoring dashboard API requires Cloudflare Workers binding.",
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

export async function GET(
  request: Request,
  context: { params: Promise<{ path?: string[] }> }
): Promise<Response> {
  return forwardAppRequest(request, context);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ path?: string[] }> }
): Promise<Response> {
  return forwardAppRequest(request, context);
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ path?: string[] }> }
): Promise<Response> {
  return forwardAppRequest(request, context);
}
