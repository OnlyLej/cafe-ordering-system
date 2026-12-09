/** Basic deployment health endpoint. */
export async function GET() { return Response.json({ data: { ok: true, service: "cafe-api", version: "v1" } }); }
