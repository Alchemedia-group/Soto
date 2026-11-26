"use client";
import { useEffect, useState } from "react";
import { ownerExists, sendPasswordReset, signIn, signUp } from "@/lib/sync";
import { OWNER_EMAIL } from "@/lib/owner";
import { Logo } from "./Logo";

export const MIN_PASSWORD = 8;

type View = "loading" | "setup" | "login" | "forgot";

/** First run: the owner creates the (only) account. Afterwards: sign in, or recover the password by email. */
export function LoginScreen() {
  const [view, setView] = useState<View>("loading");
  const [offline, setOffline] = useState(false);
  const email = OWNER_EMAIL; // fixed: this app has a single owner account
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  const check = async () => {
    setView("loading");
    const exists = await ownerExists();
    setOffline(exists === null);
    setView(exists === false ? "setup" : "login");
  };
  useEffect(() => { void check(); }, []);

  const say = (m: string, good = false) => { setMsg(m); setOk(good); };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); say("");
    if (view === "login") {
      say(await signIn(email, password));
    } else if (view === "setup") {
      if (password.length < MIN_PASSWORD) say(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`);
      else if (password !== again) say("Las dos contraseñas no coinciden.");
      else {
        const r = await signUp(email, password);
        if (r.error) { say(r.error); if (/ya existe/i.test(r.error)) void check(); }
        else if (r.needsConfirm) say("Cuenta creada. Te hemos enviado un email: ábrelo, pulsa el enlace de confirmación y vuelve aquí para entrar.", true);
      }
    } else if (view === "forgot") {
      const err = await sendPasswordReset(email);
      if (err) say(err); else say(`Te hemos enviado un enlace a ${email} para crear una contraseña nueva. Puede tardar unos minutos; mira también la carpeta de spam.`, true);
    }
    setBusy(false);
  }

  if (view === "loading") return <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center" }} className="muted">Cargando…</div>;

  const title = view === "setup" ? "Crea tu cuenta" : view === "forgot" ? "Recuperar contraseña" : "Entrar";
  return (
    <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: "1rem" }}>
      <form className="card stack" style={{ width: "min(420px, 100%)" }} onSubmit={submit}>
        <div style={{ textAlign: "center" }}><Logo width={240} /></div>
        <div>
          <h1>{title}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {view === "setup" && "Es la primera vez que se abre la app. Esta será la cuenta principal del propietario y la única que puede entrar. Si algún día pierdes la contraseña, la recuperarás desde este email, así que asegúrate de poder abrirlo."}
            {view === "login" && "Con esta cuenta verás los mismos datos en el móvil y en el ordenador."}
            {view === "forgot" && "Te enviaremos un enlace al email de la cuenta para elegir una contraseña nueva."}
          </p>
          {offline && view === "login" && <p className="muted" style={{ margin: ".4rem 0 0" }}>No se pudo comprobar la conexión. <button type="button" className="btn sm" onClick={() => void check()}>Reintentar</button></p>}
        </div>
        <div><label htmlFor="em">Email de la cuenta</label><input id="em" type="email" autoComplete="email" readOnly value={email} style={{ opacity: 0.85 }} /></div>
        {view !== "forgot" && (
          <div><label htmlFor="pw">{view === "setup" ? "Contraseña (mínimo 8 caracteres)" : "Contraseña"}</label>
            <input id="pw" type="password" autoComplete={view === "login" ? "current-password" : "new-password"} minLength={view === "setup" ? MIN_PASSWORD : undefined} required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        )}
        {view === "setup" && <div><label htmlFor="pw2">Repite la contraseña</label><input id="pw2" type="password" autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} /></div>}
        {msg && <div role="alert" style={{ color: ok ? "var(--ok)" : "var(--danger)" }}>{msg}</div>}
        <button className="btn primary" disabled={busy}>{busy ? "…" : view === "setup" ? "Crear cuenta de propietario" : view === "forgot" ? "Enviar enlace" : "Entrar"}</button>
        {view === "login" && <button type="button" className="btn" onClick={() => { setView("forgot"); say(""); }}>He olvidado mi contraseña</button>}
        {view === "forgot" && <button type="button" className="btn" onClick={() => { setView("login"); say(""); }}>Volver a entrar</button>}
      </form>
    </div>
  );
}
