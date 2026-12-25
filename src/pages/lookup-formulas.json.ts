// The formulas for the search in the header (src/lib/formulalist.ts): a file of its own, so that the first answers do not wait for it.
import type { APIRoute } from 'astro';
import { formulaEntries } from '../lib/formulalist';
import { FORMULA_LIST } from '../lib/formulapages';

export const GET: APIRoute = () => new Response(JSON.stringify(formulaEntries(FORMULA_LIST)), { headers: { 'Content-Type': 'application/json' } });
