// app/api/v1/cron/tick/route.ts
import { error, handle } from "@/lib/api";
import { currentlyPlaying } from "@/lib/spotify";
import { ensureMusic } from "@/lib/music";

export const dynamic = "force-dynamic";

/**
 * Keeps music going with nobody on the site. Point any free pinger (cron-job.org, UptimeRobot) at this URL every
 * minute with the header `Authorization: Bearer <CRON_SECRET>`. It starts the next request or the auto-fill playlist when the speaker is idle.
 */
export const GET = handle(async (request: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return error("UNAUTHORIZED", "Not allowed", 401);
  const cp = await currentlyPlaying().catch(() => undefined);
  return Response.json({ data: { result: cp === undefined ? "spotify-unavailable" : await ensureMusic({ cp }) } });
});
