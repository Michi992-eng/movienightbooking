"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { clearBookingId, getClientId, setBookingId, useBookingId } from "../client";
import { parseSeat } from "../seats";
import { DRINKS, EXTRAS, extrasList, extrasPrice, money, parseDrink, parseExtras, parsePkg, pkgPrice, plainName, Ticket, withOrder } from "../ticket";

type Booking = {
  id: string;
  name: string;
  seat: { id: string; label: string; row: number; seat: number };
  status: "pending" | "paid" | "released" | "expired";
  expiresAt: number;
};

const ACCOUNT = { number: "MN040015003105108823", owner: "Oyuntuya Oyunbaatar" };

const gold =
  "cursor-pointer rounded-full bg-gradient-to-r from-amber-300 to-amber-500 px-6 py-3.5 font-semibold text-amber-950 shadow-[0_8px_40px_rgba(251,191,36,0.4)] transition-transform hover:scale-[1.03] active:scale-95";
const ghost =
  "cursor-pointer rounded-full border border-white/15 px-6 py-3.5 text-zinc-300 transition hover:bg-white/10";

function Countdown({ booking, offset, onEnd }: { booking: Booking; offset: number; onEnd: () => void }) {
  const [left, setLeft] = useState(() => Math.max(0, booking.expiresAt - (Date.now() + offset)));
  useEffect(() => {
    const t = setInterval(() => {
      const l = Math.max(0, booking.expiresAt - (Date.now() + offset));
      setLeft(l);
      if (l === 0) onEnd();
    }, 250);
    return () => clearInterval(t);
  }, [booking.expiresAt, offset, onEnd]);
  const sec = Math.ceil(left / 1000);
  return (
    <span className="font-mono text-6xl font-semibold tabular-nums">
      {String(Math.floor(sec / 60)).padStart(2, "0")}:{String(sec % 60).padStart(2, "0")}
    </span>
  );
}

/** Захиалсан хүний харах төлөв: тоолуур / баталгаажсан / цуцлагдсан. */
function Status({ initial, requested }: { initial: string; requested?: string }) {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [offset, setOffset] = useState(0);
  const [missing, setMissing] = useState(false);

  const refresh = useRef(() => {});
  useEffect(() => {
    let alive = true;
    refresh.current = () =>
      fetch(`/api/bookings/${initial}`, { cache: "no-store" })
        .then(async (r) => {
          if (r.status === 404) return alive && setMissing(true);
          const d: { booking: Booking; now: number } = await r.json();
          if (!alive) return;
          setOffset(d.now - Date.now());
          setBooking(d.booking);
        })
        .catch(() => {});
    refresh.current();
    // Админ баталгаажуулсныг мэдэхийн тулд хэдэн секунд тутам асууна.
    const t = setInterval(() => refresh.current(), 3000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [initial]);

  const ticketBox = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const download = async () => {
    const node = ticketBox.current?.querySelector("article");
    if (!node || !booking) return;
    setSaving(true);
    try {
      const { toPng } = await import("html-to-image");
      const url = await toPng(node as HTMLElement, {
        pixelRatio: 3,
        style: { transform: "none" },
        cacheBust: true,
        filter: (n) => !(n instanceof HTMLElement && n.classList.contains("shine")),
      });
      const a = document.createElement("a");
      a.href = url;
      a.download = `ticket-${booking.seat.id}.png`;
      a.click();
    } finally {
      setSaving(false);
    }
  };

  const router = useRouter();
  const reset = () => {
    clearBookingId();
    router.push("/");
  };

  if (missing)
    return (
      <div className="pop text-center">
        <p className="text-zinc-400">Захиалга олдсонгүй.</p>
        <button type="button" onClick={reset} className={`${gold} mt-6`}>
          Нүүр хуудас руу
        </button>
      </div>
    );
  if (!booking) return <p className="text-center text-zinc-500">Ачаалж байна…</p>;

  const seat = `${booking.seat.label} · ${booking.seat.row}-р эгнээ, ${booking.seat.seat}-р суудал`;
  const view = () => {

  // Өөр суудал сонгоод ирсэн ч 1 хүн 1 тасалбар тул өмнөх захиалгыг харуулж байгаагаа хэлнэ.
  const notice =
    requested && requested !== booking.seat.id && (booking.status === "pending" || booking.status === "paid") ? (
      <p className="mb-6 rounded-xl bg-amber-400/10 p-3 text-sm text-amber-200">
        Та аль хэдийн тасалбар авсан байна. Нэг хүн зөвхөн 1 тасалбар авна, тиймээс шинэ суудал
        ({requested}) сонгогдсонгүй.
      </p>
    ) : null;

  if (booking.status === "paid")
    return (
      <div role="status" className="pop text-center">
        {notice}
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-b from-amber-200 to-amber-400 text-4xl text-amber-950 shadow-[0_0_50px_rgba(251,191,36,0.6)]">
          ✓
        </div>
        <h1 className="mt-6 font-serif text-4xl italic text-amber-200">Баталгаажлаа!</h1>
        <p className="mt-3 text-zinc-300">
          {plainName(booking.name) ? `${plainName(booking.name)}, таны` : "Таны"} төлбөр баталгаажиж суудал тань захиалагдлаа.
        </p>
        <p className="mt-2 text-sm text-zinc-500">{seat}</p>
        <div ref={ticketBox} className="mt-8 text-left">
          <Ticket seat={booking.seat} index={0} name={plainName(booking.name)} />
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={download} disabled={saving} className={`${gold} disabled:opacity-60`}>
            {saving ? "Бэлдэж байна…" : "⬇ Тасалбар татах"}
          </button>
          <Link href="/" className={`${ghost} inline-block`}>
            Нүүр хуудас руу
          </Link>
        </div>
      </div>
    );

  if (booking.status === "pending")
    return (
      <div role="status" className="pop text-center">
        {notice}
        <p className="text-xs uppercase tracking-[0.4em] text-amber-300/70">Төлбөр шалгаж байна</p>
        <div className="mt-6 text-amber-200">
          <Countdown booking={booking} offset={offset} onEnd={() => refresh.current()} />
        </div>
        <p className="mt-6 text-zinc-300">
          Админ таны төлбөрийг шалгаж байна. Энэ хугацаанд таны суудал түр хадгалагдсан байна.
        </p>
        <p className="mt-2 text-sm text-zinc-500">{seat}</p>
        <p className="mt-4 rounded-xl bg-white/5 p-3 text-xs text-zinc-400">
          5 минутын дотор төлбөр орж ирэхгүй бол таны суудал цуцлагдана.
        </p>
      </div>
    );

  return (
    <div role="status" className="pop text-center">
      <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-rose-900 text-4xl text-rose-100">
        ✕
      </div>
      <h1 className="mt-6 font-serif text-3xl italic text-rose-200">Суудал цуцлагдлаа</h1>
      <p className="mt-3 text-zinc-300">
        {booking.status === "expired"
          ? "5 минутын дотор төлбөр орж ирээгүй тул таны суудал түр цуцлагдлаа."
          : "Админ таны төлбөрийг олж чадаагүй тул захиалга цуцлагдлаа."}
      </p>
      <p className="mt-2 text-sm text-zinc-500">{seat}</p>
      <button type="button" onClick={reset} className={`${gold} mt-8`}>
        Дахин суудал сонгох
      </button>
    </div>
  );
  };
  return (
    <div className={`mx-auto w-full ${booking.status === "paid" ? "max-w-5xl" : "max-w-md"}`}>{view()}</div>
  );
}

function Payment() {
  const router = useRouter();
  const params = useSearchParams();
  const dialog = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const bookingId = useBookingId();

  // 1 хүн 1 тасалбар: зөвхөн эхний суудлыг авна.
  const seat = (params.get("seats") ?? "").split(",").map(parseSeat).find(Boolean) ?? null;
  const tickets = seat ? [seat.id] : [];
  const pkg = parsePkg(params.get("pkg"));
  const drink = parseDrink(params.get("drink"));
  const extras = parseExtras(params.get("extras"));

  const book = async () => {
    if (!seat) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: getClientId(), name: withOrder(name, pkg, drink, extras), seatId: seat.id }),
      });
      const d = await res.json();
      dialog.current?.close();
      if (res.ok) {
        setBookingId(d.booking.id);
      } else if (d.error === "already_booked" && d.bookingId) {
        setBookingId(d.bookingId);
      } else if (d.error === "seat_taken") {
        setError("Уучлаарай, энэ суудлыг өөр хүн авчихлаа. Өөр суудал сонгоно уу.");
      } else {
        setError("Алдаа гарлаа. Дахин оролдоно уу.");
      }
    } catch {
      setError("Сүлжээний алдаа. Дахин оролдоно уу.");
    } finally {
      setBusy(false);
    }
  };

  if (bookingId === undefined) return null;
  if (bookingId) return <Status initial={bookingId} requested={seat?.id} />;

  if (tickets.length === 0)
    return (
      <div className="mx-auto max-w-md text-center">
        <p className="text-zinc-400">Суудал сонгогдоогүй байна.</p>
        <Link href="/" className={`${gold} mt-6 inline-block`}>
          Суудал сонгох
        </Link>
      </div>
    );

  return (
    <div className="pop mx-auto max-w-md">
      <button type="button" onClick={() => router.back()} className={`${ghost} !px-4 !py-2 text-sm`}>
        ← Буцах
      </button>

      <h1 className="mt-6 text-center font-serif text-4xl italic text-amber-200">Payment</h1>

      <div className="mt-6 rounded-2xl bg-gradient-to-br from-[#f8f0df] to-[#e5d5b8] p-7 text-[#2a1a1c] shadow-[0_20px_60px_rgba(251,191,36,0.18)]">
        <dl className="space-y-5">
          <div>
            <dt className="text-[10px] uppercase tracking-[0.3em] text-rose-800">Дансны дугаар</dt>
            <dd className="mt-1 flex items-center justify-between gap-3">
              <span className="break-all font-mono text-xl font-semibold sm:text-2xl">{ACCOUNT.number}</span>
              <button
                type="button"
                onClick={() =>
                  navigator.clipboard.writeText(ACCOUNT.number).then(() => setCopied(true))
                }
                className="cursor-pointer rounded-full bg-rose-900 px-4 py-1.5 text-xs text-amber-100 transition hover:bg-rose-800"
              >
                {copied ? "Хууллаа ✓" : "Хуулах"}
              </button>
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-[0.3em] text-rose-800">Эзэмшигч</dt>
            <dd className="mt-1 text-xl font-semibold">{ACCOUNT.owner}</dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-[0.3em] text-rose-800">
              Тасалбарын дугаар
            </dt>
            <dd className="mt-2 flex flex-wrap gap-2">
              {tickets.map((id) => (
                <span key={id} className="rounded-lg bg-rose-900 px-3 py-1 font-mono text-sm text-amber-100">
                  {id}
                </span>
              ))}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-[0.3em] text-rose-800">Багц</dt>
            <dd className="mt-1 text-lg font-semibold">
              {pkg === "combo" ? `🍿 Тасалбар + Попкорн + ${DRINKS[drink]}` : "🎟️ Зөвхөн тасалбар"}
            </dd>
          </div>
          {extrasList(extras).length > 0 && (
            <div>
              <dt className="text-[10px] uppercase tracking-[0.3em] text-rose-800">Нэмэлт</dt>
              <dd className="mt-1 space-y-0.5 text-sm font-semibold">
                {extrasList(extras).map((x) => (
                  <p key={x} className="flex justify-between">
                    <span>
                      {EXTRAS[x].label} × {extras[x]}
                    </span>
                    <span>{money(EXTRAS[x].price * (extras[x] ?? 0))}</span>
                  </p>
                ))}
              </dd>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t-2 border-dashed border-rose-900/30 pt-5">
            <dt className="text-sm">Нийт дүн</dt>
            <dd className="font-serif text-3xl font-semibold">{money(tickets.length * pkgPrice(pkg) + extrasPrice(extras))}</dd>
          </div>
        </dl>

        <p className="mt-6 rounded-xl bg-rose-900/10 p-4 text-sm">
          Гүйлгээний утга дээр <b>өөрийн нэр</b>, <b>анги</b>, <b>тасалбарын дугаараа</b> бичнэ үү.
          <span className="mt-1 block font-mono text-xs">Жишээ: {name.trim() || "Bagaa"}, 12-4, {tickets.join(" ")}</span>
        </p>
      </div>

      <label className="mt-6 block">
        <span className="text-xs uppercase tracking-[0.3em] text-zinc-400">Таны нэр</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={20}
          autoComplete="name"
          placeholder="Гүйлгээний утга дээр бичсэн нэр"
          className="mt-2 w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-zinc-100 outline-none focus:border-amber-300"
        />
      </label>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-rose-900/40 p-3 text-sm text-rose-100">
          {error}
        </p>
      )}

      <button
        type="button"
        disabled={!name.trim()}
        onClick={() => dialog.current?.showModal()}
        className={`${gold} mt-4 w-full disabled:cursor-not-allowed disabled:opacity-40`}
      >
        Суудал баталгаажуулах
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="confirm-title"
        className="m-auto w-[min(360px,calc(100%-2rem))] rounded-3xl border border-white/10 bg-[#15111c] p-7 text-center text-zinc-100 backdrop:bg-black/70 backdrop:backdrop-blur-sm open:[animation:pop_0.4s_ease]"
      >
        <h2 id="confirm-title" className="font-serif text-2xl italic text-amber-200">
          Төлбөрөө төлчихсөн үү?
        </h2>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button type="button" onClick={() => dialog.current?.close()} className={ghost}>
            Үгүй
          </button>
          <button type="button" disabled={busy} onClick={book} className={gold}>
            Тийм
          </button>
        </div>
      </dialog>
    </div>
  );
}

export default function PaymentPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-[#07060b] px-4 py-12 text-zinc-100">
      <div className="w-full max-w-4xl">
        <Suspense>
          <Payment />
        </Suspense>
      </div>
    </main>
  );
}
