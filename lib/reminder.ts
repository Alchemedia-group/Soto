import type { Client, Doc, Settings } from "./types";
import { phoneForWhatsApp, today, totals } from "./format";
import { balanceOf, paidOf } from "./payments";
import { dateL, langOf, moneyL, words } from "./i18n";

export const isOverdue = (d: Doc) =>
  d.type === "invoice" && d.status === "sent" && !!d.dueDate && d.dueDate < today();

export const daysOverdue = (d: Doc) =>
  d.dueDate ? Math.max(0, Math.round((Date.parse(today()) - Date.parse(d.dueDate)) / 86400000)) : 0;

/** Friendly payment-reminder text, in the invoice's language (Spanish unless the document is set to another). */
export function reminderMessage(doc: Doc, client: Client | undefined, s: Settings) {
  const L = langOf(doc.lang);
  const w = words(L);
  const body = w
    .reminderBody({
      name: client?.name ?? "",
      company: s.companyName,
      phone: s.phone,
      n: doc.number,
      date: dateL(L, doc.date),
      total: moneyL(L, totals(doc).total),
      paid: paidOf(doc) > 0.004 ? moneyL(L, paidOf(doc)) : "",
      balance: moneyL(L, balanceOf(doc)),
      due: doc.dueDate ? dateL(L, doc.dueDate) : "",
      dueState: !doc.dueDate ? "none" : doc.dueDate < today() ? "overdue" : "upcoming",
      iban: s.iban,
      bizum: s.bizum,
    })
    .split("\n")
    .filter((l, i, a) => !(l === "" && a[i - 1] === ""))
    .join("\n")
    .trim();
  return { subject: w.reminderSubject(doc.number), body };
}

export function reminderMailto(doc: Doc, client: Client | undefined, s: Settings) {
  const { subject, body } = reminderMessage(doc, client, s);
  return `mailto:${client?.email ?? ""}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, "\r\n"))}`;
}

export function reminderWhatsApp(doc: Doc, client: Client | undefined, s: Settings) {
  const { body } = reminderMessage(doc, client, s);
  return `https://wa.me/${phoneForWhatsApp(client?.phone ?? "")}?text=${encodeURIComponent(body)}`;
}
