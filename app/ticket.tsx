"use client";

import { useRouter } from "next/navigation";
import { Dancing_Script } from "next/font/google";
import { useEffect, useRef, useState } from "react";

const script = Dancing_Script({ subsets: ["latin"], weight: ["600", "700"] });

// Movie night-ийн мэдээллээ энд солино
export const EVENT = {
  weekday: "THU",
  day: "24",
  month: "Dec",
  date: "24 December",
  year: "2026",
  time: "1:00",
  period: "pm",
  title: "Last Christmas",
  price: 5000, // зөвхөн тасалбар, ₮
  poster: "/last-christmas-poster.jpg", // постер (public/ дотор)
};

// Багцууд: зөвхөн тасалбар, эсвэл тасалбар + попкорн + ундаа
export type Pkg = "ticket" | "combo";
export type Drink = "sprite" | "fuzetea";
export const COMBO_PRICE = 9900;
export const DRINKS: Record<Drink, string> = { sprite: "Sprite", fuzetea: "FuzeTea" };
export type Popcorn = "choco" | "donkey";
export const POPCORNS: Record<Popcorn, { label: string; sub: string; img: string }> = {
  choco: { label: "Little Donkey", sub: "Dark Chocolate", img: "/popcorn-choco.png" },
  donkey: { label: "Little Donkey", sub: "Classic Caramel", img: "/popcorn-donkey.png" },
};
export const pkgPrice = (pkg: Pkg) => (pkg === "combo" ? COMBO_PRICE : EVENT.price);
// Тусад нь авч болох зүйлс
export type Extra = "sprite" | "fuzetea" | "popcorn";
export const EXTRAS: Record<Extra, { label: string; price: number }> = {
  sprite: { label: "Sprite", price: 2000 },
  fuzetea: { label: "FuzeTea", price: 2000 },
  popcorn: { label: "Попкорн", price: 4000 },
};
export type Extras = Partial<Record<Extra, number>>;
const MAX_QTY = 10;
/** "sprite:2,popcorn:1" → { sprite: 2, popcorn: 1 } */
export const parseExtras = (v: string | null): Extras => {
  const out: Extras = {};
  for (const part of (v ?? "").split(",")) {
    const [k, n] = part.split(":");
    const q = Math.min(MAX_QTY, Math.max(0, Math.floor(Number(n))));
    if (k in EXTRAS && q > 0) out[k as Extra] = q;
  }
  return out;
};
export const extrasList = (e: Extras) => (Object.keys(EXTRAS) as Extra[]).filter((x) => (e[x] ?? 0) > 0);
export const extrasPrice = (e: Extras) => extrasList(e).reduce((n, x) => n + EXTRAS[x].price * (e[x] ?? 0), 0);
export const extrasParam = (e: Extras) => extrasList(e).map((x) => `${x}:${e[x]}`).join(",");

export const parsePkg = (p: string | null): Pkg => (p === "combo" ? "combo" : "ticket");
export const parsePopcorn = (v: string | null): Popcorn => (v === "donkey" ? "donkey" : "choco");
export const parseDrink = (d: string | null): Drink => (d === "fuzetea" ? "fuzetea" : "sprite");
/** Админд харагдахын тулд сонголтыг нэрний ард нэмнэ. Харуулахдаа хасна. */
export const withOrder = (name: string, pkg: Pkg, drink: Drink, extras: Extras = {}, popcorn: Popcorn = "choco") => {
  const parts = [];
  if (pkg === "combo") parts.push(`Combo/${DRINKS[drink]}/${popcorn === "donkey" ? "Caramel" : "Choco"}`);
  const list = extrasList(extras);
  if (list.length) {
    const short = { sprite: "Sprite", fuzetea: "Fuze", popcorn: "Popcorn" } as const;
    parts.push(`+${list.map((x) => `${short[x]}${(extras[x] ?? 0) > 1 ? `x${extras[x]}` : ""}`).join(",")}`);
  }
  return [name.trim(), ...parts].join(" · ");
};
export const plainName = (name?: string) => name?.split(" · ")[0]?.trim() ?? "";

export type { Seat } from "./seats";
import type { Seat } from "./seats";

const BARS = [3, 1, 2, 1, 4, 1, 1, 2, 3, 1, 2, 4, 1, 1, 3, 2, 1, 4, 2, 1, 1, 3, 1, 2, 4, 1, 2, 1, 3, 1, 2, 3, 1, 4, 2];

export const money = (n: number) => `${n.toLocaleString("en-US")}₮`;

const GREEN = "#1d5a3a";
const W = 895;
const H = 400;

const ico = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Calendar() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8" {...ico} aria-hidden>
      <rect x="4" y="6" width="24" height="22" rx="3" fill="currentColor" stroke="none" />
      <path d="M10 3v6M22 3v6" stroke={GREEN} strokeWidth={0} />
      {[0, 1, 2, 3].map((c) =>
        [0, 1].map((r) => <rect key={`${c}${r}`} x={7 + c * 5.4} y={14 + r * 6.5} width="3.6" height="3.6" rx=".6" fill="#f5eddc" stroke="none" />),
      )}
      <rect x="4" y="6" width="24" height="5" rx="2" fill="#f5eddc" opacity=".35" stroke="none" />
    </svg>
  );
}
function Clock() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8" {...ico} aria-hidden>
      <circle cx="16" cy="16" r="12.5" strokeWidth={2.4} />
      <path d="M16 8.5V16l5 3" strokeWidth={2.4} />
    </svg>
  );
}
function ReelIcon({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <circle cx="16" cy="16" r="14" fill="currentColor" />
      <circle cx="16" cy="16" r="2.6" fill="#f5eddc" />
      {[0, 72, 144, 216, 288].map((r) => (
        <circle key={r} cx="16" cy="7.8" r="3" fill="#f5eddc" transform={`rotate(${r} 16 16)`} />
      ))}
    </svg>
  );
}
function Clapper() {
  return (
    <svg viewBox="0 0 48 44" className="h-11 w-12 opacity-80" {...ico} aria-hidden>
      <rect x="5" y="17" width="38" height="24" rx="2.5" />
      <path d="M5 17 40 8l3 8-38 3zM12 14.5l4 6M21 12l4 6M30 9.5l4 6M5 25h38" />
      <path d="M17 31h14m-5-3 5 3-5 3" />
    </svg>
  );
}
function Chair() {
  return (
    <svg viewBox="0 0 48 48" className="h-11 w-11 opacity-80" {...ico} aria-hidden>
      <path d="M13 8h22c3 0 5 2 5 5v12H8V13c0-3 2-5 5-5z" />
      <path d="M6 22c-2 0-3 1-3 3v8c0 2 1 3 3 3h36c2 0 3-1 3-3v-8c0-2-1-3-3-3-2 0-3 1-3 3v4H9v-4c0-2-1-3-3-3zM13 40v4M35 40v4" />
    </svg>
  );
}
const Spark = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 20 20" className={`h-5 w-5 ${className}`} aria-hidden>
    <path d="M10 0c.8 5 5 9.2 10 10-5 .8-9.2 5-10 10-.8-5-5-9.2-10-10 5-.8 9.2-5 10-10z" fill="currentColor" />
  </svg>
);

export function Ticket({ seat, index, name }: { seat: Seat; index: number; name?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const f = () => setK(Math.min(1, el.clientWidth / W));
    f();
    const ro = new ResizeObserver(f);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const no = String(index + 1).padStart(2, "0");

  return (
    <div
      ref={wrap}
      style={{ height: H * k, animationDelay: `${150 + Math.min(index, 8) * 130}ms` }}
      className="ticket-in mx-auto w-full max-w-[895px]"
    >
      <article
        data-ticket={seat.id}
        style={{
          width: W,
          height: H,
          transform: `scale(${k})`,
          transformOrigin: "top left",
          backgroundColor: "#f5eddc",
          backgroundImage:
            "radial-gradient(circle at 30% 20%, rgba(255,255,255,.7), transparent 55%), radial-gradient(circle at 80% 90%, rgba(190,160,110,.18), transparent 50%)",
        }}
        className="relative overflow-hidden rounded-[26px] font-serif text-[#1f2a22] shadow-[0_20px_60px_rgba(22,101,52,0.35)] ring-1 ring-black/10"
      >
        {/* waves */}
        <svg viewBox="0 0 895 110" className="absolute inset-x-0 bottom-0 h-[110px] w-full" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="tkRed" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#9a1d30" />
              <stop offset="1" stopColor="#5a0e1b" />
            </linearGradient>
            <linearGradient id="tkGreen" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#14412a" />
              <stop offset=".6" stopColor="#1f6a44" />
              <stop offset="1" stopColor="#154a2e" />
            </linearGradient>
            <linearGradient id="tkGold" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#8f7438" />
              <stop offset=".5" stopColor="#e6cf95" />
              <stop offset="1" stopColor="#9a7e40" />
            </linearGradient>
          </defs>
          <path d="M0 6C70 56 200 72 360 68C560 64 720 40 895 14V110H0Z" fill="url(#tkRed)" />
          <path d="M0 66C120 100 300 86 470 62S760 28 895 40V110H0Z" fill="url(#tkGreen)" />
          <path d="M380 110C520 92 650 62 790 64C840 65 870 70 895 64V110Z" fill="url(#tkRed)" />
          <g fill="none" stroke="url(#tkGold)" strokeLinecap="round">
            <path d="M0 6C70 56 200 72 360 68C560 64 720 40 895 14" strokeWidth="1.6" />
            <path d="M0 66C120 100 300 86 470 62S760 28 895 40" strokeWidth="2.2" />
            <path d="M0 71C120 105 300 91 470 67S760 33 895 45" strokeWidth=".9" />
            <path d="M380 110C520 92 650 62 790 64C840 65 870 70 895 64" strokeWidth="1.6" />
          </g>
        </svg>
        {/* header */}
        <p className="absolute left-7 top-5 flex items-center gap-2 font-serif text-[15px] uppercase tracking-[0.22em] text-[#1f3a2a]">
          <Spark className="text-[#1d5a3a]" /> Admit one <span>·</span> No. {no} <Spark className="text-[#1d5a3a]" />
        </p>

        {/* title */}
        <p className={`${script.className} absolute left-7 top-[38px] whitespace-nowrap text-[54px] font-bold leading-[1.1] text-[#1d5a3a]`}>
          Movie Night
        </p>
        <svg viewBox="0 0 330 12" preserveAspectRatio="none" className="absolute left-8 top-[106px] h-3 w-[250px]" aria-hidden>
          <path d="M2 8C60 2 200 3 326 6" fill="none" stroke="#1d5a3a" strokeWidth="1.8" strokeLinecap="round" />
        </svg>

        {/* date & time */}
        <div className="absolute left-7 top-[124px] flex items-center gap-3 text-[#7a1424]">
          <Calendar />
          <span className="text-[38px] font-bold leading-none">{EVENT.date}</span>
        </div>
        <div className="absolute left-7 top-[176px] flex items-center gap-3 text-[#1d5a3a]">
          <Clock />
          <span className="text-[28px] leading-none text-[#1f2a22]">
            {EVENT.time}
            {EVENT.period}
          </span>
          <span className="text-[26px] text-[#1f2a22]/60">|</span>
          <ReelIcon />
          <span className="text-[28px] leading-none text-[#1f2a22]">{EVENT.year}</span>
        </div>

        {/* row & seat */}
        <div className="absolute left-7 top-[226px] flex w-[360px] gap-3.5">
          <div className="relative h-[72px] flex-1 rounded-2xl border-2 border-[#c9a86a]/60 bg-gradient-to-br from-[#8a1a2c] to-[#5e0f1c] px-4 pt-2 text-[#f5eddc] shadow-md">
            <p className="font-sans text-[11px] uppercase tracking-widest opacity-80">Эгнээ</p>
            <p className="text-[38px] font-semibold leading-[1.05]">{seat.row}</p>
            <span className="absolute bottom-2 right-3 text-[#f5eddc]">
              <Clapper />
            </span>
          </div>
          <div className="relative h-[72px] flex-1 rounded-2xl border-2 border-[#c9a86a]/60 bg-gradient-to-br from-[#256b46] to-[#15432b] px-4 pt-2 text-[#f5eddc] shadow-md">
            <p className="font-sans text-[11px] uppercase tracking-widest opacity-80">Суудал</p>
            <p className="text-[38px] font-semibold leading-[1.05]">{seat.seat}</p>
            <span className="absolute bottom-2 right-3 text-[#f5eddc]">
              <Chair />
            </span>
          </div>
        </div>

        <p className="absolute left-[96px] top-[312px] flex w-[290px] items-center gap-3 text-[17px] italic text-[#1d5a3a]">
          <span className="h-px flex-1 bg-[#1d5a3a]/60" />
          Enjoy the movie!
          <span className="h-px flex-1 bg-[#1d5a3a]/60" />
        </p>

        {/* photo */}
        <div className="absolute left-[402px] top-[42px] h-[262px] w-[312px] rounded-2xl bg-[#fbf6ea] p-[6px] shadow-[0_4px_14px_rgba(60,40,10,0.3)] ring-1 ring-[#c9a86a]/70">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={EVENT.poster}
            alt={EVENT.title}
            className="h-[250px] w-[300px] rounded-xl object-cover object-[50%_50%]"
          />
        </div>

        {/* perforation + stub */}
        <span aria-hidden className="absolute bottom-0 left-[736px] top-0 border-l-2 border-dotted border-[#7a1424]/60" />
        <span aria-hidden className="absolute -top-3.5 left-[722px] h-7 w-7 rounded-full bg-[#0b090f]" />
        <span aria-hidden className="absolute -bottom-3.5 left-[722px] h-7 w-7 rounded-full bg-[#0b090f]" />
        <Spark className="absolute left-[800px] top-[34px] text-[#1d5a3a]" />
        <div aria-hidden className="absolute left-[782px] top-[66px] flex h-[176px] w-[58px] flex-col">
          {BARS.map((w, i) => (
            <span key={i} style={{ flexGrow: w }} className={i % 2 ? "min-h-px" : "min-h-px bg-[#1d5a3a]"} />
          ))}
        </div>
        <p className="absolute left-[850px] top-[70px] font-mono text-[14px] tracking-widest text-[#1d5a3a] [writing-mode:vertical-rl]">
          {seat.id}
        </p>
        <p className="absolute left-[752px] top-[250px] w-[130px] truncate text-center font-sans text-[13px] font-semibold">
          {name || seat.label}
        </p>
      </article>
    </div>
  );
}

export function Tickets({ seats, onClose }: { seats: Seat[]; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  const [pkg, setPkg] = useState<Pkg>("ticket");
  const [drink, setDrink] = useState<Drink>("sprite");
  const [popcorn, setPopcorn] = useState<Popcorn>("choco");
  const drinkCard = useRef<HTMLDivElement>(null);
  const [extras, setExtras] = useState<Extras>({});
  const [showExtras, setShowExtras] = useState(false);
  const extrasCard = useRef<HTMLDivElement>(null);
  const setQty = (x: Extra, d: number) =>
    setExtras((e) => ({ ...e, [x]: Math.min(MAX_QTY, Math.max(0, (e[x] ?? 0) + d)) }));
  const total = seats.length * pkgPrice(pkg) + extrasPrice(extras);

  const pay = () => {
    ref.current?.close();
    const q = new URLSearchParams({ seats: seats.map((s) => s.id).join(","), pkg });
    if (pkg === "combo") {
      q.set("drink", drink);
      q.set("popcorn", popcorn);
    }
    if (extrasList(extras).length) q.set("extras", extrasParam(extras));
    router.push(`/payment?${q}`);
  };

  // Попкорнтой багц сонгохоор ундааны карт гарч ирээд, дэлгэц түүн рүү гүйнэ.
  useEffect(() => {
    if (pkg !== "combo") return;
    const t = setTimeout(() => drinkCard.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 250);
    return () => clearTimeout(t);
  }, [pkg]);

  useEffect(() => {
    if (!showExtras) return;
    const t = setTimeout(() => extrasCard.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 250);
    return () => clearTimeout(t);
  }, [showExtras]);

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
      <div className="mx-auto max-w-[1400px] px-4 pb-44 pt-8">
        <header className="mb-8 flex items-center justify-between">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="cursor-pointer rounded-full border border-white/15 px-4 py-2 text-sm text-zinc-300 transition hover:bg-white/10"
          >
            ← Буцах
          </button>
          <h2 className="font-serif text-2xl italic text-amber-200">Багцаа сонгоно уу</h2>
        </header>

        <section>
          <div className="grid gap-6 lg:grid-cols-2">
            {(
              [
                { id: "ticket", title: "Зөвхөн тасалбар", note: "Кино үзэх тасалбар" },
                { id: "combo", title: "Тасалбар + Попкорн + Ундаа", note: "Попкорн, ундаа дагалдана" },
              ] as const
            ).map((o) => (
              <div
                key={o.id}
                role="button"
                tabIndex={0}
                onClick={() => setPkg(o.id)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setPkg(o.id)}
                aria-pressed={pkg === o.id}
                className={`flex cursor-pointer flex-col overflow-hidden rounded-3xl border-2 transition ${
                  pkg === o.id
                    ? "border-amber-300 bg-amber-300/10 shadow-[0_0_40px_rgba(251,191,36,0.25)]"
                    : "border-white/15 bg-white/5 hover:bg-white/10"
                }`}
              >
                <div className="flex flex-col items-center justify-center gap-3 px-4 py-8 sm:flex-row sm:px-6">
                  <div className="w-full sm:w-[74%] sm:flex-none">
                    <Ticket seat={seats[0]} index={0} />
                  </div>
                  {o.id === "combo" && (
                    <div className="flex flex-1 items-center justify-center gap-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/popcorn.png" alt="" aria-hidden className="flow-a h-28 w-28 object-contain drop-shadow-2xl sm:h-36 sm:w-36" />
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-4 border-t border-white/10 p-5">
                  <div className="flex-1">
                    <p className="text-lg font-semibold text-zinc-100">{o.title}</p>
                    <p className="text-sm text-zinc-400">{o.note}</p>
                  </div>
                  <p className="font-serif text-3xl text-amber-200">{money(pkgPrice(o.id))}</p>
                </div>
              </div>
            ))}
          </div>

          {pkg === "combo" && (
            <div ref={drinkCard} className="pop-out mt-6 rounded-3xl border-2 border-amber-300/60 bg-amber-300/5 p-6">
              <p className="mb-4 font-serif text-xl italic text-amber-200">Ундаагаа сонгоно уу</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {(Object.keys(DRINKS) as Drink[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDrink(d)}
                    aria-pressed={drink === d}
                    className={`flex cursor-pointer items-center gap-5 rounded-2xl border-2 p-4 text-left transition ${
                      drink === d
                        ? "border-amber-300 bg-amber-300/15 shadow-[0_0_30px_rgba(251,191,36,0.25)]"
                        : "border-white/15 bg-white/5 hover:bg-white/10"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/${d}.png`} alt="" aria-hidden className={`flow-b flex-none object-contain drop-shadow-xl ${d === "sprite" ? "h-36 w-[4.5rem]" : "h-36 w-20"}`} />
                    <span className="flex-1">
                      <span className="block text-2xl font-semibold text-zinc-100">{DRINKS[d]}</span>
                      <span className="block text-sm text-zinc-400">Ундаа</span>
                    </span>
                    <span
                      aria-hidden
                      className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-sm ${
                        drink === d ? "border-amber-300 bg-amber-300 text-amber-950" : "border-white/30"
                      }`}
                    >
                      {drink === d && "✓"}
                    </span>
                  </button>
                ))}
              </div>

              <p className="mb-4 mt-8 font-serif text-xl italic text-amber-200">Попкорноо сонгоно уу</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {(Object.keys(POPCORNS) as Popcorn[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setPopcorn(c)}
                    aria-pressed={popcorn === c}
                    className={`flex cursor-pointer items-center gap-5 rounded-2xl border-2 p-4 text-left transition ${
                      popcorn === c
                        ? "border-amber-300 bg-amber-300/15 shadow-[0_0_30px_rgba(251,191,36,0.25)]"
                        : "border-white/15 bg-white/5 hover:bg-white/10"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={POPCORNS[c].img} alt="" aria-hidden className="flow-b h-36 w-28 flex-none object-contain drop-shadow-xl" />
                    <span className="flex-1">
                      <span className="block text-2xl font-semibold text-zinc-100">{POPCORNS[c].label}</span>
                      <span className="block text-sm text-zinc-400">{POPCORNS[c].sub}</span>
                    </span>
                    <span
                      aria-hidden
                      className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-sm ${
                        popcorn === c ? "border-amber-300 bg-amber-300 text-amber-950" : "border-white/30"
                      }`}
                    >
                      {popcorn === c && "✓"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowExtras((v) => !v)}
            aria-expanded={showExtras}
            className={`mt-8 flex cursor-pointer items-center gap-3 rounded-full border-2 px-6 py-3 font-semibold transition ${
              showExtras
                ? "border-amber-300 bg-amber-300 text-amber-950"
                : "border-amber-300/70 text-amber-200 hover:bg-amber-300/10"
            }`}
          >
            <span className="text-xl leading-none">{showExtras ? "−" : "+"}</span>
            Тусад нь авах
            {extrasList(extras).length > 0 && (
              <span className="rounded-full bg-amber-950 px-2.5 py-0.5 text-sm text-amber-200">
                {extrasList(extras).reduce((n, x) => n + (extras[x] ?? 0), 0)}
              </span>
            )}
          </button>

          {showExtras && (
          <div ref={extrasCard} className="pop-out mt-4 rounded-3xl border-2 border-white/15 bg-white/5 p-6">
            <p className="font-serif text-xl italic text-amber-200">Тусад нь авах</p>
            <p className="mb-4 text-sm text-zinc-400">Хүссэн зүйлээ хэдийг ч нэмж авч болно (+ / −)</p>
            <div className="grid gap-4 lg:grid-cols-3">
              {(Object.keys(EXTRAS) as Extra[]).map((x) => {
                const n = extras[x] ?? 0;
                return (
                  <div
                    key={x}
                    className={`flex items-center gap-4 rounded-2xl border-2 p-4 transition ${
                      n > 0
                        ? "border-amber-300 bg-amber-300/15 shadow-[0_0_30px_rgba(251,191,36,0.25)]"
                        : "border-white/15 bg-white/5"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/${x}.png`} alt="" aria-hidden className="h-24 w-16 flex-none object-contain drop-shadow-xl" />
                    <div className="flex-1">
                      <p className="text-lg font-semibold text-zinc-100">{EXTRAS[x].label}</p>
                      <p className="font-serif text-xl text-amber-200">{money(EXTRAS[x].price)}</p>
                    </div>
                    <div className="flex flex-none items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQty(x, -1)}
                        disabled={n === 0}
                        aria-label={`${EXTRAS[x].label} хасах`}
                        className="h-9 w-9 cursor-pointer rounded-full border-2 border-white/25 text-xl leading-none text-zinc-100 transition hover:bg-white/10 disabled:cursor-default disabled:opacity-30"
                      >
                        −
                      </button>
                      <span className="w-6 text-center text-lg font-semibold tabular-nums text-zinc-100" aria-live="polite">
                        {n}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQty(x, 1)}
                        disabled={n >= MAX_QTY}
                        aria-label={`${EXTRAS[x].label} нэмэх`}
                        className="h-9 w-9 cursor-pointer rounded-full bg-amber-300 text-xl font-semibold leading-none text-amber-950 transition hover:bg-amber-200 disabled:cursor-default disabled:opacity-30"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          )}
        </section>
      </div>

      <div className="pop fixed bottom-6 right-6 flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={pay}
          className="flex cursor-pointer items-center gap-4 rounded-full bg-gradient-to-r from-amber-300 to-amber-500 py-2 pl-6 pr-2 font-semibold text-amber-950 shadow-[0_8px_40px_rgba(251,191,36,0.5)] transition-transform hover:scale-105 active:scale-95"
        >
          Төлбөр төлөх
          <span className="rounded-full bg-amber-950 px-4 py-2.5 text-amber-200">
            {money(total)}
          </span>
        </button>
      </div>
    </dialog>
  );
}
