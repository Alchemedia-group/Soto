"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { clientName, moveLooseNotes, updateAgenda, useStore } from "@/lib/store";
import { reminderContent, remindAt, upcomingReminders } from "@/lib/agenda";
import { nativeBridge, showWebNotification } from "@/lib/notify";

type Due = { key: string; id: string; title: string; text: string };

const FIRED = "soto:agenda:fired";
const getFired = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(FIRED) ?? "{}"); } catch { return {}; } };
const setFired = (f: Record<string, number>) => {
  try {
    const cut = Date.now() - 3 * 86400000; // forget old ones
    localStorage.setItem(FIRED, JSON.stringify(Object.fromEntries(Object.entries(f).filter(([, t]) => t > cut))));
  } catch {}
};

/** Keeps reminders working: hands the upcoming ones to the Android app (which schedules phone alarms) and,
 *  while the app is open, shows the ones that are due as a banner (and a browser notification on a computer). */
export function ReminderEngine() {
  const { ready, agenda, clients } = useStore();
  const [due, setDue] = useState<Due[]>([]);

  // Loose agenda notes (no date) belong in the "Notas rápidas" notebook.
  useEffect(() => { if (ready) moveLooseNotes(); }, [ready, agenda]);

  // 1) Android app: give it the whole upcoming list whenever the agenda changes (it replaces its alarms).
  useEffect(() => {
    if (!ready) return;
    const n = nativeBridge();
    if (!n?.setReminders) return;
    const name = (id: string) => clients.find((c) => c.id === id)?.name;
    const t = setTimeout(() => { try { n.setReminders!(JSON.stringify(upcomingReminders(agenda, name))); } catch {} }, 400);
    return () => clearTimeout(t);
  }, [ready, agenda, clients]);

  // 2) While open: show what is due now (and what was missed in the last 24 h) once.
  useEffect(() => {
    if (!ready) return;
    const tick = () => {
      const now = Date.now();
      const fired = getFired();
      const fresh: Due[] = [];
      for (const a of agenda) {
        const at = remindAt(a);
        if (at == null || at > now || at < now - 24 * 3600000) continue;
        const key = `${a.id}:${at}`;
        if (fired[key]) continue;
        fired[key] = now;
        const c = reminderContent(a, a.clientId ? clientName(clients, a.clientId) : undefined);
        fresh.push({ key, id: a.id, ...c });
        showWebNotification(c.title, c.text, key);
      }
      if (fresh.length) { setFired(fired); setDue((d) => [...d, ...fresh]); }
    };
    tick();
    const iv = setInterval(tick, 15000);
    const vis = () => { if (document.visibilityState === "visible") tick(); };
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(iv); window.removeEventListener("focus", tick); document.removeEventListener("visibilitychange", vis); };
  }, [ready, agenda, clients]);

  if (!due.length) return null;
  const close = (key: string) => setDue((d) => d.filter((x) => x.key !== key));
  return (
    <div className="notices" role="alert" aria-live="assertive" style={{ top: "auto", bottom: "5.5rem" }}>
      {due.map((d) => (
        <div key={d.key} className="notice" style={{ borderColor: "var(--warn)" }}>
          <span><strong>🔔 {d.title}</strong>{d.text && <span className="muted" style={{ display: "block", fontWeight: 400, fontSize: ".85rem" }}>{d.text}</span>}</span>
          <Link className="btn sm" href="/agenda" onClick={() => close(d.key)}>Ver</Link>
          <button className="btn sm" onClick={() => { updateAgenda(d.id, { done: true }); close(d.key); }}>Hecho</button>
          <button className="btn sm" aria-label="Cerrar aviso" onClick={() => close(d.key)}>×</button>
        </div>
      ))}
    </div>
  );
}
