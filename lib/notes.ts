import type { NoteEntry, Notebook } from "./types";
import { fmtDate, norm } from "./format";

/* Notas de obra helpers: totals, grouping by day, the summary to send, and the invoice lines. No prices live in a notebook. */

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const num = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });
export const fmtHours = (n: number) => `${num.format(n)} h`;
export const fmtQty = (n: number) => num.format(n);

export const entriesOf = (all: NoteEntry[], notebookId: string) => all.filter((e) => e.notebookId === notebookId);
const newest = (a: NoteEntry, b: NoteEntry) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

export function notebookStats(all: NoteEntry[], notebookId: string) {
  const list = entriesOf(all, notebookId).sort(newest);
  return {
    hours: r2(list.filter((e) => e.kind === "hours").reduce((s, e) => s + e.hours, 0)),
    materials: list.filter((e) => e.kind === "material").length,
    notes: list.filter((e) => e.kind === "note" && !e.done).length,
    last: list[0] as NoteEntry | undefined,
    count: list.length,
  };
}

export function groupByDay(list: NoteEntry[]): { date: string; items: NoteEntry[] }[] {
  const days = new Map<string, NoteEntry[]>();
  [...list].sort(newest).forEach((e) => days.set(e.date, [...(days.get(e.date) ?? []), e]));
  return [...days.entries()].map(([date, items]) => ({ date, items }));
}

export const entryLine = (e: NoteEntry) =>
  e.kind === "hours" ? `${fmtHours(e.hours)}${e.title ? " · " + e.title : ""}`
  : e.kind === "material" ? `${fmtQty(e.qty)} × ${e.title}`
  : e.title;

/** Plain-text summary to send to whoever hired you (hours and material by day). Private notes are left out. */
export function summaryText(nb: Pick<Notebook, "name">, all: NoteEntry[], forWho?: string): string {
  const list = all.filter((e) => e.kind !== "note").sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  if (!list.length) return "";
  const hours = list.filter((e) => e.kind === "hours"), mats = list.filter((e) => e.kind === "material");
  const out = [`Resumen · ${nb.name}`];
  if (forWho) out.push(`Para: ${forWho}`);
  out.push(`Del ${fmtDate(list[0].date)} al ${fmtDate(list[list.length - 1].date)}`);
  if (hours.length) {
    out.push("", "HORAS", ...hours.map((e) => `${fmtDate(e.date)} · ${fmtHours(e.hours)}${e.title ? " · " + e.title : ""}`), `Total: ${fmtHours(r2(hours.reduce((s, e) => s + e.hours, 0)))}`);
  }
  if (mats.length) out.push("", "MATERIAL", ...mats.map((e) => `${fmtDate(e.date)} · ${fmtQty(e.qty)} × ${e.title}`));
  return out.join("\n");
}

/** Invoice lines from a notebook: one line with all the hours, and one per material (same name = summed). Prices come from the catalog when the name matches, else 0 for the owner to fill in. */
export function invoiceLines(nb: Pick<Notebook, "name">, all: NoteEntry[], price: (name: string) => { price: number; vat: number } | undefined) {
  const lines: { description: string; qty: number; price: number; vat?: number }[] = [];
  const hours = r2(all.filter((e) => e.kind === "hours").reduce((s, e) => s + e.hours, 0));
  if (hours > 0) lines.push({ description: `Horas de trabajo · ${nb.name}`, qty: hours, price: 0 });
  const mats = new Map<string, { name: string; qty: number }>();
  for (const e of all.filter((x) => x.kind === "material" && x.title.trim())) {
    const k = norm(e.title);
    const cur = mats.get(k) ?? { name: e.title.trim(), qty: 0 };
    cur.qty = r2(cur.qty + e.qty);
    mats.set(k, cur);
  }
  mats.forEach((m) => { const p = price(m.name); lines.push({ description: m.name, qty: m.qty || 1, price: p?.price ?? 0, ...(p ? { vat: p.vat } : {}) }); });
  return lines;
}
