"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { applyCatalogPriceToLines, clientName, useStore } from "@/lib/store";
import { openLinesToUpdate } from "@/lib/catalog";
import { docNumber, money } from "@/lib/format";
import { STATUS_LABEL, type CatalogItem } from "@/lib/types";

/**
 * Shown while editing a catalog item: lists the open documents (drafts, unanswered quotes) whose line for this
 * item still has an older price, and applies the current price to the ones you tick.
 */
export function ApplyPrice({ item }: { item: CatalogItem }) {
  const { docs, clients } = useStore();
  const rows = useMemo(() => openLinesToUpdate(item, docs), [item, docs]);
  const [open, setOpen] = useState(false);
  const [skip, setSkip] = useState<Set<string>>(new Set()); // unticked rows
  const [done, setDone] = useState("");
  const key = (r: { doc: { id: string }; line: { id: string } }) => `${r.doc.id}:${r.line.id}`;
  const chosen = rows.filter((r) => !skip.has(key(r)));

  function apply() {
    const n = applyCatalogPriceToLines(item, chosen.map((r) => ({ docId: r.doc.id, lineId: r.line.id })));
    const nd = new Set(chosen.map((r) => r.doc.id)).size;
    setDone(`Precio actualizado en ${n} ${n === 1 ? "línea" : "líneas"} de ${nd} ${nd === 1 ? "documento" : "documentos"}.`);
    setOpen(false);
    setSkip(new Set());
  }

  if (!rows.length)
    return (
      <div className="muted" style={{ fontSize: ".85rem" }} role="status">
        {done || "Ningún presupuesto sin responder ni borrador usa un precio distinto de este."}
      </div>
    );

  return (
    <div className="note stack" style={{ gap: ".6rem" }}>
      {done && <div role="status">{done}</div>}
      <div>
        <strong>{rows.length} {rows.length === 1 ? "línea" : "líneas"} en documentos abiertos con otro precio.</strong>
        <div className="muted" style={{ fontSize: ".85rem" }}>Borradores y presupuestos enviados sin respuesta. Las facturas emitidas y los presupuestos ya respondidos no se tocan.</div>
      </div>
      {!open ? (
        <div><button className="btn sm" onClick={() => setOpen(true)}>Revisar y aplicar el precio actual</button></div>
      ) : (
        <>
          <div className="list">
            {rows.map((r) => (
              <label key={key(r)} className="item" style={{ display: "flex", gap: ".6rem", alignItems: "flex-start", color: "var(--text)", fontSize: ".95rem", cursor: "pointer" }}>
                <input type="checkbox" style={{ width: 22, minHeight: 22, marginTop: 2 }} checked={!skip.has(key(r))}
                  onChange={() => setSkip((s) => { const n = new Set(s); n.has(key(r)) ? n.delete(key(r)) : n.add(key(r)); return n; })} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <strong>{docNumber(r.doc)}</strong> · {clientName(clients, r.doc.clientId)} <span className="badge">{STATUS_LABEL[r.doc.status]}</span>
                  <span className="muted" style={{ display: "block", fontSize: ".85rem" }}>
                    {r.line.qty} × {money(r.line.price)}{r.line.vat !== item.vat ? ` (IVA ${r.line.vat}%)` : ""} → <strong style={{ color: "var(--text)" }}>{money(item.price)}</strong>{r.line.vat !== item.vat ? ` (IVA ${item.vat}%)` : ""}
                    {r.doc.shareToken && r.doc.status === "sent" ? " · el cliente tiene el enlace y verá el cambio" : ""}
                  </span>
                </span>
                <Link href={`/documentos/${r.doc.id}`} className="btn sm" style={{ flex: "none" }} onClick={(e) => e.stopPropagation()}>Ver</Link>
              </label>
            ))}
          </div>
          <div className="row wrap">
            <button className="btn primary sm" disabled={!chosen.length} onClick={apply}>Aplicar a {chosen.length} {chosen.length === 1 ? "línea" : "líneas"}</button>
            <button className="btn sm" onClick={() => setOpen(false)}>Cancelar</button>
          </div>
        </>
      )}
    </div>
  );
}
