"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { addClient, addEntry, clientName, createDoc, deleteEntry, ensureQuickNotebook, findCatalogByName, QUICK_NOTEBOOK_ID, updateEntry, updateNotebook, useStore } from "@/lib/store";
import { dayLabel, localISO } from "@/lib/agenda";
import { entriesOf, fmtHours, fmtQty, groupByDay, invoiceLines, notebookStats, summaryText } from "@/lib/notes";
import { Icon } from "@/components/Icon";
import { NumInput } from "@/components/NumInput";
import type { NoteEntry } from "@/lib/types";

type Kind = NoteEntry["kind"];
const KIND_LABEL: Record<Kind, string> = { hours: "Horas", material: "Material", note: "Nota" };
const ICON: Record<Kind, string> = { hours: "clock", material: "box", note: "note" };

function EntryRow({ e, open, onOpen }: { e: NoteEntry; open: boolean; onOpen: (id: string | null) => void }) {
  const set = (p: Partial<NoteEntry>) => updateEntry(e.id, p);
  return (
    <div className="agenda-row">
      <div className="ent">
        <span className={`ico ${e.kind[0]}`}><Icon name={ICON[e.kind]} size={16} /></span>
        <button type="button" className="agenda-main" onClick={() => onOpen(open ? null : e.id)} aria-expanded={open}>
          <strong style={e.done ? { textDecoration: "line-through", opacity: 0.6 } : undefined}>{e.kind === "hours" ? e.title || "Horas" : e.title || "(sin texto)"}</strong>
          {e.text.trim() && !open && <span className="muted sm" style={{ display: "block", maxHeight: "2.6em", overflow: "hidden", whiteSpace: "pre-line" }}>{e.text}</span>}
        </button>
        {e.kind === "hours" && <span className="amt">{fmtHours(e.hours)}</span>}
        {e.kind === "material" && <span className="amt">× {fmtQty(e.qty)}</span>}
        {e.kind === "note" && (
          <button type="button" role="checkbox" aria-checked={e.done} aria-label={e.done ? "Marcar como pendiente" : "Marcar como hecho"} className={`check ${e.done ? "on" : ""}`} onClick={() => set({ done: !e.done })}>{e.done ? "✓" : ""}</button>
        )}
      </div>
      {open && (
        <div className="stack" style={{ padding: ".4rem 0 1rem" }}>
          <div className="grid g2">
            <div><label>Fecha</label><input type="date" value={e.date} onChange={(ev) => set({ date: ev.target.value || localISO() })} /></div>
            {e.kind === "hours" && <div><label>Horas</label><NumInput value={e.hours} onChange={(n) => set({ hours: n })} /></div>}
            {e.kind === "material" && <div><label>Cantidad</label><NumInput value={e.qty} onChange={(n) => set({ qty: n })} /></div>}
          </div>
          <div><label>{e.kind === "hours" ? "Qué hiciste" : e.kind === "material" ? "Material" : "Nota"}</label><input value={e.title} onChange={(ev) => set({ title: ev.target.value })} /></div>
          <div><label>Detalles (opcional)</label><textarea value={e.text} onChange={(ev) => set({ text: ev.target.value })} /></div>
          <div className="row between wrap">
            <button className="btn primary" onClick={() => onOpen(null)}>Listo</button>
            <button className="btn danger" onClick={() => { if (confirm("¿Quitar esta anotación?")) { deleteEntry(e.id); onOpen(null); } }}>Quitar</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Cuaderno() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { ready, notebooks, entries, clients, catalog } = useStore();
  const quick = id === QUICK_NOTEBOOK_ID;
  const nb = notebooks.find((n) => n.id === id) ?? (quick ? { id, name: "Notas rápidas", clientId: "", status: "active" as const, createdAt: "" } : undefined);

  const [kind, setKind] = useState<Kind>(quick ? "note" : "hours");
  const [filter, setFilter] = useState<"all" | Kind>("all");
  const [date, setDate] = useState(localISO());
  const [hours, setHours] = useState(0);
  const [title, setTitle] = useState("");
  const [qty, setQty] = useState(1);
  const [text, setText] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [showSummary, setShowSummary] = useState(false);

  useEffect(() => { try { localStorage.setItem("soto:agenda:tab", "notas"); } catch {} }, []);
  if (!ready) return null;
  if (!nb) return <div className="empty">Cuaderno no encontrado. <Link href="/agenda"><u>Volver a la agenda</u></Link></div>;

  const mine = entriesOf(entries, id);
  const st = notebookStats(entries, id);
  const shown = mine.filter((e) => filter === "all" || e.kind === filter);
  const days = groupByDay(shown);
  const closed = nb.status === "closed";
  const forWho = nb.clientId ? clientName(clients, nb.clientId) : "";
  const summary = summaryText(nb, mine, forWho || undefined);
  const knownMaterials = [...new Set([...catalog.map((c) => c.name), ...entries.filter((e) => e.kind === "material").map((e) => e.title)])].filter(Boolean);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (kind === "hours" && !(hours > 0)) return setMsg("Escribe cuántas horas.");
    if (kind !== "hours" && !title.trim()) return setMsg(kind === "material" ? "Escribe el material." : "Escribe la nota.");
    if (quick) ensureQuickNotebook();
    addEntry({ notebookId: id, kind, date: date || localISO(), hours: kind === "hours" ? hours : 0, qty: kind === "material" ? qty || 1 : 0, title: title.trim(), text: text.trim() });
    setHours(0); setTitle(""); setQty(1); setText("");
    setMsg("Anotado"); setTimeout(() => setMsg(""), 2500);
  }

  async function share() {
    try {
      if (typeof navigator.share === "function") { await navigator.share({ title: nb!.name, text: summary }); return; }
    } catch (err) { if (err instanceof DOMException && err.name === "AbortError") return; }
    window.open(`https://wa.me/?text=${encodeURIComponent(summary)}`, "_blank");
  }
  async function copy() {
    try { await navigator.clipboard.writeText(summary); setMsg("Resumen copiado"); }
    catch { setShowSummary(true); setMsg("Selecciona el texto y cópialo"); }
    setTimeout(() => setMsg(""), 3000);
  }
  function toInvoice() {
    const lines = invoiceLines(nb!, mine, (name) => { const c = findCatalogByName(name, catalog); return c ? { price: c.price, vat: c.vat } : undefined; });
    if (!lines.length) return;
    if (!confirm(`Se creará una factura en borrador con ${lines.length} ${lines.length === 1 ? "línea" : "líneas"}. Los precios que no estén en tu Catálogo quedarán a 0 para que los pongas tú.`)) return;
    router.push(`/documentos/${createDoc("invoice", { clientId: nb!.clientId, lines }).id}`);
  }

  return (
    <div className="stack">
      <div>
        <Link href="/agenda" className="back-link">‹ Notas</Link>
        <h1 style={{ marginTop: ".3rem" }}>{nb.name || "(sin nombre)"}</h1>
        <div className="muted">{quick ? "Apuntes sueltos, sin fecha." : [forWho && `Para ${forWho}`, closed ? "Cerrado" : "Activo"].filter(Boolean).join(" · ")}</div>
      </div>

      {!quick && (
        <div className="grid g3 nb-tot">
          <div className="card stat"><div className="n">{fmtHours(st.hours)}</div><div className="l">Horas</div></div>
          <div className="card stat"><div className="n">{st.materials}</div><div className="l">{st.materials === 1 ? "Material apuntado" : "Materiales apuntados"}</div></div>
          <div className="card stat"><div className="n">{st.notes}</div><div className="l">{st.notes === 1 ? "Nota pendiente" : "Notas pendientes"}</div></div>
        </div>
      )}

      <form className="card stack" onSubmit={save} id="nb-add">
        {!quick && (
          <div className="seg" role="radiogroup" aria-label="Qué vas a apuntar">
            {(["hours", "material", "note"] as Kind[]).map((k) => (
              <button type="button" key={k} role="radio" aria-checked={kind === k} className={kind === k ? "on" : ""} onClick={() => { setKind(k); setMsg(""); }}>{KIND_LABEL[k]}</button>
            ))}
          </div>
        )}
        {kind === "hours" && (
          <>
            <div className="grid g2">
              <div><label htmlFor="nb-date">Fecha</label><input id="nb-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
              <div><label>Horas</label><NumInput value={hours} onChange={setHours} /></div>
            </div>
            <div className="row wrap">{[1, 2, 4, 6, 8].map((h) => <button type="button" key={h} className={`chip ${hours === h ? "on" : ""}`} onClick={() => setHours(h)}>{h} h</button>)}</div>
            <div><label htmlFor="nb-title">Qué hiciste</label><input id="nb-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej. Montaje de unidades interiores" autoComplete="off" /></div>
          </>
        )}
        {kind === "material" && (
          <>
            <div className="grid g2">
              <div><label htmlFor="nb-date">Fecha</label><input id="nb-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
              <div><label>Cantidad</label><NumInput value={qty} onChange={setQty} /></div>
            </div>
            <div><label htmlFor="nb-title">Material</label>
              <input id="nb-title" list="nb-materials" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej. Tubo de cobre 1/4" autoComplete="off" />
              <datalist id="nb-materials">{knownMaterials.map((m) => <option key={m} value={m} />)}</datalist></div>
          </>
        )}
        {kind === "note" && (
          <>
            <div><label htmlFor="nb-title">Nota</label><input id="nb-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej. Falta tubo de cobre para la planta 3" autoComplete="off" /></div>
          </>
        )}
        <details>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>Añadir detalles</summary>
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Dirección, quién estaba, lo que falta…" style={{ marginTop: ".5rem" }} />
        </details>
        <div className="row wrap">
          <button className="btn primary">Guardar</button>
          {msg && <span role="status" style={{ color: msg.startsWith("Escribe") || msg.startsWith("Selecciona") ? "var(--danger)" : "var(--ok)" }}>{msg}</span>}
        </div>
      </form>

      {!quick && (
        <div className="chips" role="radiogroup" aria-label="Filtrar">
          {(["all", "hours", "material", "note"] as const).map((f) => <button type="button" key={f} role="radio" aria-checked={filter === f} className={`chip ${filter === f ? "on" : ""}`} onClick={() => setFilter(f)}>{f === "all" ? "Todo" : KIND_LABEL[f]}</button>)}
        </div>
      )}

      {days.length === 0 ? (
        <div className="card empty">Aún no hay nada apuntado{filter !== "all" ? " de este tipo" : ""}.</div>
      ) : days.map((d) => (
        <div key={d.date} className="card">
          <h2 style={{ margin: 0, fontSize: ".95rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".05em" }}>{dayLabel(d.date)}</h2>
          <div className="list">{d.items.map((e) => <EntryRow key={e.id} e={e} open={openId === e.id} onOpen={setOpenId} />)}</div>
        </div>
      ))}

      {!quick && summary && (
        <div className="card stack">
          <div><strong>Resumen para enviar</strong><div className="muted">Horas y material por días, listo para mandar a quien te contrata. Las notas no se incluyen.</div></div>
          {showSummary && <pre className="nb-summary">{summary}</pre>}
          <div className="row wrap">
            <button className="btn" onClick={() => setShowSummary((s) => !s)}>{showSummary ? "Ocultar resumen" : "Ver resumen"}</button>
            <button className="btn" onClick={copy}>Copiar texto</button>
            <button className="btn" onClick={share}><Icon name="share" size={16} /> Compartir</button>
          </div>
          <div><button className="btn primary" onClick={toInvoice}>Crear factura con estas líneas</button><div className="muted sm" style={{ marginTop: 4 }}>Queda como borrador para que la revises. Los precios los pones tú, o salen de tu Catálogo si el nombre coincide.</div></div>
        </div>
      )}

      {!quick && (
        <div className="card stack">
          <h2 style={{ margin: 0 }}>Ajustes del cuaderno</h2>
          <div><label htmlFor="nb-rename">Nombre</label><input id="nb-rename" value={nb.name} onChange={(e) => updateNotebook(id, { name: e.target.value })} /></div>
          <div><label htmlFor="nb-cl">Para quién trabajas</label>
            <div className="row">
              <select id="nb-cl" value={nb.clientId} onChange={(e) => updateNotebook(id, { clientId: e.target.value })}>
                <option value="">— Sin elegir —</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <button type="button" className="btn" title="Nuevo cliente" aria-label="Nuevo cliente" onClick={() => { const n = prompt("Nombre del nuevo cliente"); if (n?.trim()) updateNotebook(id, { clientId: addClient({ name: n.trim() }).id }); }}><Icon name="plus" size={18} /></button>
            </div></div>
          <div className="row wrap">
            <button className="btn" onClick={() => { updateNotebook(id, { status: closed ? "active" : "closed" }); if (!closed) router.push("/agenda"); }}>{closed ? "Reabrir el cuaderno" : "Cerrar el cuaderno"}</button>
            <span className="muted sm">Un cuaderno cerrado se guarda en “Cerrados”; no se borra nada.</span>
          </div>
        </div>
      )}
    </div>
  );
}
