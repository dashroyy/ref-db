// What the search answers directly: a static file (/lookup.json) that the search box fetches when it opens.
import { getCollection } from 'astro:content';
import { lookupData } from '../lib/lookupdata';

export async function GET() {
  const pages = new Map((await getCollection('docs')).map((d) => [d.id, d.data]));
  return new Response(JSON.stringify(lookupData(pages)), { headers: { 'Content-Type': 'application/json' } });
}
