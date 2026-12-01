"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addNotebook, clientName, QUICK_NOTEBOOK_ID, useStore } from "@/lib/store";
import { dayLabel } from "@/lib/agenda";
import { entryLine, fmtHours, notebookStats } from "@/lib/notes";
import { Icon } from "./Icon";

/** The "Notas" tab of the Agenda: one card per notebook (job / subcontract) with what has been noted so far. */
export function NotebooksTab() {
  const { notebooks, entries, clients } = useStore();
  const router = useRouter();
  const [showClosed, setShowClosed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [clientId, setClientId] = useState("");

  const real = notebooks.filter((n) => n.id !== QUICK_NOTEBOOK_ID);
  const list = real.filter((n) => (showClosed ? n.status === "closed" : n.status !== "closed")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const Card = ({ id, title, sub, quick }: { id: string; title: string; sub: string; quick?: boolean }) => {
    const st = notebookStats(entries, id);
    return (
      <Link href={`/agenda/cuaderno/${id}`} className="pcard nb-card">
        <span className="name">{title}</span>
        {sub && <span className="muted sm">{sub}</span>}
        <span className="stat">
          {!quick && <span className="pill h"><Icon name="clock" size={12} />{fmtHours(st.hours)}</span>}
          {!quick && <span className="pill m"><Icon name="box" size={12} />{st.materials} {st.materials === 1 ? "material" : "materiales"}</span>}
          <span className="pill n"><Icon name="note" size={12} />{st.notes} {st.notes === 1 ? "nota" : "notas"}{quick ? "" : " pendientes"}</span>
        </span>
        {st.last && <span className="muted sm">{dayLabel(st.last.date)} · {entryLine(st.last)}</span>}
      </Link>
    );
  };

  function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const n = addNotebook({ name: name.trim(), clientId });
    router.push(`/agenda/cuaderno/${n.id}`);
  }

  return (
    <div className="stack">
      <div className="chips" role="radiogroup" aria-label="Cuadernos">
        <button type="button" role="radio" aria-checked={!showClosed} className={`chip ${!showClosed ? "on" : ""}`} onClick={() => setShowClosed(false)}>Activos</button>
        <button type="button" role="radio" aria-checked={showClosed} className={`chip ${showClosed ? "on" : ""}`} onClick={() => setShowClosed(true)}>Cerrados</button>
      </div>
      {!showClosed && <Card id={QUICK_NOTEBOOK_ID} title="Notas rápidas" sub="Apuntes sueltos, sin fecha" quick />}
      {list.map((n) => <Card key={n.id} id={n.id} title={n.name || "(sin nombre)"} sub={n.clientId ? clientName(clients, n.clientId) : ""} />)}
      {!list.length && <div className="card empty">{showClosed ? "No tienes cuadernos cerrados." : "Crea un cuaderno por cada obra o subcontrata y apunta ahí las horas, el material y las notas."}</div>}
      {!showClosed && (creating ? (
        <form className="card stack" onSubmit={create}>
          <div><label htmlFor="nb-name">Nombre del cuaderno</label><input id="nb-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Hotel Miramar · instalación split" autoComplete="off" autoFocus /></div>
          <div><label htmlFor="nb-client">Para quién trabajas (opcional)</label>
            <select id="nb-client" value={clientId} onChange={(e) => setClientId(e.target.value)}>
              <option value="">— Sin elegir —</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div className="row wrap"><button className="btn primary" disabled={!name.trim()}>Crear cuaderno</button><button type="button" className="btn" onClick={() => setCreating(false)}>Cancelar</button></div>
        </form>
      ) : (
        <button type="button" className="nb-new" onClick={() => setCreating(true)}>+ Nuevo cuaderno</button>
      ))}
    </div>
  );
}
