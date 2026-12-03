import type { Client, Doc, Settings } from "./types";
import { totals } from "./format";
import { langOf, moneyL, words } from "./i18n";
import { balanceOf, isFullyPaid, paidOf } from "./payments";

/** Message sent with a quote / invoice (WhatsApp, email, share sheet), in the document's language.
 *  A quote's message carries no amounts and no deposit: the client sees the whole quote when they open it. */
export function shareMessage(doc: Doc, client: Client | undefined, s: Settings, acceptUrl?: string) {
  const L = langOf(doc.lang);
  const w = words(L);
  const greeting = w.greeting(client?.name ?? "");
  if (doc.type === "quote") return `${greeting} ${w.sendQuote(doc.number, s.companyName)}${acceptUrl ? " " + w.acceptHere(acceptUrl) : ""}`;
  const extra: string[] = [];
  if (isFullyPaid(doc)) extra.push(w.paidMsg);
  else if (paidOf(doc) > 0.004) extra.push(w.partialMsg(moneyL(L, paidOf(doc)), moneyL(L, balanceOf(doc))));
  return `${greeting} ${w.sendInvoice(doc.number, s.companyName, moneyL(L, totals(doc).total))}${extra.length ? " " + extra.join(" ") : ""}`;
}

export const shareSubject = (doc: Doc, s: Settings) => words(langOf(doc.lang)).mailSubject(doc.type, doc.number, s.companyName);
