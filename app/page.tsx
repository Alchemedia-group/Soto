"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addClient, clientName, QUICK_NOTEBOOK_ID, quoteToInvoice, useStore } from "@/lib/store";
import { docNumber, fmtDate, money, totals } from "@/lib/format";
import { DOC_LABEL } from "@/lib/types";
import { NewDocButton, StatusBadge, isOverdue } from "@/components/DocBits";
import { ReminderButtons } from "@/components/Reminder";
import { Logo } from "@/components/Logo";
import { groupAgenda, localISO, whenLabel } from "@/lib/agenda";
import { Progress } from "@/components/Payments";
import { allPayments, balanceOf, depositAmount, hasLiveInvoice, paidOf, payState } from "@/lib/payments";
import { daysOverdue } from "@/lib/reminder";

const dayISO14 = () => { const d = new Date(); d.setDate(d.getDate() - 14); return d.toISOString().slice(0, 10); };

export default function Dashboard() {
  const { ready, docs, clients, settings, agenda, entries, notebooks } = useStore();
  const router = useRouter();
  if (!ready) return null;

  const month = new Date().toISOString().slice(0, 7);
  const invoices = docs.filter((d) => d.type === "invoice");
  const pending = invoices.filter((d) => d.status === "sent");
  const overdue = pending.filter(isOverdue);
  const sum = (arr: typeof docs) => arr.reduce((s, d) => s + totals(d).total, 0);
  const owed = (arr: typeof docs) => arr.reduce((s, d) => s + balanceOf(d), 0); // what is still to collect (total minus deposits / payments)
  const receivedThisMonth = allPayments(docs).filter((p) => p.date.startsWith(month)).reduce((s, p) => s + p.amount, 0);
  const inProgress = docs.filter((d) =>
    d.status !== "cancelled" && d.status !== "rejected" && !hasLiveInvoice(d, docs) &&
    (d.type === "invoice" ? d.status !== "paid" && payState(d) === "partial"
      : paidOf(d) > 0 && payState(d) !== "paid" || (d.status === "accepted" && depositAmount(d) > 0 && paidOf(d) < depositAmount(d))));
  const monthBilled = invoices.filter((d) => d.status !== "draft" && d.status !== "cancelled" && d.date.startsWith(month));
  const openQuotes = docs.filter((d) => d.type === "quote" && d.status === "sent");
  const recent = docs.slice(0, 6);
  const ag = groupAgenda(agenda);
  const quickNotes = entries.filter((e) => e.notebookId === QUICK_NOTEBOOK_ID && e.kind === "note" && !e.done).length;
  const activeNotebooks = notebooks.filter((n) => n.id !== QUICK_NOTEBOOK_ID && n.status !== "closed").length;
  const agendaNext = [...ag.overdue, ...ag.today, ...ag.tomorrow, ...ag.week, ...ag.later].slice(0, 5);
  const since = dayISO14();
  const answers = docs.filter((q) => q.type === "quote" && q.response && q.response.at.slice(0, 10) >= since).sort((a, b) => b.response!.at.localeCompare(a.response!.at)).slice(0, 5);
  const toInvoice = docs.filter((q) => q.type === "quote" && q.status === "accepted" && !docs.some((i) => i.fromQuoteId === q.id && i.status !== "cancelled"));

  return (
    <div className="stack">
      <div>
        <h1 style={{ margin: "0 0 .35rem", lineHeight: 0 }}><Logo variant="wordmark" width={210} alt="SOTO" /></h1>
        <p className="muted" style={{ margin: 0 }}>Esto es lo que tienes pendiente.</p>
      </div>

      <div className="grid g3">
        <div className="card stat"><div className="n">{money(owed(pending))}</div><div className="l">Pendiente de cobro</div></div>
        <div className="card stat">
          <div className="n" style={{ color: overdue.length ? "var(--warn)" : undefined }}>{money(owed(overdue))}</div>
          <div className="l">Vencido ({overdue.length})</div>
        </div>
        <div className="card stat"><div className="n">{money(sum(monthBilled))}</div><div className="l">Facturado este mes</div></div>
        <div className="card stat"><div className="n" style={{ color: "var(--ok)" }}>{money(receivedThisMonth)}</div><div className="l">Cobrado este mes</div></div>
        <div className="card stat"><div className="n">{openQuotes.length}</div><div className="l">Presupuestos sin respuesta</div></div>
        <div className="card stat"><div className="n">{clients.length}</div><div className="l">Clientes</div></div>
      </div>

      <div className="row wrap">
        <NewDocButton type="quote" />
        <NewDocButton type="invoice" primary={false} />
        <button className="btn" onClick={() => router.push(`/clientes/${addClient({ name: "Nuevo cliente" }).id}`)}>Nuevo cliente</button>
      </div>

      <div className="card">
        <div className="row between"><h2 style={{ margin: 0 }}>Agenda</h2><Link className="btn sm" href="/agenda">Abrir agenda</Link></div>
        {agendaNext.length === 0 ? (
          <div className="muted" style={{ marginTop: ".5rem" }}>No tienes citas pendientes. <Link href="/agenda"><u>Anota una</u></Link>.</div>
        ) : (
          <div className="list">
            {agendaNext.map((a) => (
              <Link key={a.id} href="/agenda">
                <span>
                  <strong>{a.title || "(sin título)"}</strong>
                  <div className="muted" style={{ fontSize: ".85rem", color: a.date < localISO() ? "var(--danger)" : undefined }}>
                    {whenLabel(a)}{a.clientId ? ` · ${clientName(clients, a.clientId)}` : ""}
                  </div>
                </span>
              </Link>
            ))}
          </div>
        )}
        {(quickNotes > 0 || activeNotebooks > 0) && <div className="muted sm" style={{ marginTop: ".5rem" }}>{[activeNotebooks > 0 && `${activeNotebooks} ${activeNotebooks === 1 ? "cuaderno activo" : "cuadernos activos"}`, quickNotes > 0 && `${quickNotes} ${quickNotes === 1 ? "nota rápida pendiente" : "notas rápidas pendientes"}`].filter(Boolean).join(" · ")}</div>}
      </div>

      {inProgress.length > 0 && (
        <div className="card">
          <h2>Cobros en curso</h2>
          <div className="list">
            {inProgress.map((d) => {
              const paid = paidOf(d), dep = depositAmount(d);
              return (
                <Link key={d.id} href={`/documentos/${d.id}`} style={{ display: "block" }}>
                  <div className="row between" style={{ alignItems: "baseline" }}>
                    <span><strong>{clientName(clients, d.clientId)}</strong> <span className="muted">· {docNumber(d)}</span></span>
                    <strong>{paid > 0 ? money(paid) : money(dep)}</strong>
                  </div>
                  <div className="muted" style={{ fontSize: ".85rem", margin: ".15rem 0 .4rem" }}>
                    {paid > 0
                      ? `Cobrado de ${money(totals(d).total)} · falta ${money(balanceOf(d))}${d.type === "quote" ? " · aún sin facturar" : ""}`
                      : `Anticipo pendiente de cobro · presupuesto de ${money(totals(d).total)}`}
                  </div>
                  <Progress doc={d} />
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {toInvoice.length > 0 && (
        <div className="card">
          <h2>Aceptados, listos para facturar</h2>
          <div className="list">
            {toInvoice.map((q) => (
              <div key={q.id} className="item">
                <Link href={`/documentos/${q.id}`}>
                  <span><strong>{q.number}</strong> <span className="muted">· {clientName(clients, q.clientId)}</span>
                    {paidOf(q) > 0 && <div style={{ fontSize: ".85rem", color: "var(--ok)" }}>Anticipo cobrado: {money(paidOf(q))}</div>}</span>
                </Link>
                <div className="row">
                  <strong>{money(totals(q).total)}</strong>
                  <button className="btn primary sm" onClick={() => router.push(`/documentos/${quoteToInvoice(q.id)!.id}`)}>Crear factura</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {answers.length > 0 && (
        <div className="card">
          <h2>Respuestas de clientes</h2>
          <div className="list">
            {answers.map((q) => (
              <Link key={q.id} href={`/documentos/${q.id}`}>
                <span>
                  <strong>{clientName(clients, q.clientId)}</strong> <span className="muted">· {docNumber(q)}</span>
                  <div className="muted" style={{ fontSize: ".85rem" }}>{q.response!.comment ? `“${q.response!.comment}” · ` : ""}{fmtDate(q.response!.at.slice(0, 10))}</div>
                </span>
                <span className={`badge ${q.status}`}>{q.response!.decision === "accepted" ? "Aceptó" : "Rechazó"}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {overdue.length > 0 && (
        <div className="card">
          <h2>Recordatorios de pago</h2>
          <div className="list">
            {overdue.slice(0, 5).map((d) => (
              <div key={d.id} className="item" style={{ flexWrap: "wrap" }}>
                <Link href={`/documentos/${d.id}`}>
                  <span>
                    <strong>{clientName(clients, d.clientId)}</strong> <span className="muted">· {d.number}</span>
                    <div style={{ fontSize: ".85rem", color: "var(--warn)" }}>Vencida hace {daysOverdue(d)} días · {money(balanceOf(d))}{paidOf(d) > 0 ? " (cobro parcial)" : ""}</div>
                  </span>
                </Link>
                <div className="row wrap">
                  <ReminderButtons doc={d} client={clients.find((c) => c.id === d.clientId)} settings={settings} small />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <h2>Últimos documentos</h2>
        {recent.length === 0 ? (
          <div className="empty">Aún no hay nada. Crea tu primer presupuesto.</div>
        ) : (
          <div className="list">
            {recent.map((d) => (
              <Link key={d.id} href={`/documentos/${d.id}`}>
                <div>
                  <strong>{docNumber(d)}</strong> <span className="muted">· {DOC_LABEL[d.type]}</span>
                  <div className="muted" style={{ fontSize: ".85rem" }}>{clientName(clients, d.clientId)} · {fmtDate(d.date)}</div>
                </div>
                <div className="right">
                  <div><strong>{money(totals(d).total)}</strong></div>
                  <StatusBadge doc={d} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
