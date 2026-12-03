import { getState, updateDoc } from "./store";
import { langOf, type Lang } from "./i18n";
import { translateTexts, type TrError } from "./translate";

/* Fills in the translations of a document by itself. You write once, in Spanish; the other language is made
   automatically and can be corrected. A translation you typed yourself is never overwritten. */

const inflight = new Map<string, Promise<TrError | null>>();

type Tr = Partial<Record<Lang, string>>;
/** A translation is missing, or it was made by the machine from a Spanish text that has changed since. */
const stale = (text: string, tr: Tr | undefined, src: Tr | undefined, L: Lang) => {
  if (!text.trim()) return false;
  const cur = tr?.[L]?.trim();
  return !cur || (src?.[L] !== undefined && src[L] !== text);
};

export function pendingCount(doc: { lang?: Lang; lines: { description: string; tr?: Tr; trSrc?: Tr }[]; notes: string; notesTr?: Tr; notesTrSrc?: Tr }): number {
  const L = langOf(doc.lang);
  if (L === "es") return 0;
  return doc.lines.filter((l) => stale(l.description, l.tr, l.trSrc, L)).length + (stale(doc.notes, doc.notesTr, doc.notesTrSrc, L) ? 1 : 0);
}

/** Translate whatever is missing or out of date. Returns null when fine (or nothing to do), else why it could not. */
export function ensureTranslations(docId: string): Promise<TrError | null> {
  const running = inflight.get(docId);
  if (running) return running;
  const job = run(docId).finally(() => inflight.delete(docId));
  inflight.set(docId, job);
  return job;
}

async function run(docId: string): Promise<TrError | null> {
  const doc = getState().docs.find((d) => d.id === docId);
  if (!doc) return null;
  const L = langOf(doc.lang);
  if (L === "es") return null;
  const lineIdx = doc.lines.map((l, i) => (stale(l.description, l.tr, l.trSrc, L) ? i : -1)).filter((i) => i >= 0);
  const notesToo = stale(doc.notes, doc.notesTr, doc.notesTrSrc, L);
  const sources = [...lineIdx.map((i) => doc.lines[i].description), ...(notesToo ? [doc.notes] : [])];
  if (!sources.length) return null;

  const r = await translateTexts(L, sources);
  if (!r.ok) return r.error;

  // The person may have kept typing while we waited: only write results whose Spanish text is still the same.
  const fresh = getState().docs.find((d) => d.id === docId);
  if (!fresh) return null;
  const lines = fresh.lines.map((l) => {
    const k = lineIdx.findIndex((i) => doc.lines[i].id === l.id);
    const text = r.texts[k]?.trim();
    if (k < 0 || !text || l.description !== sources[k]) return l;
    return { ...l, tr: { ...(l.tr ?? {}), [L]: text }, trSrc: { ...(l.trSrc ?? {}), [L]: l.description } };
  });
  const patch: Parameters<typeof updateDoc>[1] = { lines };
  const nt = notesToo ? r.texts[lineIdx.length]?.trim() : "";
  if (nt && fresh.notes === doc.notes) {
    patch.notesTr = { ...(fresh.notesTr ?? {}), [L]: nt };
    patch.notesTrSrc = { ...(fresh.notesTrSrc ?? {}), [L]: fresh.notes };
  }
  updateDoc(docId, patch);
  return null;
}
