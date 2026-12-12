// app/api/v1/settings/public/route.ts
import { handle } from "@/lib/api";
import { getGeneral } from "@/lib/settings";

/** The few settings every visitor needs: cafe name, announcement banner, and whether reservations are open. */
export const GET = handle(async () => {
  const g = await getGeneral();
  return Response.json({ data: { cafeName: g.cafeName, announcement: g.announcement.enabled ? g.announcement.text : "", reservationsOpen: g.reservationsOpen, minLeadMinutes: g.minLeadMinutes } },
    { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" } });
});
