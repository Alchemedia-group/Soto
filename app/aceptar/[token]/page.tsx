"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase, syncEnabled } from "@/lib/supabase";
import { addDays, totals, validDaysOf } from "@/lib/format";
import { dateL, dateTimeL, langOf, lineText, moneyL, notesText, numL, words, type Lang } from "@/lib/i18n";
import type { Deposit, Line, Payment } from "@/lib/types";
import { depositAmount, depositPct, paidOf } from "@/lib/payments";
import { Logo } from "@/components/Logo";

type Quote = {
  number: string; date: string; valid_days?: number | null; status: string; lines: Omit<Line, "id">[]; irpf: number; notes: string; notes_tr?: Partial<Record<Lang, string>> | null; lang?: string; client_name: string | null;
  deposit?: Deposit | null; payments?: Payment[] | null;
  response: null | { decision: "accepted" | "rejected"; name: string; comment: string; at: string };
  company: { name?: string; nif?: string; address?: string; phone?: string; email?: string; iban?: string; bizum?: string };
};

/** Public page (no login): the client reads the quote and accepts or rejects it. */
export default function Aceptar() {
  const { token } = useParams<{ token: string }>();
  const [q, setQ] = useState<Quote | null | undefined>(undefined); // undefined = loading, null = invalid link
  const [name, setName] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = async () => {
    if (!supabase) return setQ(null);
    const { data, error } = await supabase.rpc("get_quote_for_client", { p_token: token });
    setQ(error ? null : (data as Quote | null));
  };
  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [token]);

  async function answer(decision: "accepted" | "rejected") {
    if (decision === "accepted" && !name.trim()) { setMsg(words(langOf(q?.lang)).nameRequired); return; }
    setBusy(true); setMsg("");
    const { data, error } = await supabase!.rpc("respond_to_quote", { p_token: token, p_decision: decision, p_name: name, p_comment: comment });
    setBusy(false);
    const w0 = words(langOf(q?.lang));
    if (error || !data) { setMsg(w0.sendFailed); return; }
    if (!data.ok && data.error === "already") setMsg(w0.alreadyAnswered);
    await load();
  }

  const wrap = (c: React.ReactNode) => <div style={{ maxWidth: 760, margin: "0 auto", padding: "1rem 1rem 3rem" }} className="stack">{c}</div>;
  if (!syncEnabled) return wrap(<div className="card empty">Esta página no está disponible.</div>);
  if (q === undefined) return wrap(<div className="empty">Cargando…</div>);
  if (q === null)
    return wrap(
      <div className="card empty stack">
        <div><strong>Este enlace no es válido o ya no está activo.</strong><div>Pide a la empresa que te envíe uno nuevo.</div></div>
        <div lang="en"><strong>This link is not valid or is no longer active.</strong><div>Please ask the company to send you a new one.</div></div>
        <div lang="de"><strong>Dieser Link ist ungültig oder nicht mehr aktiv.</strong><div>Bitte bitten Sie das Unternehmen, Ihnen einen neuen zu senden.</div></div>
        <div lang="fr"><strong>Ce lien n'est pas valide ou n'est plus actif.</strong><div>Veuillez demander à l'entreprise de vous en envoyer un nouveau.</div></div>
      </div>,
    );

  const L = langOf(q.lang); // the language the company chose for this quote
  const w = words(L);
  const money = (n: number) => moneyL(L, n);
  const t = totals({ lines: q.lines.map((l, i) => ({ ...l, id: String(i) })), irpf: q.irpf });
  const co = q.company ?? {};
  const pseudo = { type: "quote" as const, lines: q.lines.map((l, i) => ({ ...l, id: String(i) })), irpf: q.irpf, deposit: q.deposit ?? undefined, payments: q.payments ?? undefined, status: "sent" as const };
  const dep = depositAmount(pseudo as never), depPct = depositPct(pseudo as never), paidSoFar = paidOf(pseudo as never);
  const answered = q.status === "accepted" || q.status === "rejected";
  const accepted = q.status === "accepted";

  return wrap(
    <div lang={L} className="stack">
      <div className="row between wrap" style={{ alignItems: "flex-start" }}>
        <Logo width={200} alt={co.name ?? "Soto"} />
        <div className="right muted" style={{ fontSize: ".85rem" }}>
          <strong style={{ color: "var(--text)" }}>{co.name}</strong>
          {[co.nif && `NIF ${co.nif}`, ...(co.address ?? "").split("\n"), co.phone, co.email].filter(Boolean).map((l, i) => <div key={i}>{l}</div>)}
        </div>
      </div>

      <div>
        <h1>{w.quote} {q.number}</h1>
        <div className="muted">{q.client_name ? `${w.customerFor} ${q.client_name} · ` : ""}{dateL(L, q.date)} · {w.validUntil.toLowerCase()} {dateL(L, addDays(q.date, validDaysOf({ validDays: q.valid_days ?? undefined })))}</div>
      </div>

      <div className="card">
        <h2>{w.items}</h2>
        <div className="list">
          {q.lines.filter((l) => l.description || l.price).map((l, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: "1rem", padding: ".7rem 0" }}>
              <div style={{ minWidth: 0 }}>
                <div>{lineText(l, L)}</div>
                <div className="muted" style={{ fontSize: ".85rem" }}>{numL(L, l.qty)} × {money(l.price)} · {w.vat} {l.vat}%</div>
              </div>
              <strong style={{ whiteSpace: "nowrap" }}>{money(l.qty * l.price)}</strong>
            </div>
          ))}
        </div>
        <div className="totals" style={{ marginTop: ".5rem" }}>
          <div><span className="muted">{w.subtotal}</span><span>{money(t.base)}</span></div>
          {t.byRate.map((r) => <div key={r.rate}><span className="muted">{w.vat} {r.rate}%</span><span>{money(r.vat)}</span></div>)}
          {q.irpf > 0 && <div><span className="muted">{w.irpf(String(q.irpf))}</span><span>−{money(t.irpf)}</span></div>}
          <div className="big"><span>{w.total.charAt(0) + w.total.slice(1).toLowerCase()}</span><span>{money(t.total)}</span></div>
        </div>
      </div>
      {dep > 0 && (
        <div className="card stack" style={{ borderColor: "var(--brand)" }}>
          <div className="row between wrap" style={{ alignItems: "flex-end" }}>
            <div><div className="muted" style={{ fontSize: ".8rem", textTransform: "uppercase", letterSpacing: ".05em", fontWeight: 700 }}>{w.depositLabel}</div>
              <strong>{depPct != null ? `${numL(L, depPct)} %` : ""}</strong></div>
            <strong style={{ fontSize: "1.4rem" }}>{money(Math.max(0, dep - paidSoFar))}</strong>
          </div>
          <div className="muted" style={{ fontSize: ".9rem" }}>{w.depositHow}</div>
          {paidSoFar > 0 && <div style={{ color: "var(--ok)" }}>{w.payKind.deposit}: {money(paidSoFar)}</div>}
          {(co.iban || co.bizum) && paidSoFar < dep && (
            <div>{co.iban && <div>{w.bankTransferTo} <strong>{co.iban}</strong></div>}{co.bizum && <div>{w.bizumTo} <strong>{co.bizum}</strong></div>}</div>
          )}
        </div>
      )}
      {notesText({ notes: q.notes, notesTr: q.notes_tr ?? undefined }, L).trim() && <div className="card" style={{ whiteSpace: "pre-line" }}>{notesText({ notes: q.notes, notesTr: q.notes_tr ?? undefined }, L)}</div>}

      {answered ? (
        <div className="card" style={{ borderColor: accepted ? "var(--ok)" : "var(--danger)" }} role="status">
          <h2>{accepted ? w.acceptedTitle : w.rejectedTitle}</h2>
          <div>{q.response ? `${q.response.name ? q.response.name + " · " : ""}${dateTimeL(L, q.response.at)}` : ""}</div>
          <div className="muted">{accepted ? w.thanksAccepted(co.name ?? w.noCompany) : w.thanksRejected(co.name ?? w.noCompany)}</div>
        </div>
      ) : (
        <div className="card stack">
          <h2>{w.decide}</h2>
          <div><label htmlFor="nm">{w.yourName}</label><input id="nm" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><label htmlFor="cm">{w.comment}</label><textarea id="cm" value={comment} onChange={(e) => setComment(e.target.value)} placeholder={w.commentPlaceholder} /></div>
          <div className="muted" style={{ fontSize: ".85rem" }}>{w.terms}</div>
          {msg && <div role="alert" style={{ color: "var(--danger)" }}>{msg}</div>}
          <div className="row wrap">
            <button className="btn primary" disabled={busy} onClick={() => answer("accepted")}>{w.acceptBtn}</button>
            <button className="btn" disabled={busy} onClick={() => answer("rejected")}>{w.rejectBtn}</button>
          </div>
        </div>
      )}
      {answered && msg && <div className="muted">{msg}</div>}
    </div>,
  );
}
