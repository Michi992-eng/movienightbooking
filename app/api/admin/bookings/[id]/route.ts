import { resolveBooking } from "../../../../../lib/bookings";

export async function POST(req: Request, ctx: RouteContext<"/api/admin/bookings/[id]">) {
  const { id } = await ctx.params;
  const body = await req.json().catch(() => null);
  if (body?.action !== "confirm" && body?.action !== "release")
    return Response.json({ error: "invalid" }, { status: 400 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "not_found" }, { status: 404 });
  const res = await resolveBooking(req.headers.get("x-admin-password") ?? "", id, body.action);
  if (res.error)
    return Response.json(res, { status: res.error === "unauthorized" ? 401 : 404 });
  return Response.json(res);
}
