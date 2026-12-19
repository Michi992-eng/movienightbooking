"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { setAdminPassword, useAdminPassword } from "../client";
import { BACK, CENTER, WING } from "../seats";

type Booking = {
  id: string;
  name: string;
  seat: { id: string; label: string; row: number; seat: number };
  status: "pending" | "paid" | "released" | "expired";
  createdAt: number;
  expiresAt: number;
};

const LABEL = {
  pending: ["Хүлээгдэж байна", "bg-amber-400/20 text-amber-200"],
  paid: ["Төлөгдсөн", "bg-emerald-500/20 text-emerald-200"],
  released: ["Цуцалсан", "bg-zinc-600/40 text-zinc-300"],
  expired: ["Хугацаа дууссан", "bg-rose-900/50 text-rose-200"],
} as const;

function beep(ctx: AudioContext) {
  [880, 1175].forEach((f, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = f;
    o.connect(g).connect(ctx.destination);
    const t = ctx.currentTime + i * 0.18;
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.start(t);
    o.stop(t + 0.16);
  });
}



function MapBlock({
  prefix,
  rows,
  seats,
  taken,
  focus,
  onFocus,
  label,
}: {
  prefix: string;
  rows: number;
  seats: number;
  taken: Map<string, Booking>;
  focus: string | null;
  onFocus: (id: string) => void;
  label?: string;
}) {
  return (
    <section className="flex flex-col items-center gap-1.5">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex gap-1">
          {Array.from({ length: seats }, (_, s) => {
            const id = `${prefix}-${r + 1}-${s + 1}`;
            const b = taken.get(id);
            const on = focus === id;
            return (
              <button
                type="button"
                key={id}
                title={b ? `${b.name} · ${b.seat.row}-р эгнээ, ${b.seat.seat}-р суудал` : `${r + 1}-р эгнээ, ${s + 1}-р суудал`}
                onClick={() => b && onFocus(id)}
                className={`flex h-6 w-6 items-center justify-center rounded-t-lg rounded-b border-b-2 text-[10px] font-semibold ${
                  b?.status === "paid"
                    ? "border-emerald-700 bg-emerald-400 text-emerald-950"
                    : b
                    ? "border-amber-700 bg-amber-300 text-amber-950"
                    : "border-zinc-800 bg-zinc-800 text-zinc-600"
                } ${b ? "cursor-pointer" : "cursor-default"} ${on ? "scale-125 ring-2 ring-white" : ""}`}
              >
                {b ? [...b.name.trim()][0]?.toUpperCase() : ""}
              </button>
            );
          })}
        </div>
      ))}
      {label && <p className="mt-1 text-[10px] uppercase tracking-widest text-zinc-600">{label}</p>}
    </section>
  );
}

function AdminMap({
  bookings,
  focus,
  onFocus,
}: {
  bookings: Booking[];
  focus: string | null;
  onFocus: (id: string) => void;
}) {
  const taken = new Map<string, Booking>();
  for (const b of bookings) if (b.status === "paid" || b.status === "pending") taken.set(b.seat.id, b);
  const p = { taken, focus, onFocus };
  return (
    <div className="mt-6 rounded-2xl bg-white/5 p-4">
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-zinc-400">
        <span className="flex items-center gap-2"><i className="h-3 w-3 rounded bg-emerald-400" /> Төлсөн</span>
        <span className="flex items-center gap-2"><i className="h-3 w-3 rounded bg-amber-300" /> Хүлээгдэж байна</span>
        <span className="flex items-center gap-2"><i className="h-3 w-3 rounded bg-zinc-800" /> Сул</span>
      </div>
      <div className="overflow-x-auto pb-2">
        <div className="mx-auto w-max">
          <div className="mx-auto mb-4 h-5 w-3/5 rounded-t-[100%] border-t-4 border-amber-100/80" />
          <p className="-mt-3 mb-4 text-center text-[10px] tracking-[0.5em] text-amber-100/50">ДЭЛГЭЦ</p>
          <div className="flex items-start justify-center gap-4">
            <MapBlock prefix="L" {...WING} {...p} />
            <MapBlock prefix="C" {...CENTER} {...p} />
            <MapBlock prefix="R" {...WING} {...p} />
          </div>
          <div className="mt-2 flex justify-between gap-4">
            <MapBlock prefix="BL" {...BACK} {...p} />
            <MapBlock prefix="BR" {...BACK} {...p} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Left({ until, now }: { until: number; now: number }) {
  const s = Math.max(0, Math.ceil((until - now) / 1000));
  return (
    <span className="font-mono tabular-nums">
      {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
    </span>
  );
}

export default function Admin() {
  const password = useAdminPassword();
  const [now, setNow] = useState(0);
  const [input, setInput] = useState("");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const offsetRef = useRef(0);
  const seen = useRef<Set<string> | null>(null); // өмнө нь харсан захиалгууд
  const audio = useRef<AudioContext | null>(null);
  const [alerts, setAlerts] = useState(false);
  const setOffset = (v: number) => (offsetRef.current = v);
  const [error, setError] = useState("");
  const [focus, setFocus] = useState<string | null>(null);


  const load = useCallback(async () => {
    if (!password) return;
    const res = await fetch("/api/admin/bookings", {
      cache: "no-store",
      headers: { "x-admin-password": password },
    });
    if (res.status === 401) {
      setAdminPassword(null);
      setError("Нууц үг буруу байна.");
      return;
    }
    const d: { bookings: Booking[]; now: number } = await res.json();
    setBookings(d.bookings);

    // Шинээр ирсэн хүлээгдэж буй захиалгыг мэдэгдэнэ (эхний ачаалалд биш).
    const fresh = d.bookings.filter((b) => b.status === "pending" && !seen.current?.has(b.id));
    if (seen.current && fresh.length) {
      if (audio.current) beep(audio.current);
      if (typeof Notification !== "undefined" && Notification.permission === "granted")
        for (const b of fresh)
          new Notification("Шинэ захиалга · 5 минут", {
            body: `${b.name} — ${b.seat.label}, ${b.seat.row}-р эгнээ, ${b.seat.seat}-р суудал`,
            tag: b.id,
          });
    }
    seen.current = new Set(d.bookings.map((b) => b.id));
    const waiting = d.bookings.filter((b) => b.status === "pending").length;
    document.title = waiting ? `(${waiting}) Шинэ захиалга · Admin` : "Admin";
    setOffset(d.now - Date.now());
    setNow(d.now);
  }, [password]);

  useEffect(() => {
    if (!password) return;
    const first = setTimeout(load, 0);
    const t = setInterval(load, 3000);
    const tick = setInterval(() => setNow(Date.now() + offsetRef.current), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
      clearInterval(tick);
    };
  }, [password, load]);

  const enableAlerts = async () => {
    audio.current ??= new AudioContext();
    await audio.current.resume();
    beep(audio.current); // дууг шалгах
    if (typeof Notification !== "undefined" && Notification.permission === "default")
      await Notification.requestPermission();
    setAlerts(true);
  };

  const act = async (id: string, action: "confirm" | "release") => {
    await fetch(`/api/admin/bookings/${id}`, {
      method: "POST",
      headers: { "x-admin-password": password ?? "", "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    load();
  };

  if (password === undefined) return null;

  if (!password)
    return (
      <main className="flex flex-1 items-center justify-center bg-[#07060b] px-4 text-zinc-100">
        <form
          className="w-full max-w-xs space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            setAdminPassword(input);
          }}
        >
          <h1 className="text-center font-serif text-3xl italic text-amber-200">Admin</h1>
          <input
            type="password"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Нууц үг"
            className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 outline-none focus:border-amber-300"
          />
          {error && <p className="text-sm text-rose-300">{error}</p>}
          <button className="w-full cursor-pointer rounded-full bg-gradient-to-r from-amber-300 to-amber-500 px-6 py-3 font-semibold text-amber-950">
            Нэвтрэх
          </button>
        </form>
      </main>
    );

  const count = (s: Booking["status"]) => bookings.filter((b) => b.status === s).length;

  return (
    <main className="flex-1 bg-[#07060b] px-4 py-10 text-zinc-100">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-serif text-3xl italic text-amber-200">Захиалгууд</h1>
          <button
            onClick={enableAlerts}
            disabled={alerts}
            className="cursor-pointer rounded-full border border-white/15 px-4 py-1.5 text-sm text-zinc-300 hover:bg-white/10 disabled:cursor-default disabled:text-emerald-300"
          >
            {alerts ? "🔔 Мэдэгдэл асаалттай" : "🔔 Мэдэгдэл асаах"}
          </button>
        </div>
        {!alerts && (
          <p className="mt-2 text-xs text-zinc-500">
            Шинэ захиалга ирэхэд дуугарч мэдэгдэл гаргахын тулд товчийг дарна. Хуудсаа нээлттэй байлгана.
          </p>
        )}
        <p className="mt-2 text-sm text-zinc-400">
          Хүлээгдэж байна {count("pending")} · Төлөгдсөн {count("paid")} · Нийт {bookings.length}
        </p>

        <AdminMap bookings={bookings} focus={focus} onFocus={setFocus} />

        <h2 className="mt-8 text-lg font-semibold text-emerald-200">
          Төлбөр төлсөн ({count("paid")})
        </h2>
        <ul className="mt-3 space-y-2">
          {count("paid") === 0 && <li className="text-sm text-zinc-500">Одоогоор төлсөн хүн алга.</li>}
          {bookings
            .filter((b) => b.status === "paid")
            .map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => setFocus(focus === b.seat.id ? null : b.seat.id)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-left ${
                    focus === b.seat.id ? "bg-emerald-500/25 ring-1 ring-emerald-300" : "bg-emerald-500/10 hover:bg-emerald-500/15"
                  }`}
                >
                  <span className="truncate font-medium">{b.name}</span>
                  <span className="shrink-0 text-sm text-zinc-300">
                    {b.seat.label} · {b.seat.row}-р эгнээ, {b.seat.seat}-р суудал
                  </span>
                </button>
              </li>
            ))}
        </ul>

        <h2 className="mt-8 text-lg font-semibold text-zinc-200">Бүх захиалга</h2>
        <ul className="mt-3 space-y-3">
          {bookings.length === 0 && <li className="text-zinc-500">Захиалга алга.</li>}
          {bookings.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-4 rounded-2xl bg-white/5 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{b.name}</p>
                <p className="text-sm text-zinc-400">
                  {b.seat.label} · {b.seat.row}-р эгнээ, {b.seat.seat}-р суудал
                </p>
                <p className="font-mono text-xs text-zinc-500">{b.seat.id}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs ${LABEL[b.status][1]}`}>
                {LABEL[b.status][0]}
                {b.status === "pending" && (
                  <>
                    {" · "}
                    <Left until={b.expiresAt} now={now} />
                  </>
                )}
              </span>
              <div className="flex gap-2">
                {b.status === "pending" && (
                  <button
                    onClick={() => act(b.id, "confirm")}
                    className="cursor-pointer rounded-full bg-emerald-500 px-4 py-1.5 text-sm font-semibold text-emerald-950"
                  >
                    Төлбөр орсон
                  </button>
                )}
                {(b.status === "pending" || b.status === "paid") && (
                  <button
                    onClick={() => confirm("Энэ захиалгыг цуцлах уу?") && act(b.id, "release")}
                    className="cursor-pointer rounded-full border border-white/15 px-4 py-1.5 text-sm text-zinc-300 hover:bg-white/10"
                  >
                    Цуцлах
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
