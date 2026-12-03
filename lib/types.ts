import type { Lang } from "./i18n";

export type Client = {
  id: string;
  name: string;
  nif: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  /** Language this client's quotes/invoices are sent in by default (the app itself stays Spanish). */
  lang?: Lang;
  createdAt: string;
};

export type Line = {
  id: string;
  description: string;
  qty: number;
  price: number; // unit price, IVA excluded
  vat: number; // percent
  /** Description in the other languages, shown instead of `description` when the document is sent in that language. */
  tr?: Partial<Record<Lang, string>>;
  /** For translations made automatically: the Spanish text that was translated. If `tr[lang]` has no entry here, a person wrote it and it is never overwritten. */
  trSrc?: Partial<Record<Lang, string>>;
};

export type CatalogItem = {
  id: string;
  name: string;
  price: number; // unit price, IVA excluded
  vat: number; // percent
  unit: string; // "ud", "h", "m"...
  category: string; // Fontanería, Clima, Electricidad, Fotovoltaica or ""
  uses: number; // how often it has been added to a document (for ranking suggestions)
  /** Name in the other languages; copied to a document line when the item is picked. */
  tr?: Partial<Record<Lang, string>>;
  createdAt: string;
};

export const CATEGORIES = ["Fontanería", "Clima", "Electricidad", "Fotovoltaica"];

export type PayMethod = "transfer" | "bizum" | "cash" | "card" | "other";
export const PAY_METHODS: PayMethod[] = ["transfer", "bizum", "cash", "card", "other"];
export const PAY_METHOD_LABEL: Record<PayMethod, string> = { transfer: "Transferencia", bizum: "Bizum", cash: "Efectivo", card: "Tarjeta", other: "Otro" };

/** Money received against a document. Negative = a refund. `kind` only decides the wording on the paperwork. */
export type Payment = { id: string; date: string; amount: number; method?: PayMethod; note?: string; kind?: "deposit" | "partial" | "final" };
/** Deposit asked before the work starts: a percentage of the total or a fixed amount. */
export type Deposit = { kind: "percent" | "amount"; value: number };

/** A note or appointment in the agenda. With a date it is an appointment (time optional); without, a free note.
 *  `remind` = minutes before the start (the start of an all-day entry counts as 08:00); null/undefined = no reminder. */
export type AgendaItem = {
  id: string;
  title: string;
  text: string;
  date: string; // yyyy-mm-dd, "" = no date (just a note)
  time: string; // HH:MM, "" = all day
  remind: number | null;
  clientId: string;
  done: boolean;
  createdAt: string;
};

/** Notas de obra: a notebook per job / subcontract, with entries of hours worked, material used and plain notes. No prices here. */
export type Notebook = { id: string; name: string; clientId: string; status: "active" | "closed"; createdAt: string };
export type NoteEntry = {
  id: string;
  notebookId: string;
  kind: "hours" | "material" | "note";
  date: string; // yyyy-mm-dd
  hours: number; // kind hours
  title: string; // what was done / the material / the note
  qty: number; // kind material
  text: string; // extra details
  done: boolean; // notes can be ticked off
  createdAt: string;
};
/** The built-in notebook for loose notes (always the same id, so every device agrees on it). */
export const QUICK_NOTEBOOK_ID = "00000000-0000-4000-8000-0000000000a1";

export type DocType = "quote" | "invoice";
export type DocStatus = "draft" | "sent" | "accepted" | "rejected" | "paid" | "cancelled";

export type Doc = {
  id: string;
  type: DocType;
  number: string;
  clientId: string;
  date: string; // yyyy-mm-dd
  dueDate: string; // invoices only, may be ""
  lines: Line[];
  irpf: number; // retention percent
  status: DocStatus;
  notes: string;
  /** Language the document is sent in (PDF, messages, client page). Missing = Spanish. */
  lang?: Lang;
  notesTr?: Partial<Record<Lang, string>>;
  notesTrSrc?: Partial<Record<Lang, string>>; // same idea as Line.trSrc, for the notes
  /** Deposit requested (quotes) and money received so far (quotes and invoices). The invoice inherits both. */
  deposit?: Deposit;
  payments?: Payment[];
  /** Quotes: how many days the quote stays valid from its date. Missing = 30. */
  validDays?: number;
  fromQuoteId?: string;
  lastReminder?: string; // yyyy-mm-dd of the last payment reminder sent
  /** Set when an invoice is cancelled. If `released`, `number` is "" and the old number is free for the next invoice. */
  cancelled?: { at: string; formerNumber: string; released: boolean };
  /** Secret part of the public link where the client can accept/reject a quote. Removing it kills the link. */
  shareToken?: string;
  /** The client's answer through that link (written by the server, never by this app). */
  response?: { decision: "accepted" | "rejected"; name: string; comment: string; at: string };
  createdAt: string;
};

export type Settings = {
  companyName: string;
  nif: string;
  address: string;
  phone: string;
  email: string;
  iban: string;
  bizum: string; // phone number that receives Bizum payments
  defaultVat: number;
  defaultIrpf: number;
  quotePrefix: string;
  invoicePrefix: string;
  paymentDays: number;
  /** Default validity of a new quote, in days (each quote can change it). */
  quoteValidDays: number;
  footer: string;
};

export const DEFAULT_SETTINGS: Settings = {
  companyName: "Soto Instalaciones Integrales",
  nif: "",
  address: "",
  phone: "",
  email: "sotoinstalacionesintegrales@gmail.com",
  iban: "",
  bizum: "",
  defaultVat: 21,
  defaultIrpf: 0,
  quotePrefix: "P",
  invoicePrefix: "F",
  paymentDays: 30,
  quoteValidDays: 30,
  footer: "",
};

export const STATUS_LABEL: Record<DocStatus, string> = {
  draft: "Borrador",
  sent: "Enviado",
  accepted: "Aceptado",
  rejected: "Rechazado",
  paid: "Cobrada",
  cancelled: "Anulada",
};

export const STATUSES_BY_TYPE: Record<DocType, DocStatus[]> = {
  quote: ["draft", "sent", "accepted", "rejected"],
  invoice: ["draft", "sent", "paid"],
};

export const DOC_LABEL: Record<DocType, string> = {
  quote: "Presupuesto",
  invoice: "Factura",
};
