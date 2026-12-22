import { connection } from "next/server";
import { takenSeats } from "../../../lib/bookings";

export async function GET() {
  // Build үед prerender хийхгүй, зөвхөн хүсэлт ирэхэд Supabase руу хандана.
  await connection();
  return Response.json({ taken: await takenSeats() }, { headers: { "Cache-Control": "no-store" } });
}
