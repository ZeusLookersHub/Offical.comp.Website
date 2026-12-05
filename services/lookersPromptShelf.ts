import { useEffect, useState } from 'react';
import fallbackRows from '../data/promptShelfFallback.json';
import { categoryAr, subcategoryAr, variantAr } from '../data/promptShelfAr';

// The header prompt shelf reads table public.lookers_prompt_shelf from Supabase (public read, RLS).
// If the table is missing, empty, slow or offline, the bundled JSON below is used so the page always renders.
const env = (import.meta as any).env || {};
const url: string = env.VITE_PROMPT_SHELF_SUPABASE_URL || 'https://jkjpnugdgjqfwwtfhvcs.supabase.co';
// Public (publishable) key only; safe in the client. Row Level Security allows read-only access.
const publishableKey: string = env.VITE_PROMPT_SHELF_SUPABASE_KEY || 'sb_publishable_FpTBMa8X4t60dzXIjCuyZQ_iHlAmx6_';

type Text = { en: string; ar: string };
export interface ShelfRow {
  id: string; category_slug: string; category_name: string; short_name?: string; category_order: number; sort_order: number;
  title: string; subcategory: string; prompt: string; tags: string[]; tools: string[]; format?: string;
  image_url?: string | null; is_new?: boolean;
  negative_prompt?: string | null; title_ar?: string | null; subcategory_ar?: string | null; image_credit?: string | null; image_license?: string | null; image_source_url?: string | null;
}
export interface ShelfItem { id: string; title: Text; description: Text; prompt: Text; image?: string; subcategory: string; subcategoryAr?: string; tags: string[]; tools: string[]; negative?: string; credit?: string; license?: string; source?: string; category: string }
export interface ShelfCategory { id: string; title: Text; short: Text; description: Text; items: ShelfItem[] }

const both = (v: string): Text => ({ en: v, ar: v });
const arTitle = (title: string) => { const [sub, variant] = title.split(': '); return `${subcategoryAr[sub] || sub}${variant ? ': ' + (variantAr[variant] || variant) : ''}`; };
export function groupShelf(rows: ShelfRow[]): ShelfCategory[] {
  const map = new Map<string, ShelfCategory & { order: number }>();
  for (const r of [...rows].sort((a, b) => a.category_order - b.category_order || a.sort_order - b.sort_order)) {
    let c = map.get(r.category_slug);
    if (!c) { c = { id: r.category_slug, order: r.category_order, title: { en: r.category_name, ar: categoryAr[r.category_slug]?.name || r.category_name }, short: { en: r.short_name || r.category_name, ar: categoryAr[r.category_slug]?.short || r.short_name || r.category_name }, description: { en: r.category_name, ar: categoryAr[r.category_slug]?.name || r.category_name }, items: [] }; map.set(r.category_slug, c); }
    c.items.push({ id: r.id, title: { en: r.title, ar: r.title_ar || arTitle(r.title) }, subcategoryAr: r.subcategory_ar || subcategoryAr[r.subcategory] || r.subcategory, description: both([r.subcategory, (r.tools || []).slice(0, 2).join(', ')].filter(Boolean).join(' / ')), prompt: both(r.prompt), image: r.image_url || undefined, subcategory: r.subcategory || '', tags: r.tags || [], tools: r.tools || [], negative: r.negative_prompt || undefined, credit: r.image_credit || undefined, license: r.image_license || undefined, source: r.image_source_url || undefined, category: r.category_slug });
  }
  return [...map.values()].sort((a, b) => a.order - b.order);
}
const valid = (x: unknown): x is ShelfRow[] => Array.isArray(x) && x.length > 0 && x.every(r => r && typeof r.id === 'string' && typeof r.category_slug === 'string' && typeof r.prompt === 'string' && typeof r.title === 'string');
export const fallbackShelf = groupShelf(fallbackRows as ShelfRow[]);

export async function fetchShelf(signal?: AbortSignal): Promise<ShelfCategory[] | null> {
  const query = 'select=id,category_slug,category_name,short_name,category_order,sort_order,title,subcategory,prompt,tags,tools,format,image_url,is_new,negative_prompt,title_ar,subcategory_ar,image_credit,image_license,image_source_url&is_active=eq.true&order=category_order,sort_order';
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  signal?.addEventListener('abort', () => ctl.abort());
  try {
    const res = await fetch(`${url}/rest/v1/lookers_prompt_shelf?${query}`, { headers: { apikey: publishableKey }, signal: ctl.signal });
    if (!res.ok) return null;
    const json = await res.json();
    return valid(json) ? groupShelf(json) : null;
  } catch { return null; } finally { clearTimeout(timer); }
}
export function usePromptShelf(): ShelfCategory[] {
  const [shelf, setShelf] = useState<ShelfCategory[]>(fallbackShelf);
  useEffect(() => { const ctl = new AbortController(); fetchShelf(ctl.signal).then(r => { if (r && !ctl.signal.aborted) setShelf(r); }); return () => ctl.abort(); }, []);
  return shelf;
}
