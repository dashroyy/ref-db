// The star map as an optional overlay, opened from the STAR MAP button beside the theme switch. Nothing of it loads
// with a page: the first click loads this module, three.js, the scene (./starmap-scene.ts), the styles and the page
// descriptions (/star-map.json). The page behind is hidden while the map is open; its sky and black hole stay as the
// backdrop. The map opens on the planet of the page you are on, with that zone marked. It shows the same topics as
// the rail: the key topics with ADVANCED off, every zone with it on. A change of ADVANCED builds the map again.
import styles from '../styles/starmap.css?inline'; // not a plain import: the build would link it on every page
import { buildMap, EMBLEMS, TASKS, icoSvg, type MapData } from '../lib/starmap';
import { route, hrefOf, BRIEFING, word } from '../data/zones.mjs';
import { initStarMap } from './starmap-scene';

const base = import.meta.env.BASE_URL;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const page = (path: string) => path.replace(/index\.html$/, '').replace(/\/?$/, '/');
const topics = (n: number) => `${n} ${n === 1 ? 'topic' : 'topics'}`;
const advanced = () => document.documentElement.classList.contains('adv');

let root: HTMLElement | null = null, building: Promise<HTMLElement> | null = null;
let opener: HTMLElement | null = null, savedHash = '';
let cleanup: (() => void) | null = null;

/** The HUD of the map: the console frame, the phase panels, the briefing on the sun, the route strip. */
function hud(map: MapData) {
  const items = route();
  const tasks = TASKS.map((t) => ({ ...t, item: items.find((i) => i.key === t.z) })).filter((t) => t.item && (!map.keyOnly || t.item.core));
  const brief = (slug: string) => `${base.replace(/\/$/, '')}/${slug}/`;
  const shown = map.keyOnly ? `${map.shown} KEY TOPICS` : `ALL ${map.shown} TOPICS`;
  const ico = (n: string) => icoSvg(map.sprite, n);
  return `
  <canvas class="sm-canvas" data-gl aria-hidden="true"></canvas>
  <div class="sm-vignette" aria-hidden="true"></div>
  <div class="sm-labels" data-labels aria-hidden="true"></div>
  <div class="sm-reticle off" data-reticle aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <header class="sm-top">
    <div class="sm-id">
      <span class="t">Star map</span>
      <span class="crumb" data-crumb>All phases</span>
    </div>
    <div class="sm-right">
      <dl class="sm-stats">
        <div><dt>${map.keyOnly ? 'Key topics' : 'Topics'}</dt><dd>${map.shown}${map.keyOnly ? `<small>/${map.all}</small>` : ''}</dd></div>
        <div><dt>Phases</dt><dd>${map.planets.length}</dd></div>
      </dl>
      <button type="button" class="sm-close sm-adv" data-adv-set="${map.keyOnly ? 'on' : 'off'}"
        title="${map.keyOnly ? `Turn on ADVANCED: show all ${map.all} topics` : 'Turn off ADVANCED: show the key topics only'}">${map.keyOnly ? 'Show all topics' : 'Key topics only'}</button>
      <button type="button" class="sm-close" data-close aria-label="Close the star map">Close</button>
    </div>
  </header>
  <aside class="sm-panel sm-plate" data-panel hidden aria-label="The zones of this phase">
    ${map.planets.map((p) => `
    <section data-phase="${p.k}" hidden style="--pc:${p.color}">
      <p class="k">Phase ${p.index + 1} of ${map.planets.length} · ${topics(p.moons.length)}</p>
      <h2>${esc(word(p.n))}</h2>
      <p class="s">${esc(p.sub)}</p>
      <p class="d">${esc(p.d)}</p>
      <p class="em">${esc(EMBLEMS[p.k]?.what ?? '')}</p>
      <ul>${p.moons.map((m) => `<li><a href="${m.href}" data-moon="${m.key}" class="${m.v2 ? '' : 'v1'}"><b>${ico(m.ico)}</b><span>${esc(m.label)}</span>${m.v2 ? '' : '<em>v1</em>'}</a></li>`).join('')}</ul>
    </section>`).join('')}
  </aside>
  <aside class="sm-brief sm-plate" data-brief hidden aria-label="Overview briefing">
    <p class="k">${esc(map.sun.label)}, at the centre</p>
    <h2>REF<span>·</span>DB</h2>
    <p class="lead">Learn the concept, see it, then run the numbers. A working reference for solid rocket motor hardware (cases, grains, insulation, seals and materials). A newcomer can learn from it and an engineer can use it.</p>
    <div class="ways">
      <button type="button" data-open-search><b>Search</b><span>You know the word: press <kbd>/</kbd> and type it.</span></button>
      <a href="#sm-tasks" data-to-tasks><b>Start from a question</b><span>You know the job: pick the question below.</span></a>
      <button type="button" data-route-start><b>Follow the route</b><span>Fly to phase 1 and work outwards.</span></button>
    </div>
    <h3 id="sm-tasks">Start from a question</h3>
    <ul class="tasks">${tasks.map((t) => `<li style="--pc: var(--ph-${t.item!.phase})"><a href="${hrefOf(t.item!, base)}"><b>${ico(t.item!.ico)}</b>${esc(t.q)}</a></li>`).join('')}</ul>
    <h3>How every page works</h3>
    <p class="seq">Intuition → analogy → diagram → equations → interactive tool → worked example → where it stops → on the drawing → references.</p>
    <p class="note">${map.keyOnly ? `The map shows the key topics. “Show all topics” turns on Advanced and shows all ${map.all}.` : `The map shows all ${map.all} topics. “Key topics only” turns off Advanced.`}</p>
    <p class="note">Reference aid only: typical guidance for early design and learning. Verify against the current standard and your programme's approved data before release.</p>
    <p class="links"><a href="${map.sun.href}">Overview page</a> · ${BRIEFING.map((x) => `<a href="${brief(x.slug)}">${esc(x.label)}</a>`).join(' · ')}</p>
  </aside>
  <div class="sm-card sm-plate" data-card hidden></div>
  <nav class="sm-route" aria-label="Phases">
    <button type="button" data-go="system" aria-pressed="true">All phases</button>
    <button type="button" data-go="sun" aria-pressed="false" style="--pc:#ffb35c">Overview</button>
    ${map.planets.map((p) => `<button type="button" data-go="${p.k}" aria-pressed="false" style="--pc:${p.color}"><i class="dot"></i>${esc(word(p.n))}</button>`).join('')}
  </nav>
  <div class="sm-ctl">
    <button type="button" data-zoom="in" aria-label="Zoom in">+</button>
    <button type="button" data-zoom="out" aria-label="Zoom out">−</button>
  </div>
  <p class="sm-hint" aria-hidden="true">Drag to turn, scroll to zoom, Esc to go back</p>
  <p class="sm-live" data-live aria-live="polite"></p>
  <canvas class="sm-warp" data-warp hidden aria-hidden="true"></canvas>
  <div class="sm-index">
    <p class="sm-index-head">The route: ${shown} <button type="button" class="sm-close" data-close>Close</button></p>
    <a class="sun" href="${map.sun.href}"><b>${ico(map.sun.ico)}</b> ${esc(map.sun.label)}</a>
    ${map.planets.map((p) => `<div style="--pc:${p.color}"><p class="ph"><b>${p.index + 1}</b> ${esc(word(p.n))} <span>${esc(p.sub)}</span></p>
      <ul>${p.moons.map((m) => `<li><a href="${m.href}" class="${m.v2 ? '' : 'v1'}"><b>${ico(m.ico)}</b> ${esc(m.label)}</a></li>`).join('')}</ul></div>`).join('')}
  </div>`;
}

/** The zone of the page you are on: a moon's key, 'home' for the overview, or null. */
function hereOf(map: MapData) {
  const now = page(location.pathname);
  if (now === page(map.sun.href)) return 'home';
  for (const p of map.planets) for (const m of p.moons) if (!m.href.includes('?') && page(m.href) === now) return m.key;
  return null;
}

async function build() {
  let descs: Record<string, string> = {};
  try {
    const r = await fetch(`${base.replace(/\/$/, '')}/star-map.json`);
    if (r.ok) descs = ((await r.json()) as { descs?: Record<string, string> }).descs ?? {};
  } catch { /* the map works without the descriptions */ }
  // the page you are on stays on the map when ADVANCED is off and it is not a key topic
  const now = page(location.pathname);
  const keep = route().find((i) => i.slug !== null && page(hrefOf(i, base)) === now)?.key ?? null;
  const map = buildMap(base, descs, { keyOnly: !advanced(), keep });
  const el = document.createElement('section');
  el.className = 'sm'; el.tabIndex = -1; el.dataset.mode = 'system';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Star map: the route through REF·DB');
  el.innerHTML = hud(map);
  if (!document.getElementById('sm-styles')) { const st = document.createElement('style'); st.id = 'sm-styles'; st.textContent = styles; document.head.append(st); }
  // shown before the scene starts, so its camera fits the real size of the screen from the first frame
  document.documentElement.classList.add('sm-open');
  document.body.appendChild(el);
  el.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeStarMap()));
  el.querySelector('[data-to-tasks]')?.addEventListener('click', (e) => { e.preventDefault(); el.querySelector('#sm-tasks')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  let scene: { dispose(): void } | null = null;
  try {
    scene = initStarMap(el, map, { here: hereOf(map), close: () => closeStarMap() });
  } catch (e) {
    el.classList.add('sm-nogl'); // no WebGL: the plain index of every phase and zone
    try { console.warn('Star map: no 3D view.', (e as Error).message); } catch { /* console may be absent */ }
  }
  // Escape goes back a level inside the map (the scene handles that) and closes it from the system view
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || el.hidden || e.defaultPrevented) return;
    if (el.dataset.mode === 'system' || el.classList.contains('sm-nogl')) { e.preventDefault(); closeStarMap(); }
  };
  document.addEventListener('keydown', onKey);
  cleanup = () => { scene?.dispose(); document.removeEventListener('keydown', onKey); };
  return el;
}

/** Remove the map and free the scene, so that the next open builds it again. */
function destroy() {
  if (!root) return;
  cleanup?.(); cleanup = null;
  root.remove(); root = null; building = null;
  document.documentElement.classList.remove('sm-open');
  expanded(false);
}

// ADVANCED changed: build the map again for the new set of topics, and open it again if it was open
document.addEventListener('refdb:advanced', () => {
  if (!root) return;
  const open = !root.hidden, hash = savedHash;
  destroy();
  if (open) toggleStarMap(opener).then(() => { savedHash = hash; }).catch(() => { /* the page stays usable without the map */ });
});

const expanded = (open: boolean) => document.querySelectorAll('[data-starmap-open]').forEach((b) => b.setAttribute('aria-expanded', String(open)));

/** Open the map, or close it if it is open. `fromLink`: opened by a #map link, so there is no hash to restore. */
export async function toggleStarMap(button?: HTMLElement | null, fromLink = false) {
  if (root && !root.hidden) { closeStarMap(); return; }
  opener = button ?? null;
  savedHash = fromLink ? '' : location.hash;
  // on a phone the button is in the site menu: close the menu first
  const menu = document.getElementById('starlight__sidebar');
  try { if (menu?.matches(':popover-open')) menu.hidePopover(); } catch { /* no popover support: the menu is not open */ }
  if (document.body.hasAttribute('data-mobile-menu-expanded')) document.querySelector<HTMLButtonElement>('starlight-menu-button button')?.click();
  document.documentElement.classList.add('sm-loading');
  try { root ??= await (building ??= build()); } catch (e) { document.documentElement.classList.remove('sm-open'); building = null; throw e; } finally { document.documentElement.classList.remove('sm-loading'); }
  root.hidden = false;
  document.documentElement.classList.add('sm-open');
  expanded(true);
  root.focus({ preventScroll: true });
}

export function closeStarMap() {
  if (!root || root.hidden) return;
  root.hidden = true;
  document.documentElement.classList.remove('sm-open');
  expanded(false);
  try { history.replaceState(null, '', location.pathname + location.search + savedHash); } catch { /* history can be blocked */ }
  opener?.focus({ preventScroll: true });
}
