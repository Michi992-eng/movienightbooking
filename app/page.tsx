"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useBookingId } from "./client";
import { BACK, CENTER, WING, type Seat } from "./seats";
import { Tickets } from "./ticket";

// WebGL зөвхөн хөтөч дээр ажиллана.
const Hall3D = dynamic(() => import("./hall3d"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[460px] items-center justify-center rounded-2xl border border-white/10 text-sm text-zinc-500">
      Танхимыг ачаалж байна…
    </div>
  ),
});

type Taken = Record<string, "pending" | "paid">;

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

        <div className="mt-8 pb-4">
          <Hall3D taken={taken} mine={mine} selectedId={[...selected.keys()][0] ?? null} onToggle={toggle} />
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
