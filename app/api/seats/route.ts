import { takenSeats } from "../../../lib/bookings";

export async function GET() {
  return Response.json({ taken: await takenSeats() }, { headers: { "Cache-Control": "no-store" } });
}
