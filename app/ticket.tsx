"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

// Movie night-ийн мэдээллээ энд солино
export const EVENT = {
  date: "20 December",
  year: "2026",
  time: "7:30",
  period: "pm",
  title: "Movie Night",
  venue: "a cozy movie theatre",
  price: 15000, // нэг суудлын үнэ, ₮
  poster: "", // жишээ: "/poster.jpg" (зургаа public/ дотор хийнэ)
};

export type { Seat } from "./seats";
import type { Seat } from "./seats";

const BARS = [3, 1, 2, 1, 4, 1, 1, 2, 3, 1, 2, 4, 1, 1, 3, 2, 1, 4, 2, 1, 1, 3, 1, 2, 4, 1, 2, 1, 3];

export const money = (n: number) => `${n.toLocaleString("en-US")}₮`;
const notch = "absolute h-7 w-7 rounded-full bg-[#0b090f]";

export function Ticket({ seat, index, name }: { seat: Seat; index: number; name?: string }) {
  return (
    <article
      data-ticket={seat.id}
      style={{ animationDelay: `${150 + Math.min(index, 8) * 130}ms` }}
      className="ticket-in relative flex w-full flex-col overflow-hidden rounded-2xl bg-gradient-to-br from-[#f8f0df] to-[#e5d5b8] font-serif text-[#2a1a1c] shadow-[0_20px_60px_rgba(251,191,36,0.18)] md:min-h-72 md:flex-row"
    >
      <div className="flex flex-col justify-between gap-5 p-7 md:w-[38%]">
        <div>
          <p className="font-sans text-[10px] uppercase tracking-[0.4em] text-rose-800">
            ✦ Admit one · №{String(index + 1).padStart(2, "0")}
          </p>
          <p className="mt-3 text-4xl font-semibold leading-none">{EVENT.date}</p>
          <p className="mt-2 text-4xl font-semibold leading-none">
            {EVENT.time}
            <span className="text-xl">{EVENT.period}</span>
            <span className="ml-3 text-xl font-normal">{EVENT.year}</span>
          </p>
        </div>

        <svg viewBox="0 0 260 130" aria-hidden className="w-full max-w-52 fill-none stroke-rose-800">
          <path
            className="draw"
            pathLength={1}
            d="M10 115 C50 115 90 95 90 78 C90 64 68 66 72 80 C78 100 175 85 248 8"
          />
        </svg>

        <dl className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-rose-900 p-3 text-amber-100">
            <dt className="font-sans text-[10px] uppercase tracking-widest opacity-70">Эгнээ</dt>
            <dd className="text-3xl">{seat.row}</dd>
          </div>
          <div className="rounded-xl bg-rose-900 p-3 text-amber-100">
            <dt className="font-sans text-[10px] uppercase tracking-widest opacity-70">Суудал</dt>
            <dd className="text-3xl">{seat.seat}</dd>
          </div>
        </dl>

        {name && <p className="truncate text-lg font-semibold">{name}</p>}
        <p className="flex items-baseline justify-between text-sm">
          <span>{seat.label}</span>
          <span className="text-lg font-semibold">{money(EVENT.price)}</span>
        </p>
      </div>

      <div
        className="relative flex min-h-56 flex-1 flex-col justify-end overflow-hidden bg-[radial-gradient(circle_at_70%_20%,#fde68a_0,#f59e0b_8%,transparent_30%),linear-gradient(160deg,#4c0519,#1e1b4b_55%,#09090b)] bg-cover bg-center p-5 text-white md:my-3 md:rounded-xl"
        style={EVENT.poster ? { backgroundImage: `url(${EVENT.poster})` } : undefined}
      >
        <p className="text-right text-4xl italic drop-shadow-lg">{EVENT.title}</p>
        <p className="mt-1 text-sm text-white/80">{EVENT.venue}</p>
      </div>

      <div className="relative flex items-center justify-center border-t-2 border-dashed border-rose-900/30 p-7 md:ml-5 md:w-[17%] md:border-l-2 md:border-t-0">
        <span className={`${notch} -left-3.5 -top-3.5`} />
        <span className={`${notch} -right-3.5 -top-3.5 md:-left-3.5 md:right-auto md:top-auto md:-bottom-3.5`} />
        <div aria-hidden className="flex h-16 flex-1 items-stretch md:h-56 md:w-14 md:flex-none md:flex-col">
          {BARS.map((w, i) => (
            <span
              key={i}
              style={{ flexGrow: w }}
              className={i % 2 ? "min-h-px min-w-px" : "min-h-px min-w-px bg-[#2a1a1c]"}
            />
          ))}
        </div>
        <span className="ml-3 font-mono text-[10px] md:ml-2 md:[writing-mode:vertical-rl]">
          {seat.id}
        </span>
      </div>

      <span aria-hidden className="shine pointer-events-none absolute inset-0" />
    </article>
  );
}

export function Tickets({ seats, onClose }: { seats: Seat[]; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  const pay = () => {
    ref.current?.close();
    router.push(`/payment?seats=${seats.map((s) => s.id).join(",")}`);
  };

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label="Тасалбарууд"
      className="fade-in fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-[#0b090f] p-0 text-zinc-100 backdrop:bg-black"
    >
      <div className="mx-auto max-w-5xl px-4 pb-44 pt-8">
        <header className="mb-8 flex items-center justify-between">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="cursor-pointer rounded-full border border-white/15 px-4 py-2 text-sm text-zinc-300 transition hover:bg-white/10"
          >
            ← Буцах
          </button>
          <h2 className="font-serif text-2xl italic text-amber-200">
            Таны тасалбар · {seats.length}
          </h2>
        </header>
        <div className="flex flex-col gap-7">
          {seats.map((seat, i) => (
            <Ticket key={seat.id} seat={seat} index={i} />
          ))}
        </div>
      </div>

      <div className="pop fixed bottom-6 right-6 flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={pay}
          className="flex cursor-pointer items-center gap-4 rounded-full bg-gradient-to-r from-amber-300 to-amber-500 py-2 pl-6 pr-2 font-semibold text-amber-950 shadow-[0_8px_40px_rgba(251,191,36,0.5)] transition-transform hover:scale-105 active:scale-95"
        >
          Төлбөр төлөх
          <span className="rounded-full bg-amber-950 px-4 py-2.5 text-amber-200">
            {money(seats.length * EVENT.price)}
          </span>
        </button>
      </div>
    </dialog>
  );
}
