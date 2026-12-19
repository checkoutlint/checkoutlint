import { normalizeTarget, runDomainScan } from "@checkoutlint/scanner-core";
import { BRAND } from "@checkoutlint/shared";
import type { ScanResult } from "@checkoutlint/shared";
import { getLatestScanForDomain } from "../db/repository.js";
import { isDomainOptedOut } from "../security/opt-out-guard.js";
import type { WorkerEnv } from "../types.js";

/**
 * Read-Only MCP JSON-RPC 2.0 Server Endpoint (`POST /api/v1/mcp`)
 * Exposes `check_store_readiness` tool so AI coding agents (Cursor, Claude Code, Gemini CLI)
 * can audit any storefront's Checkout & Agentic Commerce protocol readiness directly.
 */

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const MCP_TOOLS = [
  {
    name: "check_store_readiness",
    description:
      "Run a passive public protocol readiness scan (Apple Pay, HTTPS/HSTS, CSP, Schema.org, Google UCP/AP2, Stripe ACP, A2A v1.0, MCP, AI crawler robots.txt, llms.txt, Content-Signal/RSL/TDMRep) and return Dual-Track Rubric v2026.4 scores + copy-paste fixes.",
    inputSchema: {
      type: "object",
      properties: {
        domain: {
          type: "string",
          description: "Storefront domain or HTTPS URL (e.g., allbirds.com or https://shop.example.com)",
        },
      },
      required: ["domain"],
    },
  },
];

export async function handleMcpRequest(
  request: Request,
  env: WorkerEnv,
  ctx: ExecutionContext
): Promise<Response> {
  let rpc: JsonRpcRequest;
  try {
    rpc = (await request.json()) as JsonRpcRequest;
  } catch {
    return Response.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
      { status: 400 }
    );
  }

  const id = rpc.id ?? null;

  if (rpc.method === "initialize") {
    return Response.json({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: {
          name: `${BRAND.slug}-mcp`,
          version: "1.0.0",
        },
      },
    });
  }

  if (rpc.method === "tools/list") {
    return Response.json({
      jsonrpc: "2.0",
      id,
      result: { tools: MCP_TOOLS },
    });
  }

  if (rpc.method === "tools/call") {
    const toolName = rpc.params?.name;
    const args = (rpc.params?.arguments ?? {}) as { domain?: string };
    if (toolName !== "check_store_readiness" || !args.domain) {
      return Response.json({
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: "Invalid tool name or missing domain argument." },
      });
    }

    let target;
    try {
      target = normalizeTarget(args.domain);
    } catch (err) {
      return Response.json({
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: err instanceof Error ? err.message : "Invalid domain." }],
        },
      });
    }

    if (await isDomainOptedOut(env.OPT_OUT_KV, target.canonicalHost, target.etldPlusOne)) {
      return Response.json({
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: `${target.canonicalHost} has opted out of CheckoutLint reporting.` }],
        },
      });
    }

    let scan: ScanResult | null = await env.SCAN_CACHE.get<ScanResult>(
      `scan:v1:${target.canonicalHost}`,
      "json"
    );
    if (!scan) {
      scan = await getLatestScanForDomain(env.DB, target.canonicalHost);
    }
    if (!scan) {
      scan = await runDomainScan(target.canonicalHost, {
        mode: "on_demand",
        optOutChecker: (h, root) => isDomainOptedOut(env.OPT_OUT_KV, h, root),
      });
      ctx.waitUntil(
        env.SCAN_CACHE.put(`scan:v1:${scan.hostname}`, JSON.stringify(scan), { expirationTtl: 86_400 })
      );
    }

    return Response.json({
      jsonrpc: "2.0",
      id,
      result: {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                hostname: scan.hostname,
                scannedAt: scan.scannedAt,
                rubricVersion: scan.rubricVersion,
                wafActive: scan.wafActive,
                scores: scan.scores,
                protocols: scan.signals.protocols,
                topFixes: scan.topFixes.slice(0, 5),
                reportUrl: `${BRAND.origin}/report/${encodeURIComponent(scan.hostname)}`,
              },
              null,
              2
            ),
          },
        ],
      },
    });
  }

  return Response.json({
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${String(rpc.method)}` },
  });
}
