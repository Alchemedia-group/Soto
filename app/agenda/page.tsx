"use client";
import { useEffect, useState } from "react";
import { addAgenda, addEntry, clientName, deleteAgenda, QUICK_NOTEBOOK_ID, updateAgenda, useStore } from "@/lib/store";
import { NotebooksTab } from "@/components/Notebooks";
import { defaultRemind, groupAgenda, localISO, addDaysISO, monthCells, monthTitle, parseQuick, remindLabel, remindOptions, shiftMonth, whenLabel, dayLabel, type Groups } from "@/lib/agenda";
import { enableNotifications, isApp, notifState, nativeBridge, type NotifState } from "@/lib/notify";
import type { AgendaItem, Client } from "@/lib/types";

type Draft = { title: string; text: string; date: string; time: string; remind: number | null; clientId: string };
const EMPTY: Draft = { title: "", text: "", date: "", time: "", remind: null, clientId: "" };

/** Date, time and reminder fields shared by the "new" form and the editor. */
function WhenFields({ v, set }: { v: Pick<Draft, "date" | "time" | "remind">; set: (p: Partial<Draft>) => void }) {
  const opts = remindOptions(!!v.time);
  return (
    <div className="grid g3">
      <div><label>Fecha</label><input type="date" value={v.date} onChange={(e) => {
        const date = e.target.value;
        set({ date, ...(date && v.remind == null ? { remind: defaultRemind(!!v.time) } : {}), ...(!date ? { remind: null, time: "" } : {}) });
      }} /></div>
      <div><label>Hora (opcional)</label><input type="time" value={v.time} disabled={!v.date} onChange={(e) => {
        const time = e.target.value;
        // moving between "all day" and "with time" changes the meaning of the reminder options: pick the sensible default
        set({ time, ...(v.remind != null ? { remind: defaultRemind(!!time) } : {}) });
      }} /></div>
      <div><label>Aviso</label>
        <select value={v.remind == null ? "none" : String(v.remind)} disabled={!v.date} onChange={(e) => set({ remind: e.target.value === "none" ? null : Number(e.target.value) })}>
          <option value="none">Sin aviso</option>
          {opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
        </select></div>
    </div>
  );
}

function Row({ a, clients, today, open, onOpen }: { a: AgendaItem; clients: Client[]; today: string; open: boolean; onOpen: (id: string | null) => void }) {
  const overdue = !!a.date && a.date < today && !a.done;
  const set = (p: Partial<Draft>) => updateAgenda(a.id, p);
  return (
    <div className="agenda-row">
      <div className="item" style={{ alignItems: "flex-start", gap: ".7rem" }}>
        <button type="button" role="checkbox" aria-checked={a.done} aria-label={a.done ? "Marcar como pendiente" : "Marcar como hecho"} className={`check ${a.done ? "on" : ""}`}
          onClick={() => updateAgenda(a.id, { done: !a.done })}>{a.done ? "✓" : ""}</button>
        <button type="button" className="agenda-main" onClick={() => onOpen(open ? null : a.id)} aria-expanded={open}>
          <strong style={a.done ? { textDecoration: "line-through", opacity: 0.6 } : undefined}>{a.title || "(sin título)"}</strong>
          <span className="muted sm" style={{ display: "block", color: overdue ? "var(--danger)" : undefined }}>
            {[whenLabel(a, today), a.clientId ? clientName(clients, a.clientId) : "", a.remind != null && !a.done ? `Aviso: ${remindLabel(a).toLowerCase()}` : ""].filter(Boolean).join(" · ") || "Nota"}
          </span>
          {a.text.trim() && !open && <span className="muted sm" style={{ display: "block", whiteSpace: "pre-line", maxHeight: "2.6em", overflow: "hidden" }}>{a.text}</span>}
        </button>
      </div>
      {open && (
        <div className="stack" style={{ padding: ".4rem 0 1rem 2.4rem" }}>
          <div><label>Título</label><input value={a.title} onChange={(e) => set({ title: e.target.value })} /></div>
          <WhenFields v={a} set={set} />
          <div><label>Cliente (opcional)</label>
            <select value={a.clientId} onChange={(e) => set({ clientId: e.target.value })}>
              <option value="">— Ninguno —</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div><label>Detalles</label><textarea value={a.text} onChange={(e) => set({ text: e.target.value })} placeholder="Dirección, lo que hay que llevar, teléfono…" /></div>
          <div className="row between wrap">
            <button className="btn primary" onClick={() => onOpen(null)}>Listo</button>
            <button className="btn danger" onClick={() => { if (confirm(`¿Eliminar “${a.title || "esta anotación"}”?`)) { deleteAgenda(a.id); onOpen(null); } }}>Eliminar</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The whole month as a calendar; tap a day to see (and add) what is on it. */
function MonthCalendar({ agenda, today, month, day, setMonth, setDay }: { agenda: AgendaItem[]; today: string; month: string; day: string; setMonth: (m: string) => void; setDay: (d: string) => void }) {
  const by = new Map<string, AgendaItem[]>();
  for (const a of agenda) if (a.date) by.set(a.date, [...(by.get(a.date) ?? []), a]);
  by.forEach((l) => l.sort((x, y) => (x.time || "08:00").localeCompare(y.time || "08:00")));
  const cls = (a: AgendaItem, iso: string) => (a.done ? "done" : iso < today ? "over" : "");
  return (
    <div className="card">
      <div className="row between wrap" style={{ marginBottom: ".6rem" }}>
        <div className="row">
          <button type="button" className="btn sm" aria-label="Mes anterior" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
          <h2 style={{ margin: 0, minWidth: "9.5rem", textAlign: "center", textTransform: "capitalize" }} aria-live="polite">{monthTitle(month)}</h2>
          <button type="button" className="btn sm" aria-label="Mes siguiente" onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
        </div>
        <button type="button" className="btn sm" onClick={() => { setMonth(today.slice(0, 7)); setDay(today); }}>Hoy</button>
      </div>
      <div className="cal" role="grid" aria-label={monthTitle(month)}>
        {["L", "M", "X", "J", "V", "S", "D"].map((d) => <div key={d} className="cal-h">{d}</div>)}
        {monthCells(month).map(({ iso, inMonth }) => {
          const items = by.get(iso) ?? [];
          const dn = Number(iso.slice(8));
          return (
            <button key={iso} type="button" role="gridcell" aria-selected={iso === day} data-date={iso}
              aria-label={`${dn} de ${monthTitle(iso.slice(0, 7)).split(" ")[0]}${items.length ? `, ${items.length} ${items.length === 1 ? "cita" : "citas"}` : ""}`}
              className={`cal-day${inMonth ? "" : " out"}${iso === today ? " today" : ""}${iso === day ? " sel" : ""}`}
              onClick={() => { setDay(iso); if (iso.slice(0, 7) !== month) setMonth(iso.slice(0, 7)); }}>
              <span className="cal-n">{dn}</span>
              <span className="cal-evs">
                {items.slice(0, 3).map((a) => <span key={a.id} className={`cal-ev ${cls(a, iso)}`}>{a.time ? `${a.time} ` : ""}{a.title}</span>)}
                {items.length > 3 && <span className="cal-more">+{items.length - 3} más</span>}
              </span>
              <span className="cal-dots">{items.slice(0, 4).map((a) => <i key={a.id} className={cls(a, iso)} />)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function Agenda() {
  const { ready, agenda, clients } = useStore();
  const [d, setD] = useState<Draft>(EMPTY);
  const [more, setMore] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [ns, setNs] = useState<NotifState>("off");
  const [tab, setTabState] = useState<"citas" | "notas">("citas");
  const [view, setViewState] = useState<"list" | "month">("list");
  const [month, setMonth] = useState(localISO().slice(0, 7));
  const [day, setDay] = useState(localISO());
  useEffect(() => { try { if (localStorage.getItem("soto:agenda:view") === "month") setViewState("month"); if (localStorage.getItem("soto:agenda:tab") === "notas") setTabState("notas"); } catch {} }, []);
  const setTab = (t: "citas" | "notas") => { setTabState(t); try { localStorage.setItem("soto:agenda:tab", t); } catch {} };
  const setView = (v: "list" | "month") => { setViewState(v); try { localStorage.setItem("soto:agenda:view", v); } catch {} };
  useEffect(() => {
    const upd = () => setNs(notifState());
    upd();
    window.addEventListener("focus", upd);
    return () => window.removeEventListener("focus", upd);
  }, []);
  if (!ready) return null;

  const today = localISO();
  const g: Groups = groupAgenda(agenda);
  const patch = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));

  function add(e: React.FormEvent) {
    e.preventDefault();
    const title = d.title.trim();
    if (!title) return;
    let { date, time, remind } = d;
    let said = "";
    if (!date) { // "mañana a las 10 dentista": read the date / time from what was typed
      const q = parseQuick(title);
      if (q.date) { date = q.date; time = time || q.time || ""; remind = remind ?? defaultRemind(!!time); said = `Anotado para ${whenLabel({ date, time }, today).toLowerCase()}`; }
    }
    if (date) addAgenda({ title, text: d.text, date, time, remind, clientId: d.clientId });
    else addEntry({ notebookId: QUICK_NOTEBOOK_ID, kind: "note", title, text: d.text }); // no date: it is a note, not an appointment
    setD(EMPTY); setMore(false);
    setMsg(said || (date ? "Anotado en la agenda" : "Guardada en Notas rápidas"));
    setTimeout(() => setMsg(""), 4000);
  }

  const section = (label: string, items: AgendaItem[], tone?: "bad") => items.length > 0 && (
    <div className="card" key={label}>
      <div className="row between"><h2 style={{ margin: 0, color: tone === "bad" ? "var(--danger)" : undefined }}>{label}</h2><span className="muted">{items.length}</span></div>
      <div className="list">{items.map((a) => <Row key={a.id} a={a} clients={clients} today={today} open={openId === a.id} onOpen={setOpenId} />)}</div>
    </div>
  );

  const nothing = !agenda.length;
  const formCard = (
    <form id="agform" className="card stack" onSubmit={add}>
      <div>
        <label htmlFor="ag-title">Nueva cita o nota</label>
        <input id="ag-title" value={d.title} onChange={(e) => patch({ title: e.target.value })} placeholder="Ej. mañana 10:30 visita a Casa García" autoComplete="off" enterKeyHint="done" />
        <div className="muted sm" style={{ marginTop: 4 }}>Puedes escribir “mañana”, “el viernes a las 9” o “15/12” y se rellena solo la fecha.</div>
      </div>
      <div className="row wrap">
        <button type="button" className={`chip ${d.date === today ? "on" : ""}`} onClick={() => patch({ date: today, remind: d.remind ?? defaultRemind(!!d.time) })}>Hoy</button>
        <button type="button" className={`chip ${d.date === addDaysISO(today, 1) ? "on" : ""}`} onClick={() => patch({ date: addDaysISO(today, 1), remind: d.remind ?? defaultRemind(!!d.time) })}>Mañana</button>
        <button type="button" className="chip" onClick={() => setMore((m) => !m)}>{more ? "Menos" : "Cliente y detalles"}</button>
      </div>
      <WhenFields v={d} set={patch} />
      {more && (
        <>
          <div><label>Cliente (opcional)</label>
            <select value={d.clientId} onChange={(e) => patch({ clientId: e.target.value })}>
              <option value="">— Ninguno —</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div><label>Detalles</label><textarea value={d.text} onChange={(e) => patch({ text: e.target.value })} placeholder="Dirección, lo que hay que llevar, teléfono…" /></div>
        </>
      )}
      <div className="row wrap">
        <button className="btn primary" disabled={!d.title.trim()}>Añadir</button>
        {msg && <span role="status" style={{ color: "var(--ok)" }}>{msg}</span>}
      </div>
    </form>
  );
  const notifCard = (
      <div className="card stack">
        <div><strong>Avisos en este dispositivo</strong>
          <div className="muted">
            {ns === "app-on" && "Activados: el móvil te avisará a la hora, aunque la app esté cerrada."}
            {ns === "app-off" && "Desactivados: la app no puede avisarte. Actívalos para recibir los recordatorios."}
            {ns === "on" && "Activados: te avisaremos mientras tengas esta página abierta. En el móvil, usa la app de Soto para recibirlos con la app cerrada."}
            {ns === "off" && "Actívalos para que este navegador te avise de las citas. En el móvil, usa la app de Soto para recibirlos con la app cerrada."}
            {ns === "blocked" && "Este navegador tiene los avisos bloqueados. Permítelos en los ajustes del sitio (el candado de la barra de direcciones)."}
            {ns === "unsupported" && "Este navegador no permite avisos. Usa la app de Soto en el móvil."}
          </div>
        </div>
        {(ns === "off" || ns === "app-off") && <div><button className="btn" onClick={async () => { setNs(await enableNotifications()); if (isApp()) setTimeout(() => setNs(notifState()), 1500); }}>Activar avisos</button>
          {ns === "app-off" && nativeBridge()?.openNotificationSettings && <button className="btn" style={{ marginLeft: ".5rem" }} onClick={() => nativeBridge()!.openNotificationSettings!()}>Abrir ajustes de avisos</button>}</div>}
      </div>
  );
  const dayItems = agenda.filter((a) => a.date === day).sort((x, y) => (x.time || "08:00").localeCompare(y.time || "08:00"));
  function addOnDay() {
    patch({ date: day, remind: d.remind ?? defaultRemind(!!d.time) });
    setTimeout(() => { const el = document.getElementById("ag-title"); el?.scrollIntoView({ block: "center", behavior: "smooth" }); el?.focus(); }, 50);
  }
  return (
    <div className="stack">
      <div><h1>Agenda</h1><p className="muted" style={{ margin: 0 }}>Tus citas con aviso, y tus cuadernos de notas de obra.</p></div>

      <div className="seg" role="radiogroup" aria-label="Agenda o notas">
        <button type="button" role="radio" aria-checked={tab === "citas"} className={tab === "citas" ? "on" : ""} onClick={() => setTab("citas")}>Citas</button>
        <button type="button" role="radio" aria-checked={tab === "notas"} className={tab === "notas" ? "on" : ""} onClick={() => setTab("notas")}>Notas</button>
      </div>

      {tab === "notas" ? <NotebooksTab /> : (<>
      <div className="chips" role="radiogroup" aria-label="Vista de la agenda">
        <button type="button" role="radio" aria-checked={view === "list"} className={`chip ${view === "list" ? "on" : ""}`} onClick={() => setView("list")}>Lista</button>
        <button type="button" role="radio" aria-checked={view === "month"} className={`chip ${view === "month" ? "on" : ""}`} onClick={() => setView("month")}>Mes</button>
      </div>

      {view === "month" ? (
        <>
          <MonthCalendar agenda={agenda} today={today} month={month} day={day} setMonth={setMonth} setDay={setDay} />
          <div className="card">
            <div className="row between wrap">
              <h2 style={{ margin: 0 }}>{dayLabel(day, today)} <span className="muted" style={{ fontWeight: 500, fontSize: ".9rem" }}>· {Number(day.slice(8))} de {monthTitle(day.slice(0, 7)).split(" ")[0]}</span></h2>
              <button type="button" className="btn sm primary" onClick={addOnDay}>Añadir en este día</button>
            </div>
            {dayItems.length ? (
              <div className="list">{dayItems.map((a) => <Row key={a.id} a={a} clients={clients} today={today} open={openId === a.id} onOpen={setOpenId} />)}</div>
            ) : <div className="muted" style={{ marginTop: ".5rem" }}>Nada anotado este día.</div>}
          </div>
          {formCard}
          {notifCard}
        </>
      ) : (
        <>
          {formCard}
          {notifCard}
          {nothing && <div className="card empty">Aún no hay nada en la agenda. Escribe arriba tu primera cita o nota.</div>}
          {section("Atrasadas", g.overdue, "bad")}
          {section("Hoy", g.today)}
          {section("Mañana", g.tomorrow)}
          {section("Próximos 7 días", g.week)}
          {section("Más adelante", g.later)}
        </>
      )}
      {g.done.length > 0 && (
        <details className="card">
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>Hechas ({g.done.length})</summary>
          <div className="list">{g.done.slice(0, 50).map((a) => <Row key={a.id} a={a} clients={clients} today={today} open={openId === a.id} onOpen={setOpenId} />)}</div>
        </details>
      )}
      </>)}
    </div>
  );
}
