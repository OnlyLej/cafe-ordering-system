// app/api/v1/cron/cleanup/route.ts
import { error, handle } from "@/lib/api";
import { runCleanup } from "@/lib/cleanup";
import { getGeneral } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Daily cleanup. Vercel Cron calls it with `Authorization: Bearer $CRON_SECRET`. */
export const GET = handle(async (request: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return error("UNAUTHORIZED", "Not allowed", 401);
  return Response.json({ data: await runCleanup(await getGeneral()) });
});
