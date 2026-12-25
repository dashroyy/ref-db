// @ts-check
import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import formulas from './src/lib/rehype-formulas.mjs';
import { PHASES, BRIEFING, route } from './src/data/zones.mjs';

// The visible rail is rendered by src/components/overrides/Sidebar.astro from the
// topic plan; this config mirrors the same plan as Starlight's fallback.
const sidebar = [
  { label: 'Briefing', items: BRIEFING.map((b) => ({ label: b.label, slug: b.slug })) },
  ...PHASES.map((p) => ({
    label: p.n,
    items: route()
      .filter((z) => z.phase === p.k && z.slug)
      .map((z) => ({ label: z.label, slug: /** @type {string} */ (z.slug) })),
  })).filter((g) => g.items.length > 0),
];

/**
 * The game is one large file that needs some twenty small ones and three.js. The browser would learn of those only when it has read the large
 * one, which is a wait of its own on a slow line. So its page names them all, and they come side by side.
 */
const preloadGame = {
  name: 'preload-game',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const page = new URL('game/index.html', dir), html = readFileSync(page, 'utf8'), found = new Set(), links = [];
      const look = (path, file) => {
        for (const [, name] of readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*["']\.\/([\w.$-]+\.js)["']/g)) {
          if (found.has(name)) continue; found.add(name); links.push(`<link rel="modulepreload" href="${path}${name}">`); look(path, new URL(name, file));
        }
      };
      for (const [, path, name] of html.matchAll(/<script type="module" src="([^"]*\/_astro\/)([^"/]+)"/g)) look(path, new URL(`_astro/${name}`, dir));
      if (links.length) writeFileSync(page, html.replace('</head>', `${links.join('')}</head>`));
    },
  },
};

// SITE_URL / BASE_PATH are set by the GitHub Pages workflow so the same config
// works for https://<user>.github.io/<repo>/ and for a custom domain at "/".
export default defineConfig({
  site: process.env.SITE_URL || 'http://localhost:4321',
  base: process.env.BASE_PATH || '/',
  markdown: {
    processor: unified({ remarkPlugins: [remarkMath], rehypePlugins: [rehypeKatex, formulas] }),
  },
  // the migration roadmap became the site map
  redirects: { '/start/roadmap/': '/start/site-map/' },
  integrations: [
    preloadGame,
    // Starlight uses this sitemap in place of its own. The look test of the game stays out of it.
    sitemap({ filter: (page) => !page.endsWith('/game/') }),
    starlight({
      title: 'REF·DB',
      description:
        'Solid rocket motor and mechanical design reference. Learn the concepts, then use the tools.',
      favicon: '/favicon.svg',
      customCss: [
        '@fontsource/ibm-plex-sans/400.css',
        '@fontsource/ibm-plex-sans/500.css',
        '@fontsource/ibm-plex-sans/600.css',
        '@fontsource/ibm-plex-mono/400.css',
        '@fontsource/ibm-plex-mono/600.css',
        'katex/dist/katex.min.css',
        './src/styles/custom.css',
        './src/styles/hud.css',
        './src/styles/print.css',
      ],
      lastUpdated: true,
      routeMiddleware: './src/routeData.ts',
      disable404Route: true, // src/pages/404.astro is the site's own
      pagination: false,
      tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
      components: {
        ThemeProvider: './src/components/overrides/ThemeProvider.astro',
        ThemeSelect: './src/components/overrides/ThemeSelect.astro',
        SocialIcons: './src/components/overrides/SocialIcons.astro',
        SiteTitle: './src/components/overrides/SiteTitle.astro',
        PageFrame: './src/components/overrides/PageFrame.astro',
        Sidebar: './src/components/overrides/Sidebar.astro',
        Search: './src/components/overrides/Search.astro',
        PageTitle: './src/components/overrides/PageTitle.astro',
        Footer: './src/components/overrides/Footer.astro',
        MobileTableOfContents: './src/components/overrides/MobileTableOfContents.astro',
        TableOfContents: './src/components/overrides/TableOfContents.astro',
      },
      sidebar,
    }),
  ],
});
