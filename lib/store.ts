"use client";
import { useSyncExternalStore } from "react";
import {
  DEFAULT_SETTINGS,
  type AgendaItem,
  type CatalogItem,
  type Client,
  type Doc,
  type DocType,
  type Line,
  type NoteEntry,
  type Notebook,
  type Payment,
  QUICK_NOTEBOOK_ID,
  type Settings,
} from "./types";
import { addDays, money, norm, today, totals } from "./format";
import { balanceOf, depositAmount, depositPending, isFullyPaid, paidOf } from "./payments";

export type State = {
  ready: boolean;
  clients: Client[];
  docs: Doc[];
  catalog: CatalogItem[];
  agenda: AgendaItem[];
  notebooks: Notebook[];
  entries: NoteEntry[];
  settings: Settings;
};

export type Table = "clients" | "docs" | "catalog" | "agenda" | "notebooks" | "entries" | "settings";
/** Emitted for every local edit so the sync layer can push it to the shared database. */
export type Change = { table: Table; id: string; deleted?: boolean };

const KEY = "soto:v1";
const SERVER: State = { ready: false, clients: [], docs: [], catalog: [], agenda: [], notebooks: [], entries: [], settings: DEFAULT_SETTINGS };
const listeners = new Set<() => void>();
const changeListeners = new Set<(c: Change) => void>();
let state: State | null = null;

const uid = () => crypto.randomUUID();
const emit = (c: Change) => changeListeners.forEach((l) => l(c));
export const onChange = (cb: (c: Change) => void) => {
  changeListeners.add(cb);
  return () => changeListeners.delete(cb);
};

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        ready: true,
        clients: p.clients ?? [],
        docs: p.docs ?? [],
        catalog: p.catalog ?? [],
        agenda: p.agenda ?? [],
        notebooks: p.notebooks ?? [],
        entries: p.entries ?? [],
        settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) },
      };
    }
  } catch {}
  return { ready: true, clients: [], docs: [], catalog: [], agenda: [], notebooks: [], entries: [], settings: DEFAULT_SETTINGS };
}

function get(): State {
  if (!state) state = load();
  return state;
}

function persist() {
  try {
    const { clients, docs, catalog, agenda, notebooks, entries, settings } = get();
    localStorage.setItem(KEY, JSON.stringify({ clients, docs, catalog, agenda, notebooks, entries, settings }));
  } catch {}
}

function commit(patch: Partial<State>) {
  state = { ...get(), ...patch };
  persist();
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = load();
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Current snapshot outside React (safe after awaits). */
export const getState = get;

export const useStore = () => useSyncExternalStore(subscribe, get, () => SERVER);

// ---------- Remote merge (used by sync; does not emit changes) ----------
export function applyRemote(p: {
  clients?: Client[];
  docs?: Doc[];
  catalog?: CatalogItem[];
  agenda?: AgendaItem[];
  notebooks?: Notebook[];
  entries?: NoteEntry[];
  settings?: Settings;
  removed?: { table: Exclude<Table, "settings">; id: string }[];
}) {
  const cur = get();
  const merge = <T extends { id: string }>(list: T[], incoming: T[] | undefined, removed: Set<string>) => {
    if (!incoming?.length && !removed.size) return list;
    const map = new Map(list.map((x) => [x.id, x]));
    removed.forEach((id) => map.delete(id));
    incoming?.forEach((x) => map.set(x.id, x));
    // keep newest-first order like locally created items
    return [...map.values()].sort((a, b) =>
      String((b as { createdAt?: string }).createdAt ?? "").localeCompare(String((a as { createdAt?: string }).createdAt ?? "")),
    );
  };
  const rm = (t: string) => new Set((p.removed ?? []).filter((r) => r.table === t).map((r) => r.id));
  commit({
    clients: merge(cur.clients, p.clients, rm("clients")),
    docs: merge(cur.docs, p.docs, rm("docs")),
    catalog: merge(cur.catalog, p.catalog, rm("catalog")),
    agenda: merge(cur.agenda, p.agenda, rm("agenda")),
    notebooks: merge(cur.notebooks, p.notebooks, rm("notebooks")),
    entries: merge(cur.entries, p.entries, rm("entries")),
    settings: p.settings ? { ...DEFAULT_SETTINGS, ...p.settings } : cur.settings,
  });
}

/** Wipe local data (used when a different account signs in or on sign-out). */
export function resetLocal() {
  commit({ clients: [], docs: [], catalog: [], agenda: [], notebooks: [], entries: [], settings: DEFAULT_SETTINGS });
}

// ---------- Agenda ----------
export function addAgenda(data: Partial<Omit<AgendaItem, "id" | "createdAt">> & { title: string }): AgendaItem {
  const a: AgendaItem = { text: "", date: "", time: "", remind: null, clientId: "", done: false, ...data, id: uid(), createdAt: new Date().toISOString() };
  commit({ agenda: [a, ...get().agenda] });
  emit({ table: "agenda", id: a.id });
  return a;
}
export function updateAgenda(id: string, patch: Partial<AgendaItem>) {
  commit({ agenda: get().agenda.map((a) => (a.id === id ? { ...a, ...patch } : a)) });
  emit({ table: "agenda", id });
}
export function deleteAgenda(id: string) {
  commit({ agenda: get().agenda.filter((a) => a.id !== id) });
  emit({ table: "agenda", id, deleted: true });
}

// ---------- Notas de obra (notebooks + entries) ----------
export { QUICK_NOTEBOOK_ID };
/** Creates the built-in "Notas rápidas" notebook if it is not there yet. */
export function ensureQuickNotebook() {
  if (get().notebooks.some((n) => n.id === QUICK_NOTEBOOK_ID)) return;
  const n: Notebook = { id: QUICK_NOTEBOOK_ID, name: "Notas rápidas", clientId: "", status: "active", createdAt: "2000-01-01T00:00:00.000Z" };
  commit({ notebooks: [...get().notebooks, n] });
  emit({ table: "notebooks", id: n.id });
}
export function addNotebook(data: { name: string; clientId?: string }): Notebook {
  const n: Notebook = { name: data.name, clientId: data.clientId ?? "", status: "active", id: uid(), createdAt: new Date().toISOString() };
  commit({ notebooks: [n, ...get().notebooks] });
  emit({ table: "notebooks", id: n.id });
  return n;
}
export function updateNotebook(id: string, patch: Partial<Notebook>) {
  commit({ notebooks: get().notebooks.map((n) => (n.id === id ? { ...n, ...patch } : n)) });
  emit({ table: "notebooks", id });
}
export function addEntry(data: Partial<Omit<NoteEntry, "id" | "createdAt">> & { notebookId: string; kind: NoteEntry["kind"] }): NoteEntry {
  if (data.notebookId === QUICK_NOTEBOOK_ID) ensureQuickNotebook();
  const e: NoteEntry = { date: today(), hours: 0, title: "", qty: 0, text: "", done: false, ...data, id: uid(), createdAt: new Date().toISOString() };
  commit({ entries: [e, ...get().entries] });
  emit({ table: "entries", id: e.id });
  return e;
}
export function updateEntry(id: string, patch: Partial<NoteEntry>) {
  commit({ entries: get().entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  emit({ table: "entries", id });
}
export function deleteEntry(id: string) {
  commit({ entries: get().entries.filter((e) => e.id !== id) });
  emit({ table: "entries", id, deleted: true });
}
/** The loose agenda notes (no date) now live in "Notas rápidas". Same ids, so two devices doing this at once agree. */
export function moveLooseNotes() {
  const loose = get().agenda.filter((a) => !a.date);
  if (!loose.length) return;
  ensureQuickNotebook();
  const have = new Set(get().entries.map((e) => e.id));
  const add: NoteEntry[] = loose.filter((a) => !have.has(a.id)).map((a) => ({ id: a.id, notebookId: QUICK_NOTEBOOK_ID, kind: "note" as const, date: a.createdAt.slice(0, 10), hours: 0, title: a.title, qty: 0, text: a.text, done: a.done, createdAt: a.createdAt }));
  if (add.length) { commit({ entries: [...add, ...get().entries] }); add.forEach((e) => emit({ table: "entries", id: e.id })); }
  loose.forEach((a) => deleteAgenda(a.id));
}

// ---------- Clients ----------
export function addClient(data: Partial<Omit<Client, "id" | "createdAt">> & { name: string }): Client {
  const c: Client = {
    nif: "",
    email: "",
    phone: "",
    address: "",
    notes: "",
    ...data,
    id: uid(),
    createdAt: new Date().toISOString(),
  };
  commit({ clients: [c, ...get().clients] });
  emit({ table: "clients", id: c.id });
  return c;
}

export function updateClient(id: string, patch: Partial<Client>) {
  commit({ clients: get().clients.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  emit({ table: "clients", id });
}

export function deleteClient(id: string) {
  commit({ clients: get().clients.filter((c) => c.id !== id) });
  emit({ table: "clients", id, deleted: true });
}

// ---------- Catalog (saved services / products) ----------
export function addCatalogItem(data: Partial<Omit<CatalogItem, "id" | "createdAt">> & { name: string }): CatalogItem {
  const it: CatalogItem = {
    price: 0,
    vat: get().settings.defaultVat,
    unit: "",
    category: "",
    uses: 0,
    ...data,
    id: uid(),
    createdAt: new Date().toISOString(),
  };
  commit({ catalog: [it, ...get().catalog] });
  emit({ table: "catalog", id: it.id });
  return it;
}

export function updateCatalogItem(id: string, patch: Partial<CatalogItem>) {
  commit({ catalog: get().catalog.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  emit({ table: "catalog", id });
}

export function deleteCatalogItem(id: string) {
  commit({ catalog: get().catalog.filter((c) => c.id !== id) });
  emit({ table: "catalog", id, deleted: true });
}

export const findCatalogByName = (name: string, catalog = get().catalog) => {
  const n = norm(name);
  return n ? catalog.find((c) => norm(c.name) === n) : undefined;
};

/** Save a document line into the catalog (or update the price/IVA of the one with the same name). */
export function saveLineToCatalog(line: Pick<Line, "description" | "price" | "vat" | "tr">): CatalogItem | null {
  const name = line.description.trim();
  if (!name) return null;
  const existing = findCatalogByName(name);
  if (existing) {
    // keep any translations already saved for the item, add the ones typed on the line
    const tr = { ...(existing.tr ?? {}), ...(line.tr ?? {}) };
    updateCatalogItem(existing.id, { price: line.price, vat: line.vat, tr });
    return { ...existing, price: line.price, vat: line.vat, tr };
  }
  return addCatalogItem({ name, price: line.price, vat: line.vat, tr: line.tr });
}

/** Copy the catalog item's current price + IVA onto the chosen document lines. Returns how many lines changed. */
export function applyCatalogPriceToLines(item: Pick<CatalogItem, "price" | "vat">, picks: { docId: string; lineId: string }[]): number {
  const byDoc = new Map<string, Set<string>>();
  picks.forEach((p) => byDoc.set(p.docId, (byDoc.get(p.docId) ?? new Set()).add(p.lineId)));
  let n = 0;
  byDoc.forEach((ids, docId) => {
    const d = get().docs.find((x) => x.id === docId);
    if (!d) return;
    updateDoc(docId, { lines: d.lines.map((l) => (ids.has(l.id) ? (n++, { ...l, price: item.price, vat: item.vat }) : l)) });
  });
  return n;
}

export function bumpCatalogUse(id: string) {
  const it = get().catalog.find((c) => c.id === id);
  if (it) updateCatalogItem(id, { uses: it.uses + 1 });
}

// ---------- Documents ----------
export function nextNumber(type: DocType, docs = get().docs, settings = get().settings) {
  const year = new Date().getFullYear();
  const prefix = type === "quote" ? settings.quotePrefix : settings.invoicePrefix;
  const esc = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`^${esc}-${year}-(\\d+)$`);
  const fmt = (n: number) => `${prefix}-${year}-${String(n).padStart(4, "0")}`;
  const used = new Set<number>();
  let max = 0;
  for (const d of docs) {
    if (d.type !== type) continue;
    const m = re.exec(d.number);
    if (m) {
      const n = parseInt(m[1], 10);
      used.add(n);
      max = Math.max(max, n);
    }
  }
  if (type === "invoice") {
    // Invoice numbers must be consecutive: reuse a number freed by a cancelled/deleted invoice before moving on.
    const free: number[] = [];
    if (used.size) for (let n = Math.min(...used); n < max; n++) if (!used.has(n)) free.push(n);
    for (const d of docs) {
      const m = d.type === "invoice" && d.cancelled?.released ? re.exec(d.cancelled.formerNumber) : null;
      if (m && !used.has(parseInt(m[1], 10))) free.push(parseInt(m[1], 10));
    }
    if (free.length) return fmt(Math.min(...free));
  }
  return fmt(max + 1);
}

export const blankLine = (vat = get().settings.defaultVat): Line => ({
  id: uid(),
  description: "",
  qty: 1,
  price: 0,
  vat,
});

export function createDoc(
  type: DocType,
  opts: {
    clientId?: string;
    lines?: { description: string; qty: number; price: number; vat?: number; tr?: Line["tr"] }[];
    notes?: string;
    lang?: Doc["lang"];
    fromQuoteId?: string;
  } = {},
): Doc {
  const { settings, docs } = get();
  const d: Doc = {
    id: uid(),
    type,
    number: nextNumber(type),
    clientId: opts.clientId ?? "",
    date: today(),
    dueDate: type === "invoice" ? addDays(today(), settings.paymentDays) : "",
    lines: opts.lines?.length
      ? opts.lines.map((l) => ({ ...l, id: uid(), vat: l.vat ?? settings.defaultVat }))
      : [blankLine()],
    irpf: settings.defaultIrpf,
    ...(type === "quote" ? { validDays: settings.quoteValidDays || 30 } : {}),
    status: "draft",
    notes: opts.notes ?? "",
    lang: opts.lang ?? get().clients.find((c) => c.id === opts.clientId)?.lang,
    fromQuoteId: opts.fromQuoteId,
    createdAt: new Date().toISOString(),
  };
  commit({ docs: [d, ...docs] });
  emit({ table: "docs", id: d.id });
  return d;
}

export function updateDoc(id: string, patch: Partial<Doc>) {
  commit({ docs: get().docs.map((d) => (d.id === id ? { ...d, ...patch } : d)) });
  emit({ table: "docs", id });
}

/* ---------- deposits and payments ---------- */
const r2p = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Keep an invoice's status in line with its payments: fully paid -> "Cobrada"; a refund that reopens it -> "Enviado". */
function syncPaid(id: string) {
  const d = get().docs.find((x) => x.id === id);
  if (!d || d.type !== "invoice" || d.status === "cancelled") return;
  if (isFullyPaid(d) && d.status !== "paid") updateDoc(id, { status: "paid", lastReminder: undefined });
  else if (d.status === "paid" && !isFullyPaid(d) && (d.payments?.length ?? 0) > 0) updateDoc(id, { status: "sent" });
}

/** Register money received. Returns a Spanish error message, or null when saved. */
export function addPayment(id: string, p: { amount: number; date: string; method?: Payment["method"]; note?: string; kind?: Payment["kind"] }): string | null {
  const d = get().docs.find((x) => x.id === id);
  if (!d || d.status === "cancelled") return "Este documento está anulado.";
  const amount = r2p(p.amount);
  if (!amount) return "Escribe el importe.";
  const paid = paidOf(d), total = totals(d).total;
  if (amount > 0 && amount > r2p(total - paid) + 0.004) return `Es más de lo que falta por cobrar (${money(Math.max(0, total - paid))}).`;
  if (amount < 0 && -amount > paid + 0.004) return "No puedes devolver más de lo cobrado.";
  const kind = p.kind ?? (amount < 0 ? "partial" : !(d.payments?.length) && d.deposit && depositPending(d) > 0 && amount <= depositAmount(d) + 0.004 ? "deposit" : r2p(total - paid - amount) <= 0.004 && paid > 0 ? "final" : "partial");
  const base = d.type === "invoice" && d.status === "paid" && !(d.payments?.length) ? [] : d.payments ?? [];
  updateDoc(id, { payments: [...base, { id: uid(), date: p.date || today(), amount, method: p.method, note: p.note?.trim() || undefined, kind }] });
  syncPaid(id);
  return null;
}
/** Collect everything still owed in one go (the final payment). */
export function payRemaining(id: string, method?: Payment["method"], date = today()) {
  const d = get().docs.find((x) => x.id === id);
  if (!d) return;
  const left = balanceOf(d);
  if (left > 0.004) addPayment(id, { amount: left, date, method, kind: paidOf(d) > 0 ? "final" : undefined });
  else syncPaid(id);
}
export function removePayment(id: string, paymentId: string) {
  const d = get().docs.find((x) => x.id === id);
  if (!d) return;
  updateDoc(id, { payments: (d.payments ?? []).filter((p) => p.id !== paymentId) });
  syncPaid(id);
}
export function setDeposit(id: string, deposit: Doc["deposit"]) {
  updateDoc(id, { deposit: deposit && deposit.value > 0 ? deposit : undefined });
}

export function deleteDoc(id: string) {
  commit({ docs: get().docs.filter((d) => d.id !== id) });
  emit({ table: "docs", id, deleted: true });
}

export function quoteToInvoice(quoteId: string): Doc | null {
  const q = get().docs.find((d) => d.id === quoteId);
  if (!q) return null;
  const existing = get().docs.find((d) => d.fromQuoteId === quoteId && d.status !== "cancelled");
  if (existing) return existing;
  const inv = createDoc("invoice", { clientId: q.clientId, notes: q.notes, fromQuoteId: q.id, lang: q.lang });
  updateDoc(inv.id, {
    lines: q.lines.map((l) => ({ ...l, id: uid() })), // keeps each line's price and translations
    irpf: q.irpf,
    notesTr: q.notesTr,
    deposit: q.deposit,
    payments: q.payments?.map((p) => ({ ...p, id: uid() })), // a deposit already received goes with the invoice
  });
  syncPaid(inv.id);
  updateDoc(q.id, { status: "accepted" });
  return get().docs.find((d) => d.id === inv.id)!;
}

/**
 * Cancel an invoice (client does not go ahead). `releaseNumber`: the invoice never reached the client, so its
 * number is freed and the next invoice reuses it. Otherwise it stays as "Anulada" and keeps its number.
 */
export function cancelInvoice(id: string, releaseNumber: boolean) {
  const d = get().docs.find((x) => x.id === id);
  if (!d || d.type !== "invoice" || d.status === "paid" || d.status === "cancelled") return;
  if (paidOf(d) > 0.004) return; // money was received: refund it (negative payment) before cancelling
  updateDoc(id, {
    status: "cancelled",
    number: releaseNumber ? "" : d.number,
    cancelled: { at: new Date().toISOString(), formerNumber: d.number, released: releaseNumber },
    lastReminder: undefined,
  });
  const q = d.fromQuoteId ? get().docs.find((x) => x.id === d.fromQuoteId) : undefined;
  if (q && q.status === "accepted") updateDoc(q.id, { status: "rejected" });
}

// ---------- Settings & backup ----------
export function updateSettings(patch: Partial<Settings>) {
  commit({ settings: { ...get().settings, ...patch } });
  emit({ table: "settings", id: "me" });
}

export function exportData() {
  const { clients, docs, catalog, agenda, notebooks, entries, settings } = get();
  return JSON.stringify({ version: 4, exportedAt: new Date().toISOString(), clients, docs, catalog, agenda, notebooks, entries, settings }, null, 2);
}

export function importData(json: string) {
  const p = JSON.parse(json);
  if (!Array.isArray(p.clients) || !Array.isArray(p.docs)) throw new Error("Archivo no válido");
  commit({
    clients: p.clients,
    docs: p.docs,
    catalog: p.catalog ?? [],
    agenda: p.agenda ?? [],
    notebooks: p.notebooks ?? [],
    entries: p.entries ?? [],
    settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) },
  });
  p.clients.forEach((c: Client) => emit({ table: "clients", id: c.id }));
  p.docs.forEach((d: Doc) => emit({ table: "docs", id: d.id }));
  (p.catalog ?? []).forEach((c: CatalogItem) => emit({ table: "catalog", id: c.id }));
  (p.agenda ?? []).forEach((a: AgendaItem) => emit({ table: "agenda", id: a.id }));
  (p.notebooks ?? []).forEach((n: Notebook) => emit({ table: "notebooks", id: n.id }));
  (p.entries ?? []).forEach((e: NoteEntry) => emit({ table: "entries", id: e.id }));
  emit({ table: "settings", id: "me" });
}

// ---------- Helpers ----------
export const clientName = (clients: Client[], id: string) =>
  clients.find((c) => c.id === id)?.name ?? "Sin cliente";
