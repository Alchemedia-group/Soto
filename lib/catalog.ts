import { norm } from "./format";
import type { CatalogItem, Doc, Line } from "./types";

/** Suggestions for what the user is typing: prefix matches first, then contains; most-used first. */
export function searchCatalog(items: CatalogItem[], q: string, limit = 6): CatalogItem[] {
  const n = norm(q);
  const scored = items
    .map((it) => {
      const name = norm(it.name);
      const words = name.split(/\s+/);
      const rank = !n ? 2 : name.startsWith(n) ? 0 : words.some((w) => w.startsWith(n)) ? 1 : name.includes(n) ? 2 : 9;
      return { it, rank };
    })
    .filter((x) => x.rank < 9);
  scored.sort((a, b) => a.rank - b.rank || b.it.uses - a.it.uses || a.it.name.localeCompare(b.it.name, "es"));
  return scored.slice(0, limit).map((x) => x.it);
}

/**
 * "Open" documents are the ones a price change may still reasonably reach: any draft, and quotes that were sent
 * but not answered yet. Issued invoices, accepted/rejected quotes and cancelled documents are never touched.
 */
export const isOpenDoc = (d: Doc) => d.status === "draft" || (d.type === "quote" && d.status === "sent");

export type PriceMismatch = { doc: Doc; line: Line };

/** Lines in open documents that are this catalog item (same name) but carry a different price or IVA. */
export function openLinesToUpdate(item: CatalogItem, docs: Doc[]): PriceMismatch[] {
  const n = norm(item.name);
  if (!n) return [];
  const out: PriceMismatch[] = [];
  for (const doc of docs) {
    if (!isOpenDoc(doc)) continue;
    for (const line of doc.lines) if (norm(line.description) === n && (line.price !== item.price || line.vat !== item.vat)) out.push({ doc, line });
  }
  return out;
}
