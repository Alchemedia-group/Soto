/* Languages a document (quote / invoice) can be SENT in. The app itself always stays in Spanish.
   This file holds every word the client sees: PDF, preview, messages, reminders and the acceptance page. */

export type Lang = "es" | "en" | "de" | "fr";

export const LANGS: { code: Lang; name: string; native: string; locale: string }[] = [
  { code: "es", name: "Español", native: "Español", locale: "es-ES" },
  { code: "en", name: "Inglés", native: "English", locale: "en-IE" },
  { code: "de", name: "Alemán", native: "Deutsch", locale: "de-DE" },
  { code: "fr", name: "Francés", native: "Français", locale: "fr-FR" },
];
export const LANG_CODES: Lang[] = ["es", "en", "de", "fr"];
export const isLang = (v: unknown): v is Lang => typeof v === "string" && (LANG_CODES as string[]).includes(v);
export const langOf = (v: unknown): Lang => (isLang(v) ? v : "es");
export const langInfo = (l: Lang) => LANGS.find((x) => x.code === l)!;

/** Money / dates / numbers in the document's language. */
export const moneyL = (l: Lang, n: number) => new Intl.NumberFormat(langInfo(l).locale, { style: "currency", currency: "EUR" }).format(n || 0);
export const numL = (l: Lang, n: number) => new Intl.NumberFormat(langInfo(l).locale, { maximumFractionDigits: 3 }).format(n || 0);
export const dateL = (l: Lang, iso: string) =>
  iso ? new Intl.DateTimeFormat(langInfo(l).locale, { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso + "T12:00:00")) : "";
export const dateTimeL = (l: Lang, iso: string) =>
  new Intl.DateTimeFormat(langInfo(l).locale, { dateStyle: "long", timeStyle: "short" }).format(new Date(iso));

type Words = {
  quote: string; invoice: string; cancelled: string;
  client: string; customerFor: string; date: string; validUntil: string; dueDate: string;
  concept: string; qty: string; price: string; vat: string; amount: string;
  subtotal: string; vatOn: (rate: string, base: string) => string; irpf: (p: string) => string;
  total: string; totalToPay: string;
  payment: string; bankTransferTo: string; bankTransfer: string; bizumTo: string; payRef: (n: string) => string; dueShort: string;
  validity: (days: number) => string; acceptedBy: string; acceptOnline: string; pageOf: (p: number, n: number) => string; services: string;
  // deposits and partial payments
  depositLabel: string; depositLine: (amount: string, pct: string) => string; depositHow: string; balanceAfterDeposit: string;
  payKind: { deposit: string; partial: string; final: string; refund: string }; methods: Record<"transfer" | "bizum" | "cash" | "card" | "other", string>;
  balanceDue: string; paidInFull: string; paidInFullNote: string; paidSoFar: (pct: string) => string;
  depositMsg: (amount: string, pct: string) => string; partialMsg: (paid: string, balance: string) => string; paidMsg: string;
  // messages
  greeting: (name: string) => string;
  sendQuote: (n: string, company: string, total: string) => string;
  sendInvoice: (n: string, company: string, total: string) => string;
  acceptHere: (url: string) => string;
  mailSubject: (kind: "quote" | "invoice", n: string, company: string) => string;
  // reminder
  reminderSubject: (n: string) => string;
  reminderBody: (o: { name: string; company: string; phone: string; n: string; date: string; total: string; paid: string; balance: string; due: string; dueState: "overdue" | "upcoming" | "none"; iban: string; bizum: string }) => string;
  // acceptance page
  items: string; decide: string; yourName: string; comment: string; commentPlaceholder: string; terms: string;
  acceptBtn: string; rejectBtn: string; nameRequired: string; sendFailed: string; alreadyAnswered: string;
  acceptedTitle: string; rejectedTitle: string; thanksAccepted: (co: string) => string; thanksRejected: (co: string) => string; noCompany: string;
};

export const WORDS: Record<Lang, Words> = {
  es: {
    quote: "Presupuesto", invoice: "Factura", cancelled: "ANULADA",
    client: "Cliente", customerFor: "Para", date: "Fecha", validUntil: "Válido hasta", dueDate: "Vencimiento",
    concept: "Concepto", qty: "Cant.", price: "Precio", vat: "IVA", amount: "Importe",
    subtotal: "Base imponible", vatOn: (r, b) => `IVA ${r}% s/ ${b}`, irpf: (p) => `Retención IRPF ${p}%`,
    total: "TOTAL", totalToPay: "TOTAL A PAGAR",
    payment: "Forma de pago", bankTransferTo: "Transferencia bancaria a", bankTransfer: "Transferencia bancaria", bizumTo: "Bizum al",
    payRef: (n) => `Indica el número de factura ${n} en el concepto.`, dueShort: "Vence",
    validity: (n) => `Presupuesto válido ${n} ${n === 1 ? "día" : "días"} desde su fecha.`, acceptedBy: "Aceptado por el cliente · firma y fecha", acceptOnline: "Acepta este presupuesto online:",
    pageOf: (p, n) => `Página ${p} de ${n}`, services: "FONTANERÍA · CLIMA · ELECTRICIDAD · FOTOVOLTAICA",
    depositLabel: "Anticipo solicitado", depositLine: (a, p) => `${a}${p ? ` (${p} % del total)` : ""}`,
    depositHow: "Se abona a cuenta del importe total. El resto se abona según las condiciones de este presupuesto.", balanceAfterDeposit: "Resto tras el anticipo",
    payKind: { deposit: "Anticipo recibido", partial: "Pago a cuenta recibido", final: "Pago final recibido", refund: "Devolución" },
    methods: { transfer: "transferencia", bizum: "Bizum", cash: "efectivo", card: "tarjeta", other: "otro" },
    balanceDue: "PENDIENTE DE PAGO", paidInFull: "PAGADA", paidInFullNote: "Pago recibido en su totalidad. ¡Gracias!", paidSoFar: (p) => `Pagado ${p} %`,
    depositMsg: (a, p) => `Para reservar el trabajo solicitamos un anticipo de ${a}${p ? ` (${p} %)` : ""}.`,
    partialMsg: (paid, bal) => `Ya hemos recibido ${paid} a cuenta; queda pendiente ${bal}.`, paidMsg: "Hemos recibido el pago completo. ¡Gracias!",
    greeting: (n) => `Hola${n ? " " + n : ""},`,
    sendQuote: (n, c, t) => `te envío el presupuesto ${n} de ${c} por importe de ${t}.`,
    sendInvoice: (n, c, t) => `te envío la factura ${n} de ${c} por importe de ${t}.`,
    acceptHere: (u) => `Puedes revisarlo y aceptarlo aquí: ${u}`,
    mailSubject: (k, n, c) => `${k === "quote" ? "Presupuesto" : "Factura"} ${n} – ${c}`,
    reminderSubject: (n) => `Recordatorio de pago – Factura ${n}`,
    reminderBody: (o) => {
      const due = o.dueState === "overdue" ? `venció el ${o.due}` : o.dueState === "upcoming" ? `vence el ${o.due}` : "está pendiente";
      const ways = [o.iban && `por transferencia a ${o.iban}`, o.bizum && `por Bizum al ${o.bizum}`].filter(Boolean);
      const pay = ways.length ? `Puedes abonarla ${ways.join(" o ")}, indicando el número de factura.` : "Si tienes cualquier duda sobre el pago, respóndenos a este mensaje.";
      return [`Hola${o.name ? " " + o.name : ""},`, "", `Te escribimos de ${o.company} para recordarte que la factura ${o.n}, de fecha ${o.date}, por importe de ${o.total}${o.paid ? ` (ya abonado a cuenta: ${o.paid}; pendiente: ${o.balance})` : ""}, ${due} y figura pendiente de pago.`, "", pay, "", "Si ya la has abonado, ignora este mensaje y disculpa las molestias.", "", "Un saludo,", o.company, o.phone].join("\n");
    },
    items: "Conceptos", decide: "¿Qué decides?", yourName: "Tu nombre", comment: "Comentario (opcional)", commentPlaceholder: "Por ejemplo, cuándo te viene bien la instalación",
    terms: "Al aceptar confirmas que estás de acuerdo con este presupuesto y sus condiciones. Se guardará tu nombre y la fecha y hora de tu respuesta.",
    acceptBtn: "Aceptar presupuesto", rejectBtn: "Rechazar", nameRequired: "Escribe tu nombre para aceptar el presupuesto.",
    sendFailed: "No hemos podido enviar tu respuesta. Inténtalo de nuevo.", alreadyAnswered: "Este presupuesto ya tenía una respuesta.",
    acceptedTitle: "Presupuesto aceptado", rejectedTitle: "Presupuesto rechazado",
    thanksAccepted: (c) => `Gracias. ${c} ya ha recibido tu respuesta y se pondrá en contacto contigo.`, thanksRejected: (c) => `${c} ya ha recibido tu respuesta.`, noCompany: "La empresa",
  },
  en: {
    quote: "Quote", invoice: "Invoice", cancelled: "CANCELLED",
    client: "Customer", customerFor: "For", date: "Date", validUntil: "Valid until", dueDate: "Due date",
    concept: "Description", qty: "Qty", price: "Price", vat: "VAT", amount: "Amount",
    subtotal: "Subtotal", vatOn: (r, b) => `VAT ${r}% on ${b}`, irpf: (p) => `IRPF withholding ${p}%`,
    total: "TOTAL", totalToPay: "TOTAL DUE",
    payment: "Payment details", bankTransferTo: "Bank transfer to", bankTransfer: "Bank transfer", bizumTo: "Bizum to",
    payRef: (n) => `Please quote invoice number ${n} as the payment reference.`, dueShort: "Due",
    validity: (n) => `This quote is valid for ${n} ${n === 1 ? "day" : "days"} from its date.`, acceptedBy: "Accepted by the customer · signature and date", acceptOnline: "Accept this quote online:",
    pageOf: (p, n) => `Page ${p} of ${n}`, services: "PLUMBING · CLIMATE CONTROL · ELECTRICAL · PHOTOVOLTAICS",
    depositLabel: "Deposit requested", depositLine: (a, p) => `${a}${p ? ` (${p}% of the total)` : ""}`,
    depositHow: "Paid on account towards the total. The balance is payable as set out in this quote.", balanceAfterDeposit: "Balance after the deposit",
    payKind: { deposit: "Deposit received", partial: "Payment on account received", final: "Final payment received", refund: "Refund" },
    methods: { transfer: "bank transfer", bizum: "Bizum", cash: "cash", card: "card", other: "other" },
    balanceDue: "BALANCE DUE", paidInFull: "PAID IN FULL", paidInFullNote: "Payment received in full. Thank you!", paidSoFar: (p) => `${p}% paid`,
    depositMsg: (a, p) => `To secure the work we ask for a deposit of ${a}${p ? ` (${p}%)` : ""}.`,
    partialMsg: (paid, bal) => `We have received ${paid} on account; ${bal} remains outstanding.`, paidMsg: "We have received your payment in full. Thank you!",
    greeting: (n) => `Hello${n ? " " + n : ""},`,
    sendQuote: (n, c, t) => `please find quote ${n} from ${c} for ${t}.`,
    sendInvoice: (n, c, t) => `please find invoice ${n} from ${c} for ${t}.`,
    acceptHere: (u) => `You can review and accept it here: ${u}`,
    mailSubject: (k, n, c) => `${k === "quote" ? "Quote" : "Invoice"} ${n} – ${c}`,
    reminderSubject: (n) => `Payment reminder – Invoice ${n}`,
    reminderBody: (o) => {
      const due = o.dueState === "overdue" ? `was due on ${o.due}` : o.dueState === "upcoming" ? `is due on ${o.due}` : "is outstanding";
      const ways = [o.iban && `by bank transfer to ${o.iban}`, o.bizum && `by Bizum to ${o.bizum}`].filter(Boolean);
      const pay = ways.length ? `You can pay ${ways.join(" or ")}, quoting the invoice number.` : "If you have any questions about the payment, just reply to this message.";
      return [`Hello${o.name ? " " + o.name : ""},`, "", `This is a friendly reminder from ${o.company} that invoice ${o.n}, dated ${o.date}, for ${o.total}${o.paid ? ` (${o.paid} already paid on account; ${o.balance} outstanding)` : ""}, ${due} and is still unpaid.`, "", pay, "", "If you have already paid, please ignore this message and accept our apologies.", "", "Kind regards,", o.company, o.phone].join("\n");
    },
    items: "Items", decide: "What is your decision?", yourName: "Your name", comment: "Comment (optional)", commentPlaceholder: "For example, when the installation would suit you",
    terms: "By accepting you confirm that you agree with this quote and its conditions. Your name and the date and time of your answer will be recorded.",
    acceptBtn: "Accept quote", rejectBtn: "Decline", nameRequired: "Please enter your name to accept the quote.",
    sendFailed: "We couldn't send your answer. Please try again.", alreadyAnswered: "This quote has already been answered.",
    acceptedTitle: "Quote accepted", rejectedTitle: "Quote declined",
    thanksAccepted: (c) => `Thank you. ${c} has received your answer and will be in touch.`, thanksRejected: (c) => `${c} has received your answer.`, noCompany: "The company",
  },
  de: {
    quote: "Angebot", invoice: "Rechnung", cancelled: "STORNIERT",
    client: "Kunde", customerFor: "Für", date: "Datum", validUntil: "Gültig bis", dueDate: "Fällig am",
    concept: "Beschreibung", qty: "Menge", price: "Preis", vat: "MwSt.", amount: "Betrag",
    subtotal: "Nettobetrag", vatOn: (r, b) => `MwSt. ${r} % auf ${b}`, irpf: (p) => `IRPF-Einbehalt ${p} %`,
    total: "GESAMT", totalToPay: "ZU ZAHLEN",
    payment: "Zahlungsinformationen", bankTransferTo: "Banküberweisung an", bankTransfer: "Banküberweisung", bizumTo: "Bizum an",
    payRef: (n) => `Bitte geben Sie die Rechnungsnummer ${n} als Verwendungszweck an.`, dueShort: "Fällig",
    validity: (n) => `Dieses Angebot ist ${n} ${n === 1 ? "Tag" : "Tage"} ab Datum gültig.`, acceptedBy: "Vom Kunden angenommen · Unterschrift und Datum", acceptOnline: "Dieses Angebot online annehmen:",
    pageOf: (p, n) => `Seite ${p} von ${n}`, services: "SANITÄR · KLIMA · ELEKTRIK · PHOTOVOLTAIK",
    depositLabel: "Angeforderte Anzahlung", depositLine: (a, p) => `${a}${p ? ` (${p} % der Gesamtsumme)` : ""}`,
    depositHow: "Wird auf den Gesamtbetrag angerechnet. Der Restbetrag ist gemäß den Bedingungen dieses Angebots zu zahlen.", balanceAfterDeposit: "Restbetrag nach der Anzahlung",
    payKind: { deposit: "Anzahlung erhalten", partial: "Teilzahlung erhalten", final: "Schlusszahlung erhalten", refund: "Rückzahlung" },
    methods: { transfer: "Überweisung", bizum: "Bizum", cash: "Barzahlung", card: "Karte", other: "Sonstiges" },
    balanceDue: "OFFENER BETRAG", paidInFull: "BEZAHLT", paidInFullNote: "Zahlung vollständig erhalten. Vielen Dank!", paidSoFar: (p) => `${p} % bezahlt`,
    depositMsg: (a, p) => `Zur Reservierung der Arbeiten bitten wir um eine Anzahlung von ${a}${p ? ` (${p} %)` : ""}.`,
    partialMsg: (paid, bal) => `Wir haben ${paid} als Anzahlung erhalten; offen sind noch ${bal}.`, paidMsg: "Wir haben Ihre Zahlung vollständig erhalten. Vielen Dank!",
    greeting: (n) => `Guten Tag${n ? " " + n : ""},`,
    sendQuote: (n, c, t) => `anbei das Angebot ${n} von ${c} über ${t}.`,
    sendInvoice: (n, c, t) => `anbei die Rechnung ${n} von ${c} über ${t}.`,
    acceptHere: (u) => `Sie können es hier prüfen und annehmen: ${u}`,
    mailSubject: (k, n, c) => `${k === "quote" ? "Angebot" : "Rechnung"} ${n} – ${c}`,
    reminderSubject: (n) => `Zahlungserinnerung – Rechnung ${n}`,
    reminderBody: (o) => {
      const due = o.dueState === "overdue" ? `am ${o.due} fällig war und noch nicht beglichen wurde` : o.dueState === "upcoming" ? `am ${o.due} fällig ist und noch aussteht` : "noch offen ist";
      const ways = [o.iban && `per Banküberweisung an ${o.iban}`, o.bizum && `per Bizum an ${o.bizum}`].filter(Boolean);
      const pay = ways.length ? `Sie können ${ways.join(" oder ")} zahlen und dabei bitte die Rechnungsnummer angeben.` : "Bei Fragen zur Zahlung antworten Sie uns einfach auf diese Nachricht.";
      return [`Guten Tag${o.name ? " " + o.name : ""},`, "", `wir möchten Sie freundlich daran erinnern, dass die Rechnung ${o.n} von ${o.company} vom ${o.date} über ${o.total}${o.paid ? ` (davon bereits ${o.paid} angezahlt; offen: ${o.balance})` : ""} ${due}.`, "", pay, "", "Sollten Sie bereits bezahlt haben, betrachten Sie diese Nachricht bitte als gegenstandslos.", "", "Mit freundlichen Grüßen", o.company, o.phone].join("\n");
    },
    items: "Positionen", decide: "Wie entscheiden Sie sich?", yourName: "Ihr Name", comment: "Kommentar (optional)", commentPlaceholder: "Zum Beispiel, wann Ihnen die Installation passt",
    terms: "Mit der Annahme bestätigen Sie, dass Sie mit diesem Angebot und seinen Bedingungen einverstanden sind. Ihr Name sowie Datum und Uhrzeit Ihrer Antwort werden gespeichert.",
    acceptBtn: "Angebot annehmen", rejectBtn: "Ablehnen", nameRequired: "Bitte geben Sie Ihren Namen ein, um das Angebot anzunehmen.",
    sendFailed: "Ihre Antwort konnte nicht gesendet werden. Bitte versuchen Sie es erneut.", alreadyAnswered: "Dieses Angebot wurde bereits beantwortet.",
    acceptedTitle: "Angebot angenommen", rejectedTitle: "Angebot abgelehnt",
    thanksAccepted: (c) => `Vielen Dank. ${c} hat Ihre Antwort erhalten und wird sich bei Ihnen melden.`, thanksRejected: (c) => `${c} hat Ihre Antwort erhalten.`, noCompany: "Das Unternehmen",
  },
  fr: {
    quote: "Devis", invoice: "Facture", cancelled: "ANNULÉE",
    client: "Client", customerFor: "Pour", date: "Date", validUntil: "Valable jusqu'au", dueDate: "Échéance",
    concept: "Désignation", qty: "Qté", price: "Prix", vat: "TVA", amount: "Montant",
    subtotal: "Total HT", vatOn: (r, b) => `TVA ${r} % sur ${b}`, irpf: (p) => `Retenue IRPF ${p} %`,
    total: "TOTAL", totalToPay: "TOTAL À PAYER",
    payment: "Mode de paiement", bankTransferTo: "Virement bancaire à", bankTransfer: "Virement bancaire", bizumTo: "Bizum au",
    payRef: (n) => `Veuillez indiquer le numéro de facture ${n} comme référence.`, dueShort: "Échéance",
    validity: (n) => `Ce devis est valable ${n} ${n === 1 ? "jour" : "jours"} à compter de sa date.`, acceptedBy: "Accepté par le client · signature et date", acceptOnline: "Acceptez ce devis en ligne :",
    pageOf: (p, n) => `Page ${p} sur ${n}`, services: "PLOMBERIE · CLIMATISATION · ÉLECTRICITÉ · PHOTOVOLTAÏQUE",
    depositLabel: "Acompte demandé", depositLine: (a, p) => `${a}${p ? ` (${p} % du total)` : ""}`,
    depositHow: "Versé à valoir sur le montant total. Le solde est réglé selon les conditions de ce devis.", balanceAfterDeposit: "Solde après l'acompte",
    payKind: { deposit: "Acompte reçu", partial: "Paiement partiel reçu", final: "Paiement final reçu", refund: "Remboursement" },
    methods: { transfer: "virement", bizum: "Bizum", cash: "espèces", card: "carte", other: "autre" },
    balanceDue: "RESTE À PAYER", paidInFull: "ACQUITTÉE", paidInFullNote: "Paiement reçu intégralement. Merci !", paidSoFar: (p) => `Payé à ${p} %`,
    depositMsg: (a, p) => `Pour réserver les travaux, nous demandons un acompte de ${a}${p ? ` (${p} %)` : ""}.`,
    partialMsg: (paid, bal) => `Nous avons bien reçu ${paid} à valoir ; il reste ${bal} à régler.`, paidMsg: "Nous avons bien reçu votre paiement intégral. Merci !",
    greeting: (n) => `Bonjour${n ? " " + n : ""},`,
    sendQuote: (n, c, t) => `veuillez trouver le devis ${n} de ${c} d'un montant de ${t}.`,
    sendInvoice: (n, c, t) => `veuillez trouver la facture ${n} de ${c} d'un montant de ${t}.`,
    acceptHere: (u) => `Vous pouvez le consulter et l'accepter ici : ${u}`,
    mailSubject: (k, n, c) => `${k === "quote" ? "Devis" : "Facture"} ${n} – ${c}`,
    reminderSubject: (n) => `Rappel de paiement – Facture ${n}`,
    reminderBody: (o) => {
      const due = o.dueState === "overdue" ? `était due le ${o.due}` : o.dueState === "upcoming" ? `est due le ${o.due}` : "est en attente";
      const ways = [o.iban && `par virement bancaire à ${o.iban}`, o.bizum && `par Bizum au ${o.bizum}`].filter(Boolean);
      const pay = ways.length ? `Vous pouvez régler ${ways.join(" ou ")}, en indiquant le numéro de facture.` : "Pour toute question concernant le paiement, répondez simplement à ce message.";
      return [`Bonjour${o.name ? " " + o.name : ""},`, "", `Nous vous rappelons que la facture ${o.n}, du ${o.date}, d'un montant de ${o.total}${o.paid ? ` (dont ${o.paid} déjà versés ; reste ${o.balance})` : ""}, ${due} et reste impayée.`, "", pay, "", "Si vous avez déjà effectué le paiement, veuillez ignorer ce message et nous excuser pour la gêne occasionnée.", "", "Cordialement,", o.company, o.phone].join("\n");
    },
    items: "Prestations", decide: "Quelle est votre décision ?", yourName: "Votre nom", comment: "Commentaire (facultatif)", commentPlaceholder: "Par exemple, quand l'installation vous conviendrait",
    terms: "En acceptant, vous confirmez être d'accord avec ce devis et ses conditions. Votre nom ainsi que la date et l'heure de votre réponse seront enregistrés.",
    acceptBtn: "Accepter le devis", rejectBtn: "Refuser", nameRequired: "Veuillez saisir votre nom pour accepter le devis.",
    sendFailed: "Nous n'avons pas pu envoyer votre réponse. Veuillez réessayer.", alreadyAnswered: "Ce devis a déjà reçu une réponse.",
    acceptedTitle: "Devis accepté", rejectedTitle: "Devis refusé",
    thanksAccepted: (c) => `Merci. ${c} a bien reçu votre réponse et vous contactera.`, thanksRejected: (c) => `${c} a bien reçu votre réponse.`, noCompany: "L'entreprise",
  },
};
export const words = (l: Lang) => WORDS[l] ?? WORDS.es;

/** What a client sees for a line / notes in the chosen language: the translation if there is one, else the original. */
export const lineText = (line: { description: string; tr?: Partial<Record<Lang, string>> }, l: Lang) =>
  l === "es" ? line.description : (line.tr?.[l]?.trim() || line.description);
export const notesText = (doc: { notes: string; notesTr?: Partial<Record<Lang, string>> }, l: Lang) =>
  l === "es" ? doc.notes : (doc.notesTr?.[l]?.trim() || doc.notes);
/** Lines (and notes) that have no translation yet: they would show in Spanish. */
export const untranslated = (doc: { lines: { description: string; tr?: Partial<Record<Lang, string>> }[]; notes: string; notesTr?: Partial<Record<Lang, string>> }, l: Lang) => ({
  lines: l === "es" ? 0 : doc.lines.filter((x) => x.description.trim() && !x.tr?.[l]?.trim()).length,
  notes: l === "es" ? false : !!doc.notes.trim() && !doc.notesTr?.[l]?.trim(),
});

export const docFileLabel = (kind: "quote" | "invoice", l: Lang) => (kind === "quote" ? words(l).quote : words(l).invoice);
