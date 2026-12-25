// What a link to a page shows when somebody shares it, and what a search engine reads about it: a description that fits, a
// picture, and the place of the page in the site. The pictures are in public/share (scripts/share-pictures.mjs makes them).
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import { summary } from './lib/describe';
import { PHASES, route, toSlug } from './data/zones.mjs';

const NAME = 'REF·DB', WHAT = 'Solid rocket motor and mechanical design reference';

export const onRequest = defineRouteMiddleware((context) => {
  const r = context.locals.starlightRoute, base = import.meta.env.BASE_URL, slug = toSlug(context.url.pathname, base);
  const abs = (path: string) => new URL(`${base.replace(/\/$/, '')}/${path}`, context.site ?? context.url).href;
  const zone = route().find((z) => z.slug !== null && z.slug === slug), phase = zone && slug ? PHASES.find((p) => p.k === zone.phase) : undefined;
  const title = slug === '' ? `${NAME}: ${WHAT.toLowerCase()}` : r.entry.data.title, about = summary(r.entry.data.description ?? WHAT);
  const picture = abs(`share/${phase?.k ?? 'site'}.png`), alt = phase ? `${NAME}. ${phase.sub}: section of a solid rocket motor` : `${NAME}: section of a solid rocket motor with the names of its parts`;

  const meta = (key: 'name' | 'property', name: string, content: string) => {
    const old = r.head.find((h) => h.tag === 'meta' && h.attrs?.[key] === name);
    if (old) old.attrs!.content = content; else r.head.push({ tag: 'meta', attrs: { [key]: name, content }, content: '' });
  };
  meta('name', 'description', about); meta('property', 'og:description', about); meta('property', 'og:title', title);
  if (slug === '') meta('property', 'og:type', 'website');
  meta('property', 'og:image', picture); meta('property', 'og:image:width', '1200'); meta('property', 'og:image:height', '630'); meta('property', 'og:image:alt', alt);

  const site = { '@type': 'WebSite', '@id': abs('#site'), name: NAME, alternateName: WHAT, url: abs(''), inLanguage: 'en-GB' };
  const graph: object[] = [site];
  if (phase && zone) {
    const crumbs = [{ name: NAME, item: abs('') }, { name: phase.sub, item: abs(`start/site-map/#smap-${phase.k}`) }, { name: zone.label, item: abs(`${slug}/`) }];
    graph.push({ '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, ...c })) });
    graph.push({ '@type': 'TechArticle', headline: title, description: about, url: abs(`${slug}/`), image: picture, inLanguage: 'en-GB', isAccessibleForFree: true, isPartOf: { '@id': site['@id'] }, ...(r.lastUpdated ? { dateModified: r.lastUpdated.toISOString().slice(0, 10) } : {}) });
  }
  // no "<" can close the script early
  r.head.push({ tag: 'script', attrs: { type: 'application/ld+json' }, content: JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c') });
});
