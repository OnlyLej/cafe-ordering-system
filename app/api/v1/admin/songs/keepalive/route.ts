// app/api/v1/admin/songs/keepalive/route.ts
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { currentlyPlaying } from "@/lib/spotify";
import { ensureMusic } from "@/lib/music";

export const dynamic = "force-dynamic";

/** Called every so often by a signed-in staff device, so the cafe never goes silent even when no customer has the song page open. */
export const POST = handle(async (request: Request) => {
  await requireUser(request, ["staff", "admin"]);
  const cp = await currentlyPlaying().catch(() => undefined);
  return Response.json({ data: { result: cp === undefined ? "spotify-unavailable" : await ensureMusic({ cp }) } });
});
