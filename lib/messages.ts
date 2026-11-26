import type { Client, Doc, Settings } from "./types";
import { totals } from "./format";
import { langOf, moneyL, words } from "./i18n";
import { balanceOf, depositAmount, depositPct, isFullyPaid, paidOf } from "./payments";

/** Message sent with a quote / invoice (WhatsApp, email, share sheet), in the document's language. */
export function shareMessage(doc: Doc, client: Client | undefined, s: Settings, acceptUrl?: string) {
  const L = langOf(doc.lang);
  const w = words(L);
  const total = moneyL(L, totals(doc).total);
  const what = doc.type === "quote" ? w.sendQuote(doc.number, s.companyName, total) : w.sendInvoice(doc.number, s.companyName, total);
  const extra: string[] = [];
  if (doc.type === "quote" && depositAmount(doc) > 0 && paidOf(doc) < depositAmount(doc)) {
    const pct = depositPct(doc);
    extra.push(w.depositMsg(moneyL(L, depositAmount(doc)), pct == null ? "" : String(pct).replace(".", L === "en" ? "." : ",")));
  }
  if (doc.type === "invoice" && isFullyPaid(doc)) extra.push(w.paidMsg);
  else if (paidOf(doc) > 0.004) extra.push(w.partialMsg(moneyL(L, paidOf(doc)), moneyL(L, balanceOf(doc))));
  return `${w.greeting(client?.name ?? "")} ${what}${extra.length ? " " + extra.join(" ") : ""}${acceptUrl ? " " + w.acceptHere(acceptUrl) : ""}`;
}

export const shareSubject = (doc: Doc, s: Settings) => words(langOf(doc.lang)).mailSubject(doc.type, doc.number, s.companyName);
