// What the formula finder searches, and the texts that it copies: a static file that the page loads after its first paint.
import type { APIRoute } from 'astro';
import { FORMULA_LIST } from '../lib/formulapages';
import { rowOf } from '../lib/formulalist';
import { TOOLS } from '../data/tools';

export const GET: APIRoute = ({ site, url }) => {
  const home = new URL(import.meta.env.BASE_URL.replace(/\/?$/, '/'), site ?? url).href;
  return new Response(JSON.stringify(FORMULA_LIST.map((f) => rowOf(f, TOOLS.find((t) => t.page === f.page && t.id === f.tool?.id)?.words ?? '', home))), { headers: { 'Content-Type': 'application/json' } });
};
