"use client";
import { useEffect, useState } from "react";
import { addAgenda, clientName, deleteAgenda, updateAgenda, useStore } from "@/lib/store";
import { defaultRemind, groupAgenda, localISO, addDaysISO, parseQuick, remindLabel, remindOptions, whenLabel, type Groups } from "@/lib/agenda";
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

export default function Agenda() {
  const { ready, agenda, clients } = useStore();
  const [d, setD] = useState<Draft>(EMPTY);
  const [more, setMore] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [ns, setNs] = useState<NotifState>("off");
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
    addAgenda({ title, text: d.text, date, time, remind: date ? remind : null, clientId: d.clientId });
    setD(EMPTY); setMore(false);
    setMsg(said || (date ? "Anotado en la agenda" : "Nota guardada"));
    setTimeout(() => setMsg(""), 4000);
  }

  const section = (label: string, items: AgendaItem[], tone?: "bad") => items.length > 0 && (
    <div className="card" key={label}>
      <div className="row between"><h2 style={{ margin: 0, color: tone === "bad" ? "var(--danger)" : undefined }}>{label}</h2><span className="muted">{items.length}</span></div>
      <div className="list">{items.map((a) => <Row key={a.id} a={a} clients={clients} today={today} open={openId === a.id} onOpen={setOpenId} />)}</div>
    </div>
  );

  const nothing = !agenda.length;
  return (
    <div className="stack">
      <div><h1>Agenda</h1><p className="muted" style={{ margin: 0 }}>Escribe aquí tus citas y notas. Si les pones fecha, te avisamos.</p></div>

      <form className="card stack" onSubmit={add}>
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

      {nothing && <div className="card empty">Aún no hay nada en la agenda. Escribe arriba tu primera cita o nota.</div>}
      {section("Atrasadas", g.overdue, "bad")}
      {section("Hoy", g.today)}
      {section("Mañana", g.tomorrow)}
      {section("Próximos 7 días", g.week)}
      {section("Más adelante", g.later)}
      {section("Notas", g.notes)}
      {g.done.length > 0 && (
        <details className="card">
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>Hechas ({g.done.length})</summary>
          <div className="list">{g.done.slice(0, 50).map((a) => <Row key={a.id} a={a} clients={clients} today={today} open={openId === a.id} onOpen={setOpenId} />)}</div>
        </details>
      )}
    </div>
  );
}
