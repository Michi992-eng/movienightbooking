import { parseSeat, type Seat } from "../app/seats";

export type Status = "pending" | "paid" | "released" | "expired";
export type Booking = {
  id: string;
  name: string;
  seat: Seat;
  status: Status;
  createdAt: number;
  expiresAt: number;
};

/** Supabase-ийн Postgres функцийг (RPC) дуудна. Хүснэгтэд шууд хандахгүй. */
async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY тохируулагдаагүй байна");
  const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    cache: "no-store",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`Supabase ${fn}: ${res.status} ${await res.text()}`);
  return res.json();
}

export const takenSeats = () => rpc<Record<string, "pending" | "paid">>("mn_taken_seats");

export type CreateResult =
  | { ok: true; booking: Booking; now: number }
  | { ok: false; error: "invalid" | "seat_taken" | "already_booked"; bookingId?: string };

export function createBooking(input: { clientId: string; name: string; seatId: string }) {
  const seat = parseSeat(input.seatId);
  if (!seat) return Promise.resolve<CreateResult>({ ok: false, error: "invalid" });
  return rpc<CreateResult>("mn_create_booking", {
    p_client: input.clientId,
    p_name: input.name,
    p_seat_id: seat.id,
    p_label: seat.label,
    p_row: seat.row,
    p_seat: seat.seat,
  });
}

export const getBooking = (id: string) =>
  rpc<{ booking: Booking; now: number } | null>("mn_get_booking", { p_id: id });

export const listBookings = (password: string) =>
  rpc<{ bookings: Booking[]; now: number } | null>("mn_admin_list", { p_pw: password });

export const resolveBooking = (password: string, id: string, action: "confirm" | "release") =>
  rpc<{ booking?: Booking; error?: string }>("mn_admin_resolve", {
    p_pw: password,
    p_id: id,
    p_action: action,
  });
