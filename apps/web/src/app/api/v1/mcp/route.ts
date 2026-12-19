import { proxyToScanner } from "@/lib/cf-bridge";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text();
  const svcRes = await proxyToScanner("/api/v1/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: rawBody,
  });
  if (svcRes) return svcRes;

  return Response.json(
    {
      jsonrpc: "2.0",
      id: null,
      error: {
        code: -32000,
        message: "MCP endpoint requires SCANNER_SERVICE Cloudflare Worker binding.",
      },
    },
    { status: 503 }
  );
}
