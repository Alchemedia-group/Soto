import type { Doc, Payment } from "./types";
import { totals } from "./format";

/* Deposits and partial payments. A document has a total (from its lines) and a list of payments received.
   Everything shown anywhere (paperwork, dashboard, reminders) is derived from those two, so it can never disagree. */

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Money received so far. Invoices marked "Cobrada" before payments existed count as fully paid. */
export function paidOf(d: Doc): number {
  const sum = r2((d.payments ?? []).reduce((s, p) => s + p.amount, 0));
  if (d.type === "invoice" && d.status === "paid" && !(d.payments?.length)) return totals(d).total;
  return sum;
}
export const balanceOf = (d: Doc) => Math.max(0, r2(totals(d).total - paidOf(d)));
export const isFullyPaid = (d: Doc) => totals(d).total > 0 && balanceOf(d) <= 0.004 && paidOf(d) > 0;
export const payState = (d: Doc): "none" | "partial" | "paid" => (isFullyPaid(d) ? "paid" : paidOf(d) > 0.004 ? "partial" : "none");
export const paidPct = (d: Doc) => { const t = totals(d).total; return t > 0 ? Math.min(100, Math.round((paidOf(d) / t) * 100)) : 0; };

/** The deposit asked for, in euros (0 = none). */
export function depositAmount(d: Doc): number {
  if (!d.deposit || !(d.deposit.value > 0)) return 0;
  const t = totals(d).total;
  return r2(Math.min(t, d.deposit.kind === "percent" ? (t * Math.min(100, d.deposit.value)) / 100 : d.deposit.value));
}
/** Percentage label for the deposit, if it makes sense to show one. */
export function depositPct(d: Doc): number | null {
  if (!d.deposit || !(d.deposit.value > 0)) return null;
  if (d.deposit.kind === "percent") return d.deposit.value;
  const t = totals(d).total;
  return t > 0 ? Math.round((depositAmount(d) / t) * 1000) / 10 : null;
}
export const depositPending = (d: Doc) => Math.max(0, r2(depositAmount(d) - paidOf(d)));

/** Quote already turned into a live invoice: the money lives on the invoice from then on, so it is not counted twice. */
export const hasLiveInvoice = (d: Doc, all: Doc[]) => d.type === "quote" && all.some((x) => x.fromQuoteId === d.id && x.status !== "cancelled");
/** Documents whose payments count as cash received (invoices, and quotes not yet invoiced). */
export const cashDocs = (all: Doc[]) => all.filter((d) => d.type === "invoice" || !hasLiveInvoice(d, all));
export const allPayments = (all: Doc[]): Payment[] => cashDocs(all).flatMap((d) => d.payments ?? []);

export type PayRow = { kind: "deposit" | "partial" | "final"; date: string; amount: number; method?: Payment["method"]; note?: string };
/** Payments in date order, with the wording kind decided (first with a deposit = deposit). */
export function payRows(d: Doc): PayRow[] {
  const list = [...(d.payments ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  return list.map((p, i) => ({
    kind: p.kind ?? (i === 0 && d.deposit ? "deposit" : "partial"),
    date: p.date, amount: p.amount, method: p.method, note: p.note,
  }));
}
