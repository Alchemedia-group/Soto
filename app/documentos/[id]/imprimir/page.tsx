"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { addDays, docNumber, totals, validDaysOf } from "@/lib/format";
import { dateL, langOf, lineText, moneyL, notesText, numL, words } from "@/lib/i18n";
import { shareMessage } from "@/lib/messages";
import { quoteLink } from "@/lib/share";
import { balanceOf, depositAmount, depositPct, isFullyPaid, paidOf, payRows } from "@/lib/payments";
import { PdfButtons } from "@/components/PdfButtons";

export default function Imprimir() {
  const { id } = useParams<{ id: string }>();
  const { ready, docs, clients, settings: s } = useStore();
  if (!ready) return null;
  const d = docs.find((x) => x.id === id);
  if (!d) return <div className="empty">Documento no encontrado.</div>;
  const c = clients.find((x) => x.id === d.clientId);
  const t = totals(d);
  const L = langOf(d.lang); // language the document is sent in
  const w = words(L);
  const money = (n: number) => moneyL(L, n);
  const fmtDate = (iso: string) => dateL(L, iso);
  const isInvoice = d.type === "invoice";
  const received = payRows(d), paid = paidOf(d), left = balanceOf(d), fullyPaid = isFullyPaid(d), cancelled = d.status === "cancelled";
  const dep = depositAmount(d), depPct = depositPct(d);
  const lines = (txt: (string | false | undefined)[]) => txt.filter(Boolean).join("\n");

  return (
    <div className="stack">
      <div className="row between no-print">
        <Link className="btn" href={`/documentos/${d.id}`}>← Volver</Link>
        <div className="row wrap">
          <PdfButtons doc={d} client={c} settings={s} text={shareMessage(d, c, s, d.type === "quote" && d.shareToken ? quoteLink(d.shareToken) : undefined)} acceptUrl={d.type === "quote" && d.shareToken ? quoteLink(d.shareToken) : undefined} />
          <button className="btn" onClick={() => window.print()}>Imprimir</button>
        </div>
      </div>

      <div className="paper" lang={L}>
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div className="doc-logo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.jpg" alt={s.companyName} />
          </div>
          <div className="right" style={{ fontSize: ".85em" }}>
            {lines([s.companyName, s.nif && `NIF ${s.nif}`, s.address, s.phone, s.email]).split("\n").map((l, i) => <div key={i}>{l}</div>)}
          </div>
        </div>

        <div className="doc-band" style={{ margin: "1.2rem 0" }}>
          <span>{(isInvoice ? w.invoice : w.quote).toUpperCase()}</span>
          <span>{d.status === "cancelled" ? `${w.cancelled} · ` : ""}{docNumber(d)}</span>
        </div>

        <div className="row" style={{ alignItems: "stretch", gap: "1rem", flexWrap: "wrap" }}>
          <div className="box grow" style={{ minWidth: 220 }}>
            <div className="lbl">{w.client}</div>
            <strong>{c?.name ?? "—"}</strong>
            <div style={{ whiteSpace: "pre-line", fontSize: ".9em" }}>{lines([c?.nif && `NIF ${c.nif}`, c?.address, c?.phone, c?.email])}</div>
          </div>
          <div className="box" style={{ minWidth: 200 }}>
            <div className="lbl">{w.date}</div><div>{fmtDate(d.date)}</div>
            {isInvoice ? (
              <><div className="lbl" style={{ marginTop: ".5rem" }}>{w.dueDate}</div><div>{fmtDate(d.dueDate)}</div></>
            ) : (
              <><div className="lbl" style={{ marginTop: ".5rem" }}>{w.validUntil}</div><div>{fmtDate(addDays(d.date, validDaysOf(d)))}</div></>
            )}
          </div>
        </div>

        <table style={{ marginTop: "1.2rem" }}>
          <thead><tr><th>{w.concept}</th><th className="r">{w.qty}</th><th className="r">{w.price}</th><th className="r">{w.vat}</th><th className="r">{w.amount}</th></tr></thead>
          <tbody>
            {d.lines.filter((l) => l.description || l.price).map((l) => (
              <tr key={l.id}>
                <td>{lineText(l, L)}</td><td className="r">{numL(L, l.qty)}</td><td className="r">{money(l.price)}</td>
                <td className="r">{l.vat}%</td><td className="r">{money(l.qty * l.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="totals" style={{ marginTop: "1rem" }}>
          <div><span>{w.subtotal}</span><span>{money(t.base)}</span></div>
          {t.byRate.map((r) => <div key={r.rate}><span>{w.vatOn(String(r.rate), money(r.base))}</span><span>{money(r.vat)}</span></div>)}
          {d.irpf > 0 && <div><span>{w.irpf(String(d.irpf))}</span><span>−{money(t.irpf)}</span></div>}
          <div className="big"><span>{isInvoice ? w.totalToPay : w.total}</span><span>{money(t.total)}</span></div>
          {received.length > 0 && !cancelled && (
            <>
              {received.map((r, i) => (
                <div key={i} style={{ color: "#15803d" }}>
                  <span>{r.amount < 0 ? w.payKind.refund : w.payKind[r.kind]} · {fmtDate(r.date)}{r.method ? ` · ${w.methods[r.method]}` : ""}</span>
                  <span>{r.amount < 0 ? "+" : "−"}{money(Math.abs(r.amount))}</span>
                </div>
              ))}
              {fullyPaid
                ? <div className="big" style={{ color: "#15803d" }}><span>{w.paidInFull}</span><span>100 %</span></div>
                : <div className="big"><span>{isInvoice ? w.balanceDue : w.balanceAfterDeposit}</span><span>{money(left)}</span></div>}
            </>
          )}
        </div>

        {isInvoice && fullyPaid && !cancelled ? (
          <div className="box" style={{ marginTop: "1.5rem", borderColor: "#15803d" }}>
            <div className="lbl" style={{ color: "#15803d", fontSize: "1.1em" }}>{w.paidInFull}</div>
            <div>{w.paidInFullNote}{received.at(-1) ? ` · ${fmtDate(received.at(-1)!.date)}` : ""}</div>
          </div>
        ) : isInvoice ? (
          <div className="box" style={{ marginTop: "1.5rem" }}>
            <div className="lbl">{w.payment}</div>
            {s.iban && <div>{w.bankTransferTo} <strong>{s.iban}</strong></div>}
            {s.bizum && <div>{w.bizumTo} <strong>{s.bizum}</strong></div>}
            {!s.iban && !s.bizum && <div>{w.bankTransfer}</div>}
            <div style={{ fontSize: ".9em" }}>{w.payRef(d.number)} {w.dueDate}: {fmtDate(d.dueDate)}.</div>
          </div>
        ) : (
          <>
          {dep > 0 && paid < dep - 0.004 && (
            <div className="box" style={{ marginTop: "1.5rem", borderColor: "var(--paper-ink, #0a2342)" }}>
              <div className="row between" style={{ alignItems: "flex-end" }}>
                <div><div className="lbl">{w.depositLabel}</div><strong style={{ fontSize: "1.1em" }}>{depPct != null ? `${numL(L, depPct)} %` : ""}</strong></div>
                <strong style={{ fontSize: "1.4em" }}>{money(dep - paid)}</strong>
              </div>
              <div style={{ fontSize: ".9em", marginTop: ".3rem" }}>{w.depositHow}</div>
              {s.iban && <div>{w.bankTransferTo} <strong>{s.iban}</strong></div>}
              {s.bizum && <div>{w.bizumTo} <strong>{s.bizum}</strong></div>}
            </div>
          )}
          <div className="row" style={{ gap: "1.5rem", marginTop: "1.5rem", alignItems: "flex-end", flexWrap: "wrap" }}>
            <div className="grow" style={{ minWidth: 200, fontSize: ".85em" }}>
              {w.validity(validDaysOf(d))}
            </div>
            <div style={{ width: 260 }}>
              <div className="sign" />
              <div className="lbl" style={{ marginTop: ".3rem" }}>{w.acceptedBy}</div>
            </div>
          </div>
          </>
        )}

        {notesText(d, L).trim() && <p style={{ whiteSpace: "pre-line", marginTop: "1rem", fontSize: ".9em" }}>{notesText(d, L)}</p>}
        {s.footer && <p style={{ marginTop: "1rem", fontSize: ".75em", color: "#666", whiteSpace: "pre-line" }}>{s.footer}</p>}
        <div className="services">{w.services}</div>
      </div>
    </div>
  );
}
