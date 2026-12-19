import { queryLeaderboard } from "../db/repository.js";
import type { WorkerEnv } from "../types.js";

export async function handleLeaderboard(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const platform = url.searchParams.get("platform");
  const category = url.searchParams.get("category");
  const protocol = url.searchParams.get("protocol");
  const limit = Number.parseInt(url.searchParams.get("limit") ?? "50", 10);
  const offset = Number.parseInt(url.searchParams.get("offset") ?? "0", 10);

  const items = await queryLeaderboard(env.DB, {
    platform,
    category,
    protocol,
    limit: Number.isFinite(limit) ? limit : 50,
    offset: Number.isFinite(offset) ? offset : 0,
  });

  return Response.json(
    {
      rubricVersion: env.RUBRIC_VERSION ?? "2026.4",
      count: items.length,
      items,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=1800",
      },
    }
  );
}
