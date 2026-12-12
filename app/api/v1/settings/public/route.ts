// app/api/v1/settings/public/route.ts
import { handle } from "@/lib/api";
import { getGeneral } from "@/lib/settings";
import { publicGeneral } from "@/lib/general";

/** What every visitor needs: name, banner, opening hours, days off, reservation rules and which features are on. */
export const GET = handle(async () => {
  const g = await getGeneral();
  return Response.json({ data: publicGeneral(g) }, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" } });
});
