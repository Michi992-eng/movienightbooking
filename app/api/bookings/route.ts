import { createBooking } from "../../../lib/bookings";
import { notifyAdmin } from "../../../lib/notify";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const clientId = typeof body?.clientId === "string" ? body.clientId.slice(0, 64) : "";
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 60) : "";
  if (!clientId || !name) return Response.json({ error: "invalid" }, { status: 400 });

  const res = await createBooking({ clientId, name, seatId: body?.seatId });
  if (res.ok) {
    await notifyAdmin(res.booking);
    return Response.json(res, { status: 201 });
  }
  return Response.json(res, { status: res.error === "invalid" ? 400 : 409 });
}
