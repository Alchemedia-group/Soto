import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/* Translates the Spanish texts of a quote / invoice with DeepL, on the server (the key never reaches the browser).
   Only the signed-in owner can call it, so nobody else can spend the monthly quota. Needs DEEPL_API_KEY (Vercel setting). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TARGET = { en: "EN-GB", de: "DE", fr: "FR" } as const;
const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  // 1) only the owner
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !anon || !token) return json({ error: "auth" }, 401);
  const { data, error } = await createClient(url, anon).auth.getUser(token);
  if (error || !data.user) return json({ error: "auth" }, 401);

  // 2) the key
  const key = process.env.DEEPL_API_KEY;
  if (!key) return json({ error: "not_configured" }, 501);

  // 3) the request
  let body: { target?: string; texts?: unknown };
  try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const target = TARGET[body.target as keyof typeof TARGET];
  const texts = Array.isArray(body.texts) ? body.texts : null;
  if (!target || !texts || !texts.length || texts.length > 40 || !texts.every((t) => typeof t === "string" && t.length <= 4000) || texts.join("").length > 12000) return json({ error: "bad_request" }, 400);

  // 4) DeepL (Free keys end in ":fx" and use their own host)
  const endpoint = process.env.DEEPL_API_URL || (key.endsWith(":fx") ? "https://api-free.deepl.com/v2/translate" : "https://api.deepl.com/v2/translate");
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `DeepL-Auth-Key ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ text: texts, source_lang: "ES", target_lang: target, formality: "prefer_more" }),
    });
  } catch { return json({ error: "network" }, 502); }
  if (res.status === 403) return json({ error: "key" }, 502);
  if (res.status === 456) return json({ error: "quota" }, 502);
  if (res.status === 429) return json({ error: "busy" }, 502);
  if (!res.ok) return json({ error: "failed" }, 502);
  const out = (await res.json().catch(() => null)) as { translations?: { text?: string }[] } | null;
  const translations = out?.translations?.map((t) => t.text ?? "");
  if (!translations || translations.length !== texts.length) return json({ error: "failed" }, 502);
  return json({ translations });
}
