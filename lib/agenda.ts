import type { AgendaItem } from "./types";

/* Agenda helpers: local dates, when a reminder fires, grouping, and reading dates / times out of a typed sentence.
   All times are the device's local time (phone and computer are in the same country). */

const pad = (n: number) => String(n).padStart(2, "0");
export const localISO = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseISO = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d, 12, 0, 0, 0); };
export const addDaysISO = (iso: string, n: number) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return localISO(d); };

const ALL_DAY_HOUR = 8; // an entry with a date but no time counts as 08:00 for its reminder

/** When the entry starts (epoch ms), or null if it has no date. */
export function startMs(a: Pick<AgendaItem, "date" | "time">): number | null {
  if (!a.date) return null;
  const [y, m, d] = a.date.split("-").map(Number);
  const [hh, mm] = a.time ? a.time.split(":").map(Number) : [ALL_DAY_HOUR, 0];
  return new Date(y, m - 1, d, hh || 0, mm || 0, 0, 0).getTime();
}
/** When its reminder fires (epoch ms), or null if there is none (no date, no reminder, or already done). */
export function remindAt(a: AgendaItem): number | null {
  if (a.done || a.remind == null) return null;
  const s = startMs(a);
  return s == null ? null : s - a.remind * 60000;
}

export const REMIND_TIMED = [
  { v: 0, l: "A la hora" }, { v: 10, l: "10 min antes" }, { v: 30, l: "30 min antes" },
  { v: 60, l: "1 hora antes" }, { v: 120, l: "2 horas antes" }, { v: 1440, l: "1 día antes" },
];
export const REMIND_ALLDAY = [
  { v: 0, l: "Ese día a las 8:00" }, { v: 840, l: "El día anterior a las 18:00" }, { v: 1440, l: "El día anterior a las 8:00" },
];
export const remindOptions = (hasTime: boolean) => (hasTime ? REMIND_TIMED : REMIND_ALLDAY);
export const defaultRemind = (hasTime: boolean) => (hasTime ? 30 : 0);
export const remindLabel = (a: Pick<AgendaItem, "remind" | "time">) =>
  a.remind == null ? "" : remindOptions(!!a.time).find((o) => o.v === a.remind)?.l ?? `${a.remind} min antes`;

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export function dayLabel(iso: string, today = localISO()): string {
  if (!iso) return "Sin fecha";
  if (iso === today) return "Hoy";
  if (iso === addDaysISO(today, 1)) return "Mañana";
  if (iso === addDaysISO(today, -1)) return "Ayer";
  const d = parseISO(iso);
  return `${DIAS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MESES[d.getMonth()]}${d.getFullYear() !== parseISO(today).getFullYear() ? " " + d.getFullYear() : ""}`;
}
export const whenLabel = (a: Pick<AgendaItem, "date" | "time">, today = localISO()) =>
  !a.date ? "" : `${dayLabel(a.date, today)}${a.time ? " · " + a.time : ""}`;

export type Groups = { overdue: AgendaItem[]; today: AgendaItem[]; tomorrow: AgendaItem[]; week: AgendaItem[]; later: AgendaItem[]; notes: AgendaItem[]; done: AgendaItem[] };
const byWhen = (a: AgendaItem, b: AgendaItem) => (startMs(a) ?? 0) - (startMs(b) ?? 0) || a.title.localeCompare(b.title);
export function groupAgenda(items: AgendaItem[], now = new Date()): Groups {
  const today = localISO(now), tom = addDaysISO(today, 1), wk = addDaysISO(today, 7);
  const g: Groups = { overdue: [], today: [], tomorrow: [], week: [], later: [], notes: [], done: [] };
  for (const a of items) {
    if (a.done) g.done.push(a);
    else if (!a.date) g.notes.push(a);
    else if (a.date < today) g.overdue.push(a);
    else if (a.date === today) g.today.push(a);
    else if (a.date === tom) g.tomorrow.push(a);
    else if (a.date <= wk) g.week.push(a);
    else g.later.push(a);
  }
  (["overdue", "today", "tomorrow", "week", "later"] as const).forEach((k) => g[k].sort(byWhen));
  g.notes.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  g.done.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return g;
}

export type Reminder = { id: string; at: number; title: string; text: string };
/** Reminder text for a notification: what, and when it starts. */
export function reminderContent(a: AgendaItem, clientName?: string, today = localISO()) {
  const parts = [whenLabel(a, today) || undefined, clientName || undefined, a.text.trim().split("\n")[0] || undefined].filter(Boolean) as string[];
  return { title: a.title || "Recordatorio", text: parts.join(" · ") };
}
/** Reminders that are still to come (what the phone schedules as alarms). */
export function upcomingReminders(items: AgendaItem[], clientName: (id: string) => string | undefined, now = Date.now(), horizonDays = 90, cap = 200): Reminder[] {
  const end = now + horizonDays * 86400000;
  const out: Reminder[] = [];
  for (const a of items) {
    const at = remindAt(a);
    if (at == null || at <= now || at > end) continue;
    const c = reminderContent(a, a.clientId ? clientName(a.clientId) : undefined);
    out.push({ id: `${a.id}:${at}`, at, title: c.title, text: c.text });
  }
  return out.sort((x, y) => x.at - y.at).slice(0, cap);
}

// ---------- reading a typed sentence ("mañana 10:30 dentista") ----------
const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const WEEKDAYS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];

export function parseQuick(text: string, now = new Date()): { date?: string; time?: string } {
  const t = " " + strip(text) + " ";
  const today = localISO(now);
  const out: { date?: string; time?: string } = {};

  // time
  let m = t.match(/\b(?:a las|a la|sobre las)\s+(\d{1,2})(?:[:.h](\d{2}))?\s*(y media|y cuarto|menos cuarto)?\s*(?:de la (manana|tarde|noche|mediodia))?/);
  if (m) {
    let h = Number(m[1]), min = m[2] ? Number(m[2]) : 0;
    if (m[3] === "y media") min = 30; else if (m[3] === "y cuarto") min = 15; else if (m[3] === "menos cuarto") { min = 45; h -= 1; }
    if ((m[4] === "tarde" || m[4] === "noche") && h < 12) h += 12;
    if (h >= 0 && h < 24 && min < 60) out.time = `${pad(h)}:${pad(min)}`;
  }
  if (!out.time) {
    m = t.match(/\b(\d{1,2})[:.h](\d{2})\b/) ?? t.match(/\b(\d{1,2})\s?h\b/);
    if (m) { const h = Number(m[1]), min = m[2] ? Number(m[2]) : 0; if (h < 24 && min < 60) out.time = `${pad(h)}:${pad(min)}`; }
  }

  // date
  if (/\bpasado manana\b/.test(t)) out.date = addDaysISO(today, 2);
  else if (/\bmanana\b/.test(t) && !/\b(de la|por la|esta|en la) manana\b/.test(t)) out.date = addDaysISO(today, 1);
  else if (/\bhoy\b/.test(t)) out.date = today;
  else if ((m = t.match(/\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?:\s+de\s+(\d{4}))?\b/))) {
    const mo = MONTHS.indexOf(m[2]); let y = m[3] ? Number(m[3]) : now.getFullYear();
    let iso = `${y}-${pad(mo + 1)}-${pad(Number(m[1]))}`;
    if (!m[3] && iso < today) iso = `${y + 1}-${pad(mo + 1)}-${pad(Number(m[1]))}`;
    out.date = iso;
  } else if ((m = t.match(/\b(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?\b/))) {
    const d = Number(m[1]), mo = Number(m[2]);
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) {
      let y = m[3] ? Number(m[3]) : now.getFullYear(); if (y < 100) y += 2000;
      let iso = `${y}-${pad(mo)}-${pad(d)}`;
      if (!m[3] && iso < today) iso = `${y + 1}-${pad(mo)}-${pad(d)}`;
      out.date = iso;
    }
  } else {
    const w = WEEKDAYS.findIndex((d) => new RegExp(`\\b(?:el |este |proximo )?${d}\\b`).test(t));
    if (w >= 0) { let diff = (w - now.getDay() + 7) % 7; if (diff === 0) diff = 7; out.date = addDaysISO(today, diff); }
  }
  return out;
}

// ---------- month calendar ----------
export const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const monthTitle = (ym: string) => `${MESES_LARGOS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
export function shiftMonth(ym: string, n: number): string {
  const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1, 12);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
/** The days shown for a month: whole weeks, Monday first, including the tail of the previous month and the start of the next. */
export function monthCells(ym: string): { iso: string; inMonth: boolean }[] {
  const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1;
  const lead = (new Date(y, m, 1, 12).getDay() + 6) % 7;
  const total = Math.ceil((lead + new Date(y, m + 1, 0, 12).getDate()) / 7) * 7;
  return Array.from({ length: total }, (_, i) => {
    const d = new Date(y, m, 1 - lead + i, 12);
    return { iso: localISO(d), inMonth: d.getMonth() === m };
  });
}
