import { supabase } from "./supabase";
import type { Lang } from "./i18n";

export type TrError = "not_configured" | "quota" | "auth" | "busy" | "key" | "network" | "failed";
export type TrResult = { ok: true; texts: string[] } | { ok: false; error: TrError };

export const TR_ERROR_TEXT: Record<TrError, string> = {
  not_configured: "La traducción automática todavía no está activada. Escribe la traducción a mano mientras tanto.",
  quota: "Se ha agotado el límite gratuito de traducción de este mes. Escribe la traducción a mano.",
  auth: "Inicia sesión para traducir automáticamente.",
  busy: "El servicio de traducción está ocupado. Vuelve a intentarlo en un momento.",
  key: "La clave de traducción no es válida. Revisa DEEPL_API_KEY en Vercel.",
  network: "No hay conexión para traducir. Se hará cuando vuelva.",
  failed: "No se pudo traducir. Puedes reintentarlo o escribirla a mano.",
};

/** Spanish -> `target` through our own server route (DeepL). Only the text itself is sent. */
export async function translateTexts(target: Exclude<Lang, "es">, texts: string[]): Promise<TrResult> {
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const session = supabase ? (await supabase.auth.getSession()).data.session : null;
    if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
    const res = await fetch("/api/translate", { method: "POST", headers, body: JSON.stringify({ target, texts }) });
    const body = (await res.json().catch(() => ({}))) as { translations?: string[]; error?: string };
    if (res.ok && Array.isArray(body.translations)) return { ok: true, texts: body.translations };
    const e = body.error as TrError | undefined;
    return { ok: false, error: e && e in TR_ERROR_TEXT ? e : "failed" };
  } catch {
    return { ok: false, error: "network" };
  }
}
