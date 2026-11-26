import type { Client, Doc, Settings } from "./types";
import { totals } from "./format";
import { langOf, moneyL, words } from "./i18n";

/** Message sent with a quote / invoice (WhatsApp, email, share sheet), in the document's language. */
export function shareMessage(doc: Doc, client: Client | undefined, s: Settings, acceptUrl?: string) {
  const L = langOf(doc.lang);
  const w = words(L);
  const total = moneyL(L, totals(doc).total);
  const what = doc.type === "quote" ? w.sendQuote(doc.number, s.companyName, total) : w.sendInvoice(doc.number, s.companyName, total);
  return `${w.greeting(client?.name ?? "")} ${what}${acceptUrl ? " " + w.acceptHere(acceptUrl) : ""}`;
}

export const shareSubject = (doc: Doc, s: Settings) => words(langOf(doc.lang)).mailSubject(doc.type, doc.number, s.companyName);
