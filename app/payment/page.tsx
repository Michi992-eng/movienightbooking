"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { EVENT, money } from "../ticket";

const ACCOUNT = { number: "MN500004000", owner: "Bold" };

const gold =
  "cursor-pointer rounded-full bg-gradient-to-r from-amber-300 to-amber-500 px-6 py-3.5 font-semibold text-amber-950 shadow-[0_8px_40px_rgba(251,191,36,0.4)] transition-transform hover:scale-[1.03] active:scale-95";
const ghost =
  "cursor-pointer rounded-full border border-white/15 px-6 py-3.5 text-zinc-300 transition hover:bg-white/10";

function Payment() {
  const router = useRouter();
  const params = useSearchParams();
  const dialog = useRef<HTMLDialogElement>(null);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);

  const tickets = [
    ...new Set(
      (params.get("seats") ?? "").split(",").filter((id) => /^(L|C|R|BL|BR)-\d+-\d+$/.test(id)),
    ),
  ];

  if (tickets.length === 0)
    return (
      <div className="text-center">
        <p className="text-zinc-400">Суудал сонгогдоогүй байна.</p>
        <Link href="/" className={`${gold} mt-6 inline-block`}>
          Суудал сонгох
        </Link>
      </div>
    );

  if (done)
    return (
      <div role="status" className="pop text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-b from-amber-200 to-amber-400 text-4xl text-amber-950 shadow-[0_0_50px_rgba(251,191,36,0.6)]">
          ✓
        </div>
        <h1 className="mt-6 font-serif text-4xl italic text-amber-200">Баярлалаа!</h1>
        <p className="mt-3 text-zinc-300">
          Админ төлбөрийг тань шалгаад танд message очно.
        </p>
        <p className="mt-2 font-mono text-sm text-zinc-500">{tickets.join(", ")}</p>
        <Link href="/" className={`${ghost} mt-8 inline-block`}>
          Нүүр хуудас руу
        </Link>
      </div>
    );

  return (
    <div className="pop">
      <button type="button" onClick={() => router.back()} className={`${ghost} !px-4 !py-2 text-sm`}>
        ← Буцах
      </button>

      <h1 className="mt-6 text-center font-serif text-4xl italic text-amber-200">Payment</h1>

      <div className="mt-6 rounded-2xl bg-gradient-to-br from-[#f8f0df] to-[#e5d5b8] p-7 text-[#2a1a1c] shadow-[0_20px_60px_rgba(251,191,36,0.18)]">
        <dl className="space-y-5">
          <div>
            <dt className="text-[10px] uppercase tracking-[0.3em] text-rose-800">Дансны дугаар</dt>
            <dd className="mt-1 flex items-center justify-between gap-3">
              <span className="font-mono text-2xl font-semibold">{ACCOUNT.number}</span>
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
          <div className="flex items-baseline justify-between border-t-2 border-dashed border-rose-900/30 pt-5">
            <dt className="text-sm">Нийт дүн</dt>
            <dd className="font-serif text-3xl font-semibold">{money(tickets.length * EVENT.price)}</dd>
          </div>
        </dl>

        <p className="mt-6 rounded-xl bg-rose-900/10 p-4 text-sm">
          Гүйлгээний утга дээр <b>өөрийн нэр</b> болон <b>тасалбарын дугаараа</b> бичнэ үү.
          <span className="mt-1 block font-mono text-xs">Жишээ: Нэр {tickets.join(" ")}</span>
        </p>
      </div>

      <button type="button" onClick={() => dialog.current?.showModal()} className={`${gold} mt-6 w-full`}>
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
          <button
            type="button"
            onClick={() => {
              dialog.current?.close();
              setDone(true);
            }}
            className={gold}
          >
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
      <div className="w-full max-w-md">
        <Suspense>
          <Payment />
        </Suspense>
      </div>
    </main>
  );
}
