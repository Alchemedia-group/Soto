"use client";
import { useState } from "react";
import { addPayment, payRemaining, removePayment, setDeposit } from "@/lib/store";
import { fmtDate, money, today, totals } from "@/lib/format";
import { balanceOf, depositAmount, depositPending, isFullyPaid, paidOf, paidPct, payRows } from "@/lib/payments";
import { PAY_METHODS, PAY_METHOD_LABEL, type Doc, type PayMethod } from "@/lib/types";
import { NumInput } from "./NumInput";

const KIND_LABEL = { deposit: "Anticipo", partial: "Pago a cuenta", final: "Pago final" } as const;

export function Progress({ doc }: { doc: Doc }) {
  const pct = paidPct(doc);
  return (
    <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Cobrado ${pct}%`} className="progress">
      <div style={{ width: `${pct}%` }} className={pct >= 100 ? "full" : ""} />
    </div>
  );
}

/** Quote only: ask the client for a deposit (a % of the total or a fixed amount). It then shows on the quote, the PDF and the client's page. */
export function DepositRequest({ doc }: { doc: Doc }) {
  const dep = doc.deposit;
  const total = totals(doc).total;
  const kind = dep?.kind ?? "none";
  const set = (k: "none" | "percent" | "amount", v?: number) => {
    if (k === "none") return setDeposit(doc.id, undefined);
    setDeposit(doc.id, { kind: k, value: v ?? (k === "percent" ? 30 : Math.round(total * 0.3)) });
  };
  return (
    <div className="card stack">
      <div>
        <strong>Anticipo</strong>
        <div className="muted">Opcional. Pide una parte por adelantado: aparece en el presupuesto, el PDF y la página donde el cliente lo acepta.</div>
      </div>
      <div className="chips" role="radiogroup" aria-label="Anticipo">
        {([["none", "Sin anticipo"], ["percent", "Porcentaje"], ["amount", "Importe fijo"]] as const).map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} className={`chip ${kind === k ? "on" : ""}`} onClick={() => set(k)}>{l}</button>
        ))}
      </div>
      {dep && (
        <>
          <div className="row wrap" style={{ alignItems: "flex-end" }}>
            <div style={{ width: 130 }}>
              <label>{dep.kind === "percent" ? "Porcentaje %" : "Importe (€)"}</label>
              <NumInput value={dep.value} onChange={(n) => setDeposit(doc.id, { kind: dep.kind, value: n })} />
            </div>
            {dep.kind === "percent" && [30, 50].map((p) => (
              <button key={p} type="button" className={`chip ${dep.value === p ? "on" : ""}`} onClick={() => setDeposit(doc.id, { kind: "percent", value: p })}>{p} %</button>
            ))}
          </div>
          <div className="totals" style={{ margin: 0 }}>
            <div><span className="muted">Anticipo</span><strong>{money(depositAmount(doc))}</strong></div>
            <div><span className="muted">Resto al terminar</span><span>{money(Math.max(0, total - depositAmount(doc)))}</span></div>
          </div>
        </>
      )}
    </div>
  );
}

/** Money received: list, progress, and the forms to register a deposit / payment on account / the final payment. */
export function PaymentsCard({ doc, canPay, note }: { doc: Doc; canPay: boolean; note?: React.ReactNode }) {
  const total = totals(doc).total;
  const paid = paidOf(doc), left = balanceOf(doc), full = isFullyPaid(doc);
  const rows = doc.payments?.length ? [...doc.payments].sort((a, b) => a.date.localeCompare(b.date)) : [];
  const kinds = payRows(doc);
  const depositDue = depositPending(doc);
  const suggested = depositDue > 0 ? depositDue : left;
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(today());
  const [method, setMethod] = useState<PayMethod>("transfer");
  const [pnote, setPnote] = useState("");
  const [err, setErr] = useState("");
  const [refund, setRefund] = useState(false);

  const start = (asRefund = false) => { setRefund(asRefund); setAmount(asRefund ? 0 : suggested); setDate(today()); setPnote(""); setErr(""); setOpen(true); };
  const save = () => {
    const e = addPayment(doc.id, { amount: refund ? -Math.abs(amount) : amount, date, method, note: pnote });
    if (e) setErr(e); else setOpen(false);
  };
  if (!canPay && !rows.length) return null;

  return (
    <div className="card stack" style={full ? { borderColor: "var(--ok)" } : undefined}>
      <div className="row between wrap">
        <div>
          <strong>{full ? "Cobrada al 100 %" : paid > 0 ? "Cobro parcial" : "Cobros"}</strong>
          <div className="muted">{paid > 0 ? `Cobrado ${money(paid)} de ${money(total)} · ${full ? "no falta nada" : `falta ${money(left)}`}` : `Aún no has cobrado nada de ${money(total)}.`}</div>
        </div>
        {!full && canPay && <strong style={{ fontSize: "1.3rem" }}>{money(left)}</strong>}
      </div>
      <Progress doc={doc} />
      {note}
      {rows.length > 0 && (
        <div className="list">
          {rows.map((p, i) => (
            <div key={p.id} className="item" style={{ alignItems: "center" }}>
              <span>
                <strong>{p.amount < 0 ? "Devolución" : KIND_LABEL[kinds[i]?.kind ?? "partial"]}</strong>
                <div className="muted" style={{ fontSize: ".85rem" }}>{fmtDate(p.date)}{p.method ? ` · ${PAY_METHOD_LABEL[p.method]}` : ""}{p.note ? ` · ${p.note}` : ""}</div>
              </span>
              <span className="row">
                <strong style={{ color: p.amount < 0 ? "var(--warn)" : "var(--ok)" }}>{p.amount < 0 ? "−" : "+"}{money(Math.abs(p.amount))}</strong>
                <button className="btn sm" aria-label="Quitar este cobro" onClick={() => { if (confirm(`¿Quitar este cobro de ${money(Math.abs(p.amount))}? Úsalo solo si lo anotaste por error.`)) removePayment(doc.id, p.id); }}>Quitar</button>
              </span>
            </div>
          ))}
        </div>
      )}
      {canPay && !open && (
        <div className="row wrap">
          {!full && <button className="btn primary" onClick={() => start()}>{paid === 0 && depositDue > 0 ? `Registrar anticipo (${money(depositDue)})` : "Registrar un cobro"}</button>}
          {!full && paid > 0 && <button className="btn" onClick={() => payRemaining(doc.id, method)}>Cobrar el resto ({money(left)})</button>}
          {paid > 0 && <button className="btn" onClick={() => start(true)}>Registrar una devolución</button>}
        </div>
      )}
      {canPay && open && (
        <div className="stack" style={{ borderTop: "1px solid var(--line)", paddingTop: ".8rem" }}>
          <strong>{refund ? "Devolución" : depositDue > 0 && paid === 0 ? "Anticipo recibido" : "Cobro recibido"}</strong>
          <div className="grid g2">
            <div><label>Importe (€)</label><NumInput value={amount} onChange={setAmount} /></div>
            <div><label>Fecha</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div><label>Forma de pago</label>
              <select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>{PAY_METHODS.map((m) => <option key={m} value={m}>{PAY_METHOD_LABEL[m]}</option>)}</select></div>
            <div><label>Nota (opcional)</label><input value={pnote} onChange={(e) => setPnote(e.target.value)} placeholder="Solo para ti" /></div>
          </div>
          {!refund && left > 0 && <div className="row wrap">
            {depositDue > 0 && <button type="button" className="chip" onClick={() => setAmount(depositDue)}>Anticipo {money(depositDue)}</button>}
            <button type="button" className="chip" onClick={() => setAmount(left)}>Todo lo pendiente {money(left)}</button>
          </div>}
          {err && <div role="alert" style={{ color: "var(--danger)" }}>{err}</div>}
          <div className="row wrap">
            <button className="btn primary" onClick={save}>Guardar</button>
            <button className="btn" onClick={() => setOpen(false)}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}
