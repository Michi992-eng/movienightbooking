"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useBookingId } from "./client";
import { BACK, CENTER, WING, type Seat } from "./seats";
import { Tickets } from "./ticket";

type Taken = Record<string, "pending" | "paid">;

function Block({
  label,
  prefix,
  rows,
  seats,
  selected,
  taken,
  mine,
  onToggle,
  hideLabel,
}: {
  label: string;
  prefix: string;
  rows: number;
  seats: number;
  selected: Map<string, Seat>;
  taken: Taken;
  mine: string | null;
  onToggle: (seat: Seat) => void;
  hideLabel?: boolean;
}) {
  return (
    <section aria-label={label} className="flex flex-col items-center gap-2">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-1.5">
          {Array.from({ length: seats }, (_, s) => {
            const seat = { id: `${prefix}-${r + 1}-${s + 1}`, label, row: r + 1, seat: s + 1 };
            const on = selected.has(seat.id);
            const state = taken[seat.id];
            const own = seat.id === mine;
            return (
              <button
                type="button"
                key={seat.id}
                aria-pressed={on}
                disabled={!!state}
                aria-label={`${label}: ${r + 1}-р эгнээ, ${s + 1}-р суудал${own ? " (таны суудал)" : state ? " (захиалагдсан)" : ""}`}
                data-seat={seat.id}
                onClick={() => onToggle(seat)}
                className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-t-xl rounded-b-md border-b-4 text-[10px] font-medium transition-all duration-300 active:scale-90 disabled:cursor-not-allowed disabled:active:scale-100 ${
                  own
                    ? "scale-110 border-emerald-700 bg-gradient-to-b from-emerald-300 to-emerald-500 text-sm font-bold text-emerald-950 shadow-[0_0_18px_4px_rgba(52,211,153,0.55)] ring-2 ring-emerald-200/70"
                    : state
                    ? "border-zinc-800 bg-zinc-700 text-zinc-500"
                    : on
                    ? "-translate-y-1 scale-110 border-amber-700 bg-gradient-to-b from-amber-200 to-amber-400 text-amber-950 shadow-[0_0_18px_4px_rgba(251,191,36,0.55)]"
                    : "border-rose-950 bg-gradient-to-b from-rose-600 to-rose-800 text-white/70 hover:-translate-y-0.5 hover:from-rose-500 hover:to-rose-700 hover:shadow-[0_0_12px_rgba(244,63,94,0.55)]"
                }`}
              >
                {own ? "♥" : state ? "✕" : on ? "★" : s + 1}
              </button>
            );
          })}
        </div>
      ))}
      {!hideLabel && (
        <p className="mt-2 text-[11px] uppercase tracking-[0.25em] text-zinc-500">{label}</p>
      )}
    </section>
  );
}

export default function Home() {
  const [selected, setSelected] = useState<Map<string, Seat>>(new Map());
  const [open, setOpen] = useState(false);
  const total =
    CENTER.rows * CENTER.seats + 2 * (WING.rows * WING.seats + BACK.rows * BACK.seats);

  const [taken, setTaken] = useState<Taken>({});
  const bookingId = useBookingId();
  const hasBooking = !!bookingId;
  const [mine, setMine] = useState<string | null>(null);

  // Бусдын захиалсан суудлыг хэдэн секунд тутам шинэчилнэ.
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/seats", { cache: "no-store" })
        .then((r) => r.json())
        .then((d: { taken: Taken }) => {
          if (!alive) return;
          setTaken(d.taken);
          // Намайг сонгож байх хооронд өөр хүн авчихвал сонголтоос хасна.
          setSelected((prev) => {
            const next = new Map([...prev].filter(([id]) => !d.taken[id]));
            return next.size === prev.size ? prev : next;
          });
        })
        .catch(() => {});
    // Миний захиалсан суудал (хугацаа дууссан/цуцлагдсан бол тооцохгүй)
    const loadMine = () =>
      bookingId
        ? fetch(`/api/bookings/${bookingId}`, { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d: { booking: { status: string; seat: { id: string } } } | null) => {
              if (!alive) return;
              const ok = d && (d.booking.status === "pending" || d.booking.status === "paid");
              setMine(ok ? d.booking.seat.id : null);
            })
            .catch(() => {})
        : Promise.resolve(void (alive && setMine(null)));
    const both = () => {
      load();
      loadMine();
    };
    const first = setTimeout(both, 0);
    const t = setInterval(both, 4000);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(t);
    };
  }, [bookingId]);

  // 1 хүн зөвхөн 1 тасалбар авна: шинээр сонговол өмнөх сонголт солигдоно.
  const toggle = (seat: Seat) =>
    setSelected((prev) => (prev.has(seat.id) ? new Map() : new Map([[seat.id, seat]])));

  const shared = { selected, taken, mine, onToggle: toggle };
  const count = selected.size;

  return (
    <main className="relative flex flex-1 flex-col overflow-hidden bg-[#07060b] px-4 pb-28 pt-12 text-zinc-100">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.13),transparent_60%),radial-gradient(ellipse_at_bottom,rgba(190,18,60,0.18),transparent_65%)]"
      />
      <div className="relative">
        <p className="text-center text-xs uppercase tracking-[0.6em] text-amber-300/70">
          ✦ Now showing ✦
        </p>
        <h1 className="mt-3 bg-gradient-to-b from-amber-100 to-amber-500 bg-clip-text text-center font-serif text-5xl italic text-transparent sm:text-6xl">
          Movie Night
        </h1>

        <div className="mt-5 flex flex-wrap justify-center gap-5 text-xs text-zinc-400">
          <span className="flex items-center gap-2">
            <i className="h-3.5 w-3.5 rounded-t-md rounded-b bg-rose-700" /> Сул
          </span>
          <span className="flex items-center gap-2">
            <i className="h-3.5 w-3.5 rounded-t-md rounded-b bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.8)]" /> Сонгосон
          </span>
          <span className="flex items-center gap-2">
            <i className="h-3.5 w-3.5 rounded-t-md rounded-b bg-zinc-700" /> Захиалагдсан
          </span>
          {mine && (
            <span className="flex items-center gap-2 text-emerald-300">
              <i className="h-3.5 w-3.5 rounded-t-md rounded-b bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]" /> Миний суудал
            </span>
          )}
          <span>Нийт {total} суудал</span>
        </div>
        <p className="mt-3 text-center text-xs text-zinc-500">Нэг хүн зөвхөн 1 тасалбар авна.</p>
        {hasBooking && (
          <p className="mt-4 text-center">
            <Link href="/payment" className="text-sm text-amber-300 underline underline-offset-4">
              Миний захиалгыг харах →
            </Link>
          </p>
        )}

        <div className="mt-10 overflow-x-auto px-2 pb-4">
          <div className="relative mx-auto w-max">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-[12%] top-6 h-64 bg-gradient-to-b from-amber-100/15 to-transparent blur-xl [clip-path:polygon(18%_0,82%_0,100%_100%,0_100%)]"
            />
            <div className="mx-auto h-12 w-4/5 rounded-t-[100%] border-t-4 border-amber-100 shadow-[0_-16px_60px_rgba(253,230,138,0.55)]" />
            <p className="-mt-5 text-center text-xs tracking-[0.6em] text-amber-100/60">ДЭЛГЭЦ</p>

            <div className="relative mt-14 flex items-start justify-center gap-10">
              <Block label="Зүүн жигүүр" prefix="L" {...WING} {...shared} hideLabel />
              <Block label="Гол хэсэг" prefix="C" {...CENTER} {...shared} />
              <Block label="Баруун жигүүр" prefix="R" {...WING} {...shared} hideLabel />
            </div>

            <div className="mt-2 flex justify-between gap-10">
              <Block label="Зүүн арын эгнээ" prefix="BL" {...BACK} {...shared} />
              <Block label="Баруун арын эгнээ" prefix="BR" {...BACK} {...shared} />
            </div>
          </div>
        </div>
      </div>

      {count > 0 && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="pop fixed bottom-6 right-6 z-10 flex cursor-pointer items-center gap-3 rounded-full bg-gradient-to-r from-amber-300 to-amber-500 py-2 pl-6 pr-2 font-semibold text-amber-950 shadow-[0_8px_40px_rgba(251,191,36,0.5)] transition-transform hover:scale-105 active:scale-95"
        >
          Суудал сонгох
          <span className="flex h-10 min-w-10 items-center justify-center rounded-full bg-amber-950 px-2 text-amber-200">
            {count}
          </span>
        </button>
      )}

      {open && <Tickets seats={[...selected.values()]} onClose={() => setOpen(false)} />}
    </main>
  );
}
