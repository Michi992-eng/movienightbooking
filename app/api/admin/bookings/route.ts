import { listBookings } from "../../../../lib/bookings";

export async function GET(req: Request) {
  const res = await listBookings(req.headers.get("x-admin-password") ?? "");
  if (!res) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json(res, { headers: { "Cache-Control": "no-store" } });
}
