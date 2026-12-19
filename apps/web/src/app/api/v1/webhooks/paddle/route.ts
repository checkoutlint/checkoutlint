import { proxyToScanner } from "@/lib/cf-bridge";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text();
  const sig = request.headers.get("Paddle-Signature");
  const svcRes = await proxyToScanner("/api/v1/webhooks/paddle", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(sig ? { "Paddle-Signature": sig } : {}),
    },
    body: rawBody,
  });
  if (svcRes) return svcRes;

  return Response.json(
    { error: "UNCONFIGURED", message: "Paddle webhook handler requires Cloudflare Scanner Service." },
    { status: 503 }
  );
}
