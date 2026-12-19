import type { Booking } from "./bookings";

const send = (url: string, body: unknown) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(4000),
  });

/**
 * Админы утас руу push илгээнэ. Тохируулсан сувгуудаар (Discord, ntfy) явуулна,
 * аль нь ч тохируулаагүй бол юу ч хийхгүй. Алдаа гарсан ч захиалгыг гацаахгүй.
 */
export async function notifyAdmin(b: Booking) {
  const text = `${b.name} — ${b.seat.label}, ${b.seat.row}-р эгнээ, ${b.seat.seat}-р суудал`;
  const site = process.env.SITE_URL;
  const jobs: Promise<unknown>[] = [];

  const discord = process.env.DISCORD_WEBHOOK_URL;
  if (discord)
    jobs.push(
      send(discord, {
        username: "Movie Night",
        // Нэрэнд @everyone зэрэг орсон ч хэнийг ч ping хийхгүй
        allowed_mentions: { parse: [] },
        embeds: [
          {
            title: "🎟️ Шинэ захиалга · 5 минут",
            description: `${text}\n\nТөлбөрийг шалгана уу.`,
            color: 0xfbbf24,
            ...(site ? { url: `${site}/admin` } : {}),
          },
        ],
      }),
    );

  const topic = process.env.NTFY_TOPIC;
  if (topic)
    jobs.push(
      send("https://ntfy.sh/", {
        topic,
        title: "Шинэ захиалга · 5 минут",
        message: `${text}. Төлбөрийг шалгана уу.`,
        priority: 4,
        tags: ["ticket"],
        ...(site ? { click: `${site}/admin` } : {}),
      }),
    );

  await Promise.allSettled(jobs);
}
