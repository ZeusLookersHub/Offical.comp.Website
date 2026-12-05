import { useEffect, useState } from 'react';
import fallbackRows from '../data/promptShelfFallback.json';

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
}
export interface ShelfItem { id: string; title: Text; description: Text; prompt: Text; image?: string }
export interface ShelfCategory { id: string; title: Text; short: Text; description: Text; items: ShelfItem[] }

const both = (v: string): Text => ({ en: v, ar: v });
export function groupShelf(rows: ShelfRow[]): ShelfCategory[] {
  const map = new Map<string, ShelfCategory & { order: number }>();
  for (const r of [...rows].sort((a, b) => a.category_order - b.category_order || a.sort_order - b.sort_order)) {
    let c = map.get(r.category_slug);
    if (!c) { c = { id: r.category_slug, order: r.category_order, title: both(r.category_name), short: both(r.short_name || r.category_name), description: both(r.category_name), items: [] }; map.set(r.category_slug, c); }
    if (c.items.length < 5) c.items.push({ id: r.id, title: both(r.title.replace(/: Core concept$/, '')), description: both([r.subcategory, (r.tools || []).slice(0, 2).join(', ')].filter(Boolean).join(' / ')), prompt: both(r.prompt), image: r.image_url || undefined });
  }
  return [...map.values()].sort((a, b) => a.order - b.order);
}
const valid = (x: unknown): x is ShelfRow[] => Array.isArray(x) && x.length > 0 && x.every(r => r && typeof r.id === 'string' && typeof r.category_slug === 'string' && typeof r.prompt === 'string' && typeof r.title === 'string');
export const fallbackShelf = groupShelf(fallbackRows as ShelfRow[]);

export async function fetchShelf(signal?: AbortSignal): Promise<ShelfCategory[] | null> {
  const query = 'select=id,category_slug,category_name,short_name,category_order,sort_order,title,subcategory,prompt,tags,tools,format,image_url,is_new&is_active=eq.true&order=category_order,sort_order';
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 5000);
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
