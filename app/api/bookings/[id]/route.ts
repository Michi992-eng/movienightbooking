import { getBooking } from "../../../../lib/bookings";

export async function GET(_req: Request, ctx: RouteContext<"/api/bookings/[id]">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "not_found" }, { status: 404 });
  const res = await getBooking(id);
  if (!res) return Response.json({ error: "not_found" }, { status: 404 });
  return Response.json(res, { headers: { "Cache-Control": "no-store" } });
}
