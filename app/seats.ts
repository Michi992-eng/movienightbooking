export const CENTER = { rows: 9, seats: 14 };
export const WING = { rows: 11, seats: 6 };
export const BACK = { rows: 1, seats: 12 };

export type Seat = { id: string; label: string; row: number; seat: number };

export const BLOCKS: Record<string, { label: string; rows: number; seats: number }> = {
  L: { label: "Зүүн жигүүр", ...WING },
  C: { label: "Гол хэсэг", ...CENTER },
  R: { label: "Баруун жигүүр", ...WING },
  BL: { label: "Зүүн арын эгнээ", ...BACK },
  BR: { label: "Баруун арын эгнээ", ...BACK },
};

/** "C-3-5" -> Seat, буруу эсвэл байхгүй суудал бол null. */
export function parseSeat(id: unknown): Seat | null {
  if (typeof id !== "string") return null;
  const m = /^(L|C|R|BL|BR)-(\d+)-(\d+)$/.exec(id);
  if (!m) return null;
  const block = BLOCKS[m[1]];
  const row = Number(m[2]);
  const seat = Number(m[3]);
  if (row < 1 || row > block.rows || seat < 1 || seat > block.seats) return null;
  return { id, label: block.label, row, seat };
}
