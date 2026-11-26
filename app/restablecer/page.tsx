"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { updatePassword } from "@/lib/sync";
import { MIN_PASSWORD } from "@/components/AuthGate";
import { Logo } from "@/components/Logo";

/** Landing page of the password-recovery email: choose a new password, then go straight into the app. */
export default function Restablecer() {
  const [state, setState] = useState<"checking" | "form" | "invalid" | "done">("checking");
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return setState("invalid");
    const bad = /error=|error_code=/.test(window.location.hash + window.location.search);
    const { data: sub } = supabase.auth.onAuthStateChange((ev) => { if (ev === "PASSWORD_RECOVERY") setState("form"); });
    // The link's tokens are read from the address by the client; give it a moment, then decide.
    const t = setTimeout(async () => {
      const { data } = await supabase!.auth.getSession();
      setState((s) => (s === "checking" ? (!bad && data.session ? "form" : "invalid") : s));
    }, 900);
    return () => { sub.subscription.unsubscribe(); clearTimeout(t); };
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    if (pw.length < MIN_PASSWORD) return setMsg(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`);
    if (pw !== again) return setMsg("Las dos contraseñas no coinciden.");
    setBusy(true);
    const err = await updatePassword(pw);
    setBusy(false);
    if (err) return setMsg(err);
    setState("done");
    setTimeout(() => { window.location.href = "/"; }, 1200);
  }

  return (
    <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: "1rem" }}>
      <div className="card stack" style={{ width: "min(420px, 100%)" }}>
        <div style={{ textAlign: "center" }}><Logo width={240} /></div>
        {state === "checking" && <div className="muted">Comprobando el enlace…</div>}
        {state === "invalid" && (
          <>
            <h1>El enlace no es válido</h1>
            <p className="muted" style={{ margin: 0 }}>Ha caducado o ya se usó. Pide uno nuevo desde la pantalla de entrada con “He olvidado mi contraseña”.</p>
            <a className="btn primary" href="/">Ir a entrar</a>
          </>
        )}
        {state === "form" && (
          <form className="stack" onSubmit={save}>
            <h1>Elige una contraseña nueva</h1>
            <div><label htmlFor="n1">Contraseña nueva (mínimo 8 caracteres)</label><input id="n1" type="password" autoComplete="new-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></div>
            <div><label htmlFor="n2">Repítela</label><input id="n2" type="password" autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} /></div>
            {msg && <div role="alert" style={{ color: "var(--danger)" }}>{msg}</div>}
            <button className="btn primary" disabled={busy}>{busy ? "…" : "Guardar contraseña"}</button>
          </form>
        )}
        {state === "done" && <div role="status" style={{ color: "var(--ok)" }}><strong>Contraseña cambiada.</strong> Entrando…</div>}
      </div>
    </div>
  );
}
