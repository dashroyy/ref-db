// The cut scene of the weekly fly-off: the test rockets stand in a row, lift off together and climb side by side, through cloud into a darker sky; one by one they drop off, until one flies on alone.
// Then its name, the podium of three and the whole ranking. What happens when is worked out in src/lib/game/flyoff.ts (stagingOf, flightTime): here it is only drawn. Every height on the screen is one of the flights.
//
//   showFlyoff(hooks)   opens it over the page, and plays it. It can be paused, skipped and played again. With "less movement" it is a calm chart of height against time that draws itself, with the same ending
//
// The picture is a stage and no map: near the ground one unit is one metre, and the higher the leader is, the more metres go into one unit, or eight rockets some kilometres apart would not be in one picture.
// What is in front keeps its order and nothing ever overtakes on the screen that does not overtake in the flight. The sky darkens with the share of the winner's height that is reached.
// It has its own small renderer, so the bench and the range are left as they are, and it draws nothing while it is paused or closed. On Low and on a phone there are fewer puffs of smoke and fewer clouds, and the staging is the same.

import * as THREE from 'three';
import { CONTRACT } from '../lib/game/contract.ts';
import { SHOW, airDensity, flightTime, heightAt, metres, nth, shownAt, stagingOf, type Cue, type Flight } from '../lib/game/flyoff.ts';
import { BLACK, WHITE, contrast, paintsOf, type Mark } from '../lib/game/mark.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { h, svg } from './dom.ts';
import { paintName } from './livery.ts';
import { fontsFor, paintLogo, ready } from './logo.ts';
import type { rangeSteps } from './range.ts';

/** One rocket of the picture. The rows come in the order of their places: the first one is the winner. */
export interface ShowRow { id: string; name: string; mark: Mark; place: number; flight: Flight; own?: boolean; rival?: boolean }
/** One line of the whole ranking. */
export interface Ranked { place: number; name: string; mark: Mark; top: number; fail: boolean; own?: boolean; rival?: boolean }
/**
 * What the sound of the game is asked for: the horn one second before lift-off; the ignitions of `n` rockets; then moment by moment how far away the leader is, how many motors burn (rockets that have dropped off do not count), the air
 * up there against the air at the ground, the leader's height in m, and whether the winner flies alone; a soft thud for a motor that fails, and a breath of air for a rocket that drops off; silence at the end; and a knock for the podium by the player's place (0: not in it).
 * With less movement, when the chart stands in for the film, only that knock is asked for.
 */
export interface ShowSound { count?(): void; start(n: number): void; frame(t: number, pace: number, dist: number, now: { burning: number; air: number; high: number; alone: boolean }): void; pop(pan: number): void; drop?(pan: number): void; stop(): void; sting?(place: number): void }
type Yard = ReturnType<typeof rangeSteps> extends Generator<unknown, infer R, unknown> ? R : never;
/** The range of the game, lent for the cut scene: its scene and its camera; `guests`: its flames, smoke and light for things that are not the motor on the stand; `box`: where its picture stands on the page. `run`: the page asks this for each picture, and draws nothing of its own. `step`: the range lives on by so many s. `haze`: how much of its haze there is, 1 as it was. `leave`: all is as before. */
export interface RangeStage { scene: THREE.Scene; cam: THREE.PerspectiveCamera; guests: Yard['guests']; box: HTMLElement; low: boolean; run(f: ((dt: number) => void) | null): void; step(dt: number): void; draw(): void; haze(k: number): void; leave(): void }
export interface ShowHooks {
  rows: ShowRow[]; all: Ranked[]; /** Above the picture: "Weekly fly-off", and the class and the week. */ title: string; sub: string; /** The final of a week, or the field as it stands. */ final: boolean;
  /** Fewer puffs and clouds. */ low: boolean; /** Less movement: the chart. */ calm: boolean; logo(m: Mark, size: number): Node; /** What the player's place has brought, for the foot of the ranking. */ reward?(): Node[]; sound?: ShowSound; /** It was closed. `seen`: after the winner was shown. */ closed?(seen: boolean): void; /** The range to film at. Without one, the chart. */ stage?(): RangeStage | null; /** The motor whose flame the rockets have: the player's own, or none for a plain one. */ motor?: MotorDesign | null;
}

const TAU = 2 * Math.PI, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, k: number) => a + (b - a) * k, ease = (k: number) => { const u = clamp(k); return u * u * (3 - 2 * u); };
const hashOf = (s: string) => { let v = 2166136261; for (let i = 0; i < s.length; i++) v = Math.imul(v ^ s.charCodeAt(i), 16777619) >>> 0; return v; }, dice = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
/** GAME: how fast the ground and the clouds pass (the larger, the slower); and the share of the winner's height at which the cloud begins and ends. */
const WARP = 14, CLOUD: [number, number] = [0.1, 0.4];
/** A height as the scenery has it: metres near the ground, and ever more metres in one unit above. */
const warp = (m: number) => WARP * Math.log(1 + Math.max(0, m) / WARP);
const short = (name: string, most: number) => (Array.from(name).length > most ? `${Array.from(name).slice(0, most - 1).join('').trimEnd()}…` : name);

// ---- a rocket: the same slender test rocket for all, a real thing of painted metal, told apart by its livery ----
/** GAME: the test rocket of the picture, m: its length and the radius of its body. Near the ground the picture is true to scale. */
const LONG = 3.2, RADIUS = 0.12, PARTS = { bell: 0.14, tail: 0.2, tube: 1.0, nose: 0.86 }; // the bell of the nozzle, the tail cone, each half of the body tube, the nose: together LONG
const lathe = (pts: [number, number][], n = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const tubeG = (half: 0 | 1) => { const g = new THREE.CylinderGeometry(RADIUS, RADIUS, PARTS.tube, 32, 1, true), uv = g.getAttribute('uv') as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setY(i, 0.5 * uv.getY(i) + 0.5 * half); return g; }; // the paint is one picture over both halves
const GEO = (() => {
  const nose: [number, number][] = []; for (let i = 0; i <= 18; i++) { const u = i / 18; nose.push([RADIUS * Math.sqrt(1 - u ** 2.1), PARTS.nose * u]); } // a rounded ogive
  const fin = new THREE.Shape(); fin.moveTo(0, 0.02); fin.lineTo(0.3, -0.1); fin.lineTo(0.3, 0.16); fin.lineTo(0, 0.56); const finG = new THREE.ExtrudeGeometry(fin, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }); finG.translate(0, 0, -0.006);
  return { aft: tubeG(0), fore: tubeG(1), nose: lathe(nose), tail: lathe([[0.74 * RADIUS, 0], [RADIUS, PARTS.tail]]), bell: lathe([[0.62 * RADIUS, 0], [0.36 * RADIUS, PARTS.bell + 0.03]], 24), ring: new THREE.CylinderGeometry(1.03 * RADIUS, 1.03 * RADIUS, 0.03, 32, 1, true), fin: finG, rail: new THREE.BoxGeometry(0.06, 4.2, 0.06), foot: new THREE.BoxGeometry(0.9, 0.06, 0.9), stay: new THREE.CylinderGeometry(0.02, 0.02, 2.6, 8) };
})();
/** The paint of a rocket: white, the nose and the tail in the first colour of its company, a band in the second, the roll pattern that test rockets wear, the logo, and the name up the body in the stencil of the motors. */
function paintBody(m: Mark, name: string): { map: THREE.CanvasTexture; one: string; two: string } {
  const [A, second] = paintsOf(m), ground = '#e6e5df', one = contrast(A, ground) >= 1.35 ? A : '#2b2f33', two = second && contrast(second, ground) >= 1.25 && contrast(second, one) >= 1.3 ? second : contrast(one, BLACK) >= 3 ? '#23272a' : '#c9cdd0';
  const W = 512, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!; g.fillStyle = ground; g.fillRect(0, 0, W, H); g.fillStyle = one; g.fillRect(0, 0, W, 0.07 * H); g.fillRect(0, 0.9 * H, W, 0.1 * H); g.fillStyle = two; g.fillRect(0, 0.07 * H, W, 0.022 * H); g.fillRect(0, 0.878 * H, W, 0.022 * H);
  g.fillStyle = '#1f2326'; for (let i = 0; i < 4; i++) if (i % 2) g.fillRect((i * W) / 4, 0.77 * H, W / 4, 0.075 * H); // two black quarters round the body: a film shows how it rolls
  const side = 0.3 * W; paintLogo(g, m, (W - side) / 2, 0.16 * H, side, ground);
  const tall = Math.round(0.32 * H), wide = Math.round(0.2 * W), n = document.createElement('canvas'); n.width = tall; n.height = wide; paintName(n.getContext('2d')!, { name, mark: { ...m, lay: 'word' } }, tall, wide, ground, '#23272a'); g.save(); g.translate(W / 2, 0.56 * H); g.rotate(-Math.PI / 2); g.drawImage(n, -tall / 2, -wide / 2); g.restore(); // the name runs up the body, as it is sprayed on a motor
  g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 2; for (const y of [0.34, 0.5, 0.76]) { g.beginPath(); g.moveTo(0, y * H); g.lineTo(W, y * H); g.stroke(); } // the joints of its sections
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return { map, one, two };
}
function makeRocket(m: Mark, name: string) {
  let paint = paintBody(m, name); const coat = { roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.22 }, body = new THREE.MeshPhysicalMaterial({ map: paint.map, ...coat }), solid = new THREE.MeshPhysicalMaterial({ color: paint.one, ...coat }), steel = new THREE.MeshStandardMaterial({ color: 0x2c2f33, roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide }), band = new THREE.MeshStandardMaterial({ color: 0x8f979d, roughness: 0.35, metalness: 0.9 });
  const group = new THREE.Group(), aft = new THREE.Group(), fore = new THREE.Group(), loose = new THREE.Group(), put = (to: THREE.Object3D, g: THREE.BufferGeometry, mat: THREE.Material, y: number) => { const q = new THREE.Mesh(g, mat); q.position.y = y; q.castShadow = q.receiveShadow = true; to.add(q); return q; }, y0 = PARTS.bell + PARTS.tail, mid = y0 + PARTS.tube;
  // each half turns about its own middle when the rocket breaks up
  aft.position.y = 0.5 * mid; fore.position.y = mid + 0.5 * (LONG - mid); put(aft, GEO.bell, steel, -0.5 * mid); put(aft, GEO.tail, solid, PARTS.bell - 0.5 * mid); put(aft, GEO.aft, body, y0 + 0.5 * PARTS.tube - 0.5 * mid).rotation.y = Math.PI; put(aft, GEO.ring, band, mid - 0.5 * mid);
  put(fore, GEO.fore, body, 0.5 * PARTS.tube - 0.5 * (LONG - mid)).rotation.y = Math.PI; put(fore, GEO.nose, solid, PARTS.tube - 0.5 * (LONG - mid));
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(GEO.fin, solid); f.castShadow = f.receiveShadow = true; const hold = i === 3 ? loose : aft, at = new THREE.Group(); at.rotation.y = i * (Math.PI / 2) + Math.PI / 4; f.position.set(0.98 * RADIUS, PARTS.bell + 0.04 - (i === 3 ? 0 : 0.5 * mid), 0); at.add(f); hold.add(at); } // one fin is on its own: it is the one that flies off
  group.add(aft, fore, loose);
  return { group, aft, fore, loose, home: { aft: aft.position.y, fore: fore.position.y }, repaint() { const q = paintBody(m, name); body.map = q.map; body.needsUpdate = true; paint.map.dispose(); paint = q; }, dispose() { paint.map.dispose(); for (const q of [body, solid, steel, band]) q.dispose(); } };
}

// ---- the sky high up: from where the cloud is passed, the sky of the range gives way to a darker one, with a horizon that bends a little and the sun on the tops of the cloud below ----
/** GAME: the clear sky overhead and the haze on the horizon, for night, dusk and day, in the light units of the range (set by eye beside its own sky). */
const BLUE = [[0.0035, 0.005, 0.012], [0.07, 0.085, 0.2], [0.07, 0.235, 0.66]], RIM = [[0.014, 0.018, 0.03], [0.9, 0.42, 0.2], [0.62, 0.76, 0.93]];
function makeHigh() {
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, toneMapped: false, uniforms: { uBlue: { value: new THREE.Vector3() }, uRim: { value: new THREE.Vector3() }, uSky: { value: new THREE.Vector3() }, uLit: { value: new THREE.Vector3() }, uShade: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uUp: { value: 0 }, uMix: { value: 0 }, uStars: { value: 0 }, uDrift: { value: 0 }, uGain: { value: 1 } },
    vertexShader: /* glsl */ `varying vec3 vD, vV; void main(){ vD = normalize(position); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uBlue, uRim, uSky, uLit, uShade, uSun; uniform float uUp, uMix, uStars, uDrift, uGain; varying vec3 vD, vV; // uUp: the share of the winner's height. uMix: how much of this sky is there already
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p){ return 0.5 * noise(p) + 0.25 * noise(p * 2.03 + 3.1) + 0.125 * noise(p * 4.1 + 7.7) + 0.0625 * noise(p * 8.3 + 1.3); }
      void main(){ vec3 d = normalize(vD); float tx = vV.x / max(1e-4, -vV.z), bend = (0.1 + 0.5 * uUp) * tx * tx, dip = 0.012 + 0.05 * uUp, e = d.y + dip + bend; // the horizon lies lower the higher the camera is, and lower still towards the sides: the Earth is round
        float lum = dot(uSky, vec3(0.3, 0.5, 0.2)); vec3 rim = uRim, top = uBlue * mix(1.0, 0.07, uUp), c;
        if (e > 0.0) { c = mix(rim, top, 1.0 - exp(-e * mix(14.0, 40.0, uUp))); c += rim * 0.6 * exp(-e * 160.0) * uUp; // a thin bright line of air on the horizon
          vec2 g = d.xz / max(0.05, d.y) * 1100.0 + 9.0, cell = floor(g), o = fract(g) - 0.5 - 0.3 * (vec2(hash(cell + 1.0), hash(cell + 2.0)) - 0.5); c += (uSky + vec3(lum)) * 26.0 * uStars * step(0.97, hash(cell)) * (0.3 + 0.7 * hash(cell + 3.0)) * smoothstep(0.03, 0.0, dot(o, o)) * smoothstep(0.02, 0.12, e);
          float sd = max(dot(d, uSun), 0.0); c += uLit * (40.0 * smoothstep(0.99992, 0.99997, sd) + 1.2 * pow(sd, 600.0) + 0.25 * pow(sd, 24.0)); } // the sun, or the moon, and its glow
        else { float az = atan(d.x, -d.z), far = log(max(-e, 0.003)); vec2 p = vec2(az * 22.0 + uDrift, far * 3.4), sun2 = vec2(sign(uSun.x + 1e-4) * 0.5, 0.35); float n = fbm(p), n2 = fbm(p + sun2 * 0.5), heap = smoothstep(0.3, 0.7, n), light = clamp(0.5 + 3.2 * (n - n2), 0.0, 1.0); // the cloud below: heaps of it, bright where they face the sun
          c = mix(uShade * 1.6, uLit, light * (0.5 + 0.5 * heap)); c = mix(c, uShade * 1.1 + uBlue * 0.25, (1.0 - heap) * 0.6); c = mix(c, rim, exp(e * 45.0)); } // and far off it goes over into the haze of the horizon
        gl_FragColor = vec4(c * uGain, uMix); }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24), mat); mesh.frustumCulled = false; mesh.renderOrder = -6; return { mesh, u: mat.uniforms, dispose() { mat.dispose(); mesh.geometry.dispose(); } };
}

// ---- the ending, and the chart: plain pages over the picture ----
const rankRow = (o: ShowHooks, r: Ranked) => h('li', { className: `${r.own ? 'own' : ''}${r.fail ? ' failed' : ''}` }, h('span', { className: 'n' }, nth(r.place)), o.logo(r.mark, 22), h('b', {}, h('bdi', {}, r.name), ...(r.own ? [h('i', {}, 'you')] : r.rival ? [] : [])), h('span', { className: 'n' }, metres(r.top)), h('small', {}, r.fail ? 'motor failed' : ''));
function ending(o: ShowHooks, again: () => void, close: () => void): HTMLElement {
  const first = o.all.filter((r) => r.place <= 3).slice(0, 3), step = (r: Ranked | undefined, k: number) => h('div', { className: `fo-step p${k}${r?.own ? ' own' : ''}` }, ...(r ? [h('div', { className: 'who' }, o.logo(r.mark, k === 1 ? 84 : 64), h('b', {}, h('bdi', {}, r.name), ...(r.own ? [h('em', {}, 'you')] : [])), h('span', { className: 'n' }, metres(r.top))), h('i', { className: 'n' }, String(r.place))] : [h('i', {})]));
  return h('div', { className: 'fo-end' }, h('div', { className: 'fo-podium', role: 'img', 'aria-label': `The first three: ${first.map((r) => `${nth(r.place)} ${r.name}, ${metres(r.top)}`).join('; ')}` }, step(first[1], 2), step(first[0], 1), step(first[2], 3)),
    h('div', { className: 'fo-rank' }, h('h3', {}, o.final ? 'Final ranking' : 'Ranking so far', h('small', {}, `${o.all.length} ${o.all.length === 1 ? 'rocket' : 'rockets'}`)), h('ol', {}, ...o.all.map((r) => rankRow(o, r))), ...(o.reward?.() ?? []), h('div', { className: 'row' }, h('button', { type: 'button', textContent: 'Watch again', onclick: again }), h('button', { type: 'button', className: 'main', textContent: 'Close', onclick: close }))));
}

export function showFlyoff(o: ShowHooks) {
  const rows = o.rows.slice(0, 8), n = rows.length, plan = stagingOf(rows), cues: Cue[] = plan.cues, top = Math.max(1, rows[0]?.flight.top ?? 1), TOTAL = SHOW.intro + SHOW.climb + SHOW.last + SHOW.hold, order = rows.map((_, i) => i).sort((a, b) => hashOf(`${rows[a].id}${top}`) - hashOf(`${rows[b].id}${top}`)); // who stands where does not give the result away
  for (const w of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) w.close(); // the picture has the whole window
  const stage = o.calm ? null : (o.stage?.() ?? null), charted = !stage; // without the range (less movement is set, or it cannot be had): the chart
  const slotOf = rows.map((_, i) => order.indexOf(i)), box = h('dialog', { className: `fo-show${charted ? ' chart' : ' real'}`, 'aria-label': `${o.title}: the fly-off` }), frame_ = h('div', { className: 'fo-stage' }), tags = h('div', { className: 'fo-tags', 'aria-hidden': 'true' }), count = h('div', { className: 'fo-count', 'aria-hidden': 'true' }), fog = h('div', { className: 'fo-fog', 'aria-hidden': 'true' });
  const clock = h('span', { className: 'n' }), lead = h('span', { className: 'n' }), pause = h('button', { type: 'button', textContent: 'Pause', onclick: () => setPlaying(!playing) }), skip = h('button', { type: 'button', textContent: 'Skip', onclick: () => seek(TOTAL) }), shut = h('button', { type: 'button', className: 'quiet', textContent: 'Close', onclick: () => close() });
  const head = h('div', { className: 'fo-head' }, h('div', {}, h('b', {}, o.title), h('small', {}, o.sub)), h('div', { className: 'fo-read' }, clock, lead), h('div', { className: 'fo-keys' }, pause, skip, shut)), winner = h('div', { className: 'fo-winner', hidden: true }), said = h('p', { className: 'sr', role: 'status' });
  const cells = rows.map((r) => h('li', { className: r.own ? 'own' : '' }, o.logo(r.mark, 24), h('b', {}, h('bdi', {}, short(r.name, 20))), h('span', { className: 'n' }, '0 m'))), strip = h('ol', { className: 'fo-strip', 'aria-label': 'Who is still flying' }, ...order.map((i) => cells[i]));
  const labels = rows.map((r) => h('div', { className: `fo-tag${r.own ? ' own' : ''}` }, h('b', {}, h('bdi', {}, r.own ? `${short(r.name, 16)} · you` : short(r.name, 16))), h('span', { className: 'n' }, ''))); tags.append(...labels);
  let finish: HTMLElement | null = null; frame_.append(tags, fog, count, winner); box.append(head, frame_, strip, said); document.body.append(box);
  let tau = 0, playing = true, frame = 0, last = 0, closed = false, seen = false, heard = false, seeking = false, popped = new Set<number>(), dropped = new Set<number>(), told = -1;
  const setPlaying = (v: boolean) => { playing = v; pause.textContent = v ? 'Pause' : 'Play'; pause.setAttribute('aria-pressed', String(!v)); if (v) { last = performance.now(); heard = false; /* taken up again, it is heard again */ loop(); } else o.sound?.stop(); };

  // ---- what each rocket does at a moment of the picture ----
  /** The moment of the flight, the height of each rocket there, and who leads among those still in the picture. */
  const at = (s: number) => { const t = flightTime(plan, s), hs = rows.map((r) => heightAt(r.flight, t)), inIt = rows.map((_, i) => t < cues[i].drop || cues[i].how === 'wins'); let best = 0; hs.forEach((v, i) => { if (inIt[i] && v > best) best = v; }); return { t, hs, inIt, best: Math.max(best, hs[0]) }; };
  const sayState = (i: number, t: number, hNow: number) => { const c = cues[i], r = rows[i], out = t >= c.drop && c.how !== 'wins', cell = cells[i], text = out ? (c.how === 'fail' ? `${nth(r.place)} · motor failed` : `${nth(r.place)} · ${metres(r.flight.top)}`) : metres(hNow); if (cell.lastElementChild!.textContent !== text) cell.lastElementChild!.textContent = text; cell.classList.toggle('out', out); cell.classList.toggle('spent', !out && t >= c.out && t > 0); cell.classList.toggle('failed', out && c.how === 'fail'); return out; };
  const ended = () => { if (finish) return; seen = true; o.sound?.stop(); o.sound?.sting?.(rows.find((r) => r.own)?.place ?? 0); finish = ending(o, () => { finish?.remove(); finish = null; box.classList.remove('over'); winner.hidden = true; seek(0); heard = false; /* played again, it is heard again from the count on */ setPlaying(true); }, () => close()); box.append(finish); box.classList.add('over'); place(); /* the strip has gone: the picture reaches to the foot of the window */ (finish.querySelector('button.main') as HTMLElement | null)?.focus(); said.textContent = `${rows[0].name} wins with ${metres(rows[0].flight.top)}.`; };
  const showWinner = (k: number) => { if (winner.hidden) { const r = rows[0]; winner.replaceChildren(o.logo(r.mark, 84), h('div', {}, h('small', {}, o.final ? 'Winner of the weekly fly-off' : 'In the lead so far'), h('b', {}, h('bdi', {}, r.name)), h('span', { className: 'n' }, metres(r.flight.top)))); winner.hidden = false; } winner.style.opacity = String(ease(k / 0.5)); };
  const head_ = (s: number, a: ReturnType<typeof at>) => { const sec = Math.ceil(SHOW.intro - tau), now = tau < SHOW.intro ? (sec <= 3 ? String(sec) : '') : s < 0.9 ? 'Lift-off' : ''; if (count.textContent !== now) { count.textContent = now; count.classList.toggle('go', now === 'Lift-off'); } clock.textContent = s > 0 ? `T+ ${a.t.toFixed(1)} s` : 'On the pad'; lead.textContent = s > 0 ? `Highest ${metres(a.best)}` : ''; };

  // ---- the chart, for less movement ----
  let draw: (s: number) => void, resize = () => {}, dispose = () => {}, advance: ((s: number, dt: number) => void) | null = null, show = () => {}, reset: ((from: number) => void) | null = null;
  if (charted) {
    const W = 1000, H = 520, pad = { l: 64, r: 150, t: 22, b: 44 }, tMost = Math.max(...rows.map((r) => r.flight.at), 1), X = (t: number) => pad.l + ((W - pad.l - pad.r) * t) / tMost, Y = (m: number) => H - pad.b - ((H - pad.t - pad.b) * m) / (1.06 * top), art = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fo-chart', role: 'img', 'aria-label': 'Height of each rocket against time' });
    const tick = (v: number, unit: number) => { const raw = v / 5, p = 10 ** Math.floor(Math.log10(raw)), k = raw / p; return (k < 1.5 ? 1 : k < 3.5 ? 2 : k < 7.5 ? 5 : 10) * p * unit; }, dy = tick(1.06 * top, 1), dx = tick(tMost, 1);
    for (let m = 0; m <= 1.06 * top; m += dy) art.append(svg('path', { d: `M${pad.l} ${Y(m)}H${W - pad.r}`, class: 'grid' }), svg('text', { x: pad.l - 8, y: Y(m) + 4, 'text-anchor': 'end' }, m >= 1000 ? `${(m / 1000).toLocaleString('en-GB')} km` : `${m} m`)); for (let t = 0; t <= tMost; t += dx) art.append(svg('text', { x: X(t), y: H - pad.b + 20, 'text-anchor': 'middle' }, `${t} s`));
    art.append(svg('text', { x: pad.l, y: 14, class: 'axis' }, 'Height'), svg('text', { x: W - pad.r, y: H - 8, 'text-anchor': 'end', class: 'axis' }, 'Time since lift-off'));
    const lines = rows.map((r, i) => { const [A] = paintsOf(r.mark), tone = contrast(A, '#26282b') >= 2.6 ? A : contrast(WHITE, A) > 6 ? '#aeb9c0' : A, path = svg('path', { class: `line${r.own ? ' own' : ''}`, stroke: tone, d: '' }), dot = svg('circle', { r: r.own ? 5 : 3.5, fill: tone, class: r.own ? 'own' : '' }), name = svg('text', { class: `name${r.own ? ' own' : ''}`, x: 0, y: 0 }, `${short(r.name, 18)}${r.flight.fail ? ', motor failed' : ''}`); art.append(path, dot, name); return { r, c: cues[i], path, dot, name }; });
    frame_.replaceChildren(art, count, winner);
    draw = (s: number) => {
      const a = at(s), ends: { y: number; e: SVGElement }[] = []; head_(s, a);
      lines.forEach((q, i) => { const stop = Math.min(a.t, q.r.flight.at); let d = ''; for (let k = 0; k <= 60; k++) { const t = (stop * k) / 60; d += `${k ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(heightAt(q.r.flight, t)).toFixed(1)}`; } q.path.setAttribute('d', d); const x = X(stop), y = Y(heightAt(q.r.flight, stop)); q.dot.setAttribute('cx', String(x)); q.dot.setAttribute('cy', String(y)); q.name.setAttribute('x', String(x + 9)); ends.push({ y, e: q.name }); sayState(i, a.t, a.hs[i]); q.path.classList.toggle('done', a.t >= q.r.flight.at); });
      ends.sort((p, q) => p.y - q.y); let free = -99; for (const q of ends) { const y = Math.max(q.y + 4, free + 13); q.e.setAttribute('y', String(y)); free = y; } // the names do not lie on each other
      if (tau >= TOTAL - SHOW.hold) showWinner(tau - (TOTAL - SHOW.hold)); if (tau >= TOTAL) ended();
    };
  } else {
    // ---- the picture: filmed at the range of the game, with its light, its ground, its smoke and its flames ----
    const st = stage!, { scene, cam, guests: G } = st, rnd = dice(hashOf(rows.map((r) => r.id).join())), g = (v: number) => (rnd() - 0.5) * 2 * v, motor = o.motor ?? CONTRACT.rival.design, was = { at: cam.position.clone(), turn: cam.quaternion.clone() }, envWas = scene.environmentIntensity;
    /** GAME: where the row stands on the apron, in the axes of the range (m): beside the path of the stand's jet, in the light of its lamps. The camera stands FAR m from it across the grass, with a long lens. */
    const ROW_Z = 3.4, MID_X = 8.6, FAR = 46; let space = 2.1, half = 5, xs = rows.map(() => MID_X), wasWarp = 0, wake = 0, clouded = false;
    const high = makeHigh(), gear = new THREE.Group(), steel = G.materials.steel; scene.add(high.mesh, gear); G.flood(true);
    const birds = rows.map((r) => { const q = makeRocket(r.mark, r.name), flame = G.flame(motor); flame.mesh.rotation.z = -Math.PI / 2; flame.mesh.position.y = 0.03 - q.home.aft; q.aft.add(flame.mesh); scene.add(q.group); return { ...q, flame, emit: 0, dust: 0, lit: false, since: -1, y0: 0, lean: (rnd() < 0.5 ? -1 : 1) * (0.9 + 0.5 * rnd()), drift: g(0.7), x: 0, y: 0 }; });
    void Promise.all(rows.map((r) => ready(fontsFor(r.name, r.mark)))).then(() => { if (!closed) for (const b of birds) b.repaint(); }); // letters are painted again when their font has come
    const layout = () => {
      const w = st.box.clientWidth || 800, hh = st.box.clientHeight || 500, aspect = w / hh, fits = (sp: number) => (1.12 * ((n - 1) * sp + 1.7)) / (2 * aspect); space = 2.1; if (fits(space) > 9.5) space = Math.max(0.85, ((2 * aspect * 9.5) / 1.12 - 1.7) / Math.max(1, n - 1)); half = Math.max(4.4, fits(space));
      G.shadows(MID_X, ROW_Z, 0.5 * (n - 1) * space + 4); xs = rows.map((_, i) => MID_X + (slotOf[i] - (n - 1) / 2) * space); birds.forEach((b, i) => { b.x = xs[i]; }); gear.clear(); for (const x of xs) { const rail = new THREE.Mesh(GEO.rail, steel), foot = new THREE.Mesh(GEO.foot, steel), stay = new THREE.Mesh(GEO.stay, steel); rail.position.set(x, 2.1, ROW_Z - 0.2); foot.position.set(x, 0.03, ROW_Z - 0.1); stay.position.set(x, 1.1, ROW_Z - 0.75); stay.rotation.x = -0.42; for (const q of [rail, foot, stay]) { q.castShadow = q.receiveShadow = true; gear.add(q); } } // a rail behind each rocket, on a plate, with a stay
    };
    resize = () => { layout(); if (!playing || tau >= TOTAL) { advance?.(tau - SHOW.intro, 0); show(); } };
    const V = new THREE.Vector3(), mid = new THREE.Vector3(), restore = (b: (typeof birds)[number]) => { b.aft.position.set(0, b.home.aft, 0); b.fore.position.set(0, b.home.fore, 0); b.loose.position.set(0, 0, 0); for (const q of [b.aft, b.fore, b.loose, b.group]) q.rotation.set(0, 0, 0); };

    /** Everything at a moment `s` after lift-off. `dt`: how much of the picture's time has passed since the last one, for the smoke and the range; 0 while it stands still. */
    const step = (s: number, dt: number) => {
      if (dt > 0) st.step(dt); // the range itself: its trees, its smoke, its rain
      const a = at(s), up = clamp(a.best / top), floor = -0.62 * half, goal = 0.3 * half, A = goal - floor, yLead = floor + A * (1 - Math.exp(-a.best / A)), w = warp(a.best), most = 0.8 * half, Gap = Math.max(most, 0.2 * a.best), groundY = yLead - w, centre = -groundY; // `centre`: how high the middle of the picture is over the ground, m. Near the ground the picture is true to scale; higher up more and more metres go into one
      wake = dt > 0 ? mix(wake, clamp((w - wasWarp) / dt, 0, 60), 0.3) : wake; wasWarp = w; head_(s, a);
      // the camera: a long lens beside the field. Along the row at first, then all of it; it shakes a little at lift-off, climbs with the leader, and at the end closes in on the one that is left
      const intro = ease(tau / (SHOW.intro - 0.4)), hold = ease((tau - (TOTAL - SHOW.hold - 1.5)) / 2.5), rise = ease(s / 2.5), zoom = mix(mix(0.46, 1, intro), 0.6, hold), sway = o.calm ? 0 : 0.35 * Math.sin(0.23 * tau), shake = !o.low && s > 0 && s < 2.4 ? (1 - s / 2.4) ** 2 : 0;
      const lookX = mix(mix(MID_X - 0.3 * (n - 1) * space, MID_X, intro), birds[0].x, hold), lookY = centre + mix(0, yLead + 0.5 * LONG - 0.1 * half, hold) * intro + 0.05 * shake * Math.sin(71 * tau) * Math.sin(13 * tau), dark = Math.max(0.35 * up, clamp(a.best / 28000) ** 0.6), dip = 0.012 + 0.05 * dark, camY = Math.max(1.7, mix(1.7, lookY - FAR * Math.tan(0.5 * Math.atan((half * zoom) / FAR) - dip), rise)); // from a little below, so that the horizon lies in the lower quarter of the picture, however far it has sunk
      cam.fov = (360 / Math.PI) * Math.atan((half * zoom) / FAR); cam.near = 0.6; cam.far = 6000; cam.updateProjectionMatrix(); cam.position.set(lookX + sway + mix(-6, 0, intro), camY, ROW_Z + FAR); cam.lookAt(lookX + 0.04 * shake * Math.sin(53 * tau), lookY, ROW_Z); cam.updateMatrixWorld();
      // the sky: that of the range, and from the cloud on the darker one over it
      const c0 = CLOUD[0] * top, c1 = CLOUD[1] * top, inCloud = clamp(Math.min((a.best - c0) / (0.04 * top), (c1 - a.best) / (0.04 * top))), look = G.look, H = high.u; fog.style.opacity = (0.08 * inCloud).toFixed(3); high.mesh.position.copy(cam.position);
      H.uMix.value = Math.max(ease((a.best - (c0 + 0.35 * (c1 - c0))) / (0.75 * (c1 - c0))), G.hour === 0 ? ease((s - 0.05) / 0.5) : 0); /* at night from lift-off on: the long lens would make blots of the stars of the range's sky */ H.uUp.value = dark; (H.uSky.value as THREE.Vector3).copy(G.sky); (H.uBlue.value as THREE.Vector3).fromArray(BLUE[G.hour] ?? BLUE[2]); (H.uRim.value as THREE.Vector3).fromArray(RIM[G.hour] ?? RIM[2]); (H.uLit.value as THREE.Vector3).fromArray(look.lit); (H.uShade.value as THREE.Vector3).fromArray(look.shade); (H.uSun.value as THREE.Vector3).copy(look.sun); H.uStars.value = G.hour === 0 ? 1 : G.hour === 1 ? 0.5 * dark : clamp((dark - 0.8) / 0.2); H.uDrift.value = 0.004 * tau; high.mesh.visible = H.uMix.value > 0.002;
      st.haze(mix(0.45, 0.12, clamp(centre / 40))); const open_ = ease((s - 1) / 5), moon = G.hour === 0 ? mix(1, 26, open_) : G.hour === 1 ? mix(1, 2.5, open_) : 1; scene.environmentIntensity = envWas * moon; G.sunlight(G.hour === 0 ? mix(1, 60, open_) : 1 + 1e-9); H.uGain.value = G.hour === 0 ? mix(1, 10, open_) : 1; // by night the pad is lit by lamps and the flight by nothing: the camera opens up for the rockets, as one that follows them would
      if (dt > 0 && !clouded && w > warp(c0) - 26) { clouded = true; const y0 = warp(c0), y1 = warp(c1); for (let i = 0; i < (st.low ? 14 : 34); i++) { const near = i % 7 === 0; G.puff({ x: MID_X + g(near ? 16 : 46), y: y0 + rnd() * (y1 - y0), z: ROW_Z + (near ? 4 + 14 * rnd() : -12 - 70 * rnd()), vx: g(0.5), vy: 0, vz: g(0.3), size: near ? 5 + 5 * rnd() : 9 + 12 * rnd(), grow: 0.12, life: 11, heat: 0, alpha: near ? 0.22 : 0.6 + 0.3 * rnd(), tone: [1, 1, 1], calm: 1 }); } } // the cloud: heaps of it stand in the way up, lit as the smoke of the range is lit
      // the rockets
      let fires = 0, lo = 1e9, hi = -1e9, burn = 0; mid.set(0, 0, 0);
      birds.forEach((b, i) => {
        const c = cues[i], gap = Math.max(0, a.best - a.hs[i]), onPad = s <= 0 || (a.hs[i] < 0.2 && a.t < c.out); let y = onPad ? 0.06 : yLead - most * (1 - Math.exp(-gap / Gap)) - groundY, x = b.x; const out = sayState(i, a.t, a.hs[i]), since = out ? Math.max(0, tau - (SHOW.intro + shownAt(plan, c.drop))) : -1; b.since = since; restore(b);
        if (since >= 0 && c.how === 'top') { b.group.rotation.z = b.lean * 2.3 * ease(since / 1.5); y -= 1.1 * since * since + 0.4 * since; x += b.drift * since; } // it tips over at the top of its flight, and falls away
        else if (since >= 0 && c.how === 'behind') { y -= 1.4 * since * since; b.group.rotation.z = b.lean * 0.1 * ease(since); } // still climbing, far below: it slides out of the picture
        else if (since >= 0 && c.how === 'fail') { // the motor fails: the rocket comes apart at its joint. The nose goes on for a moment and turns over, the tail spins, one fin flutters off on its own. Nothing of it hurts anybody
          y -= 1.5 * since * since; b.fore.position.set(0.5 * b.lean * since, b.home.fore + 1.9 * since - 0.9 * since * since, 0); b.fore.rotation.set(0.7 * Math.sin(2.6 * since), 0, b.lean * 3.4 * since); b.aft.position.set(-0.35 * b.lean * since, b.home.aft - 0.3 * since, 0); b.aft.rotation.set(0.5 * Math.sin(3.1 * since), 2 * since, -b.lean * (5.2 * since + 0.8 * Math.sin(4 * since)));
          b.loose.position.set(-1.3 * b.lean * since + 0.3 * Math.sin(9 * since), 0.9 * since - 0.5 * since * since, 0.5 * since); b.loose.rotation.set(11 * since, 3 * since, 7 * since);
        }
        if (since >= 0 && c.how !== 'fail' && c.how !== 'wins' && !dropped.has(i)) { dropped.add(i); if (dt > 0 && !seeking && since < 0.3) o.sound?.drop?.(clamp((x - MID_X) / 12, -1, 1)); } // it is heard to fall away, once
        b.y0 = b.y; b.y = y; b.group.position.set(x, y, ROW_Z); const seen = y > centre - half * 1.5 - 6 && y < centre + half * 1.5 + 6; b.group.visible = seen;
        const burning = s > 0 && a.t < c.out, lit = burning ? clamp(a.t / 0.2) * clamp((c.out - a.t) / 0.4 + 0.3) : 0, air = clamp(airDensity(a.hs[i]) / 1.225); b.flame.set(lit, tau + 1.7 * i, o.calm, Math.max(0.04, air)); b.flame.mesh.visible = lit > 0.01 && seen; if (since < 0) burn += lit; /* for the sound: a rocket that has dropped off is no longer heard */
        if (lit > 0.01 && seen) { fires += lit * b.flame.bright; mid.x += x * lit; mid.y += (y - 0.4 * b.flame.long) * lit; lo = Math.min(lo, x); hi = Math.max(hi, x); }
        if (dt > 0 && burning && seen) {
          // its trail: the smoke of the firing's own kind, left where the rocket was, thinner the thinner the air is
          const thin = Math.sqrt(air), deep = Math.min(1, 0.35 + b.flame.smoke.depth / 4); const way = Math.abs(y - b.y0), nMost = st.low ? 3 : 7; b.emit += Math.min(nMost, Math.max(dt * (st.low ? 13 : 30), way / (st.low ? 1.2 : 0.55))); while (b.emit >= 1) { b.emit--; const k = rnd(); G.puff({ x: x + g(0.06), y: y - way * rnd() - b.flame.long * (0.55 + 0.6 * k), z: ROW_Z + g(0.06), vx: g(0.7), vy: -(1.2 + 2.6 * rnd()), vz: g(0.7), size: 0.15 + 0.12 * rnd(), grow: 0.9 + 0.5 * rnd(), life: 2.2 + 1.4 * rnd(), heat: 0.5 * (1 - k), alpha: 0.5 * deep * thin, calm: 0.5 }); }
          if (y < 9) { b.dust += dt * (st.low ? 9 : 22); while (b.dust >= 1) { b.dust--; const ang = TAU * rnd(), v = 3 + 7 * rnd(); G.parcel({ x: x + 0.3 * Math.cos(ang), y: 0.25 + 0.5 * rnd(), z: ROW_Z + 0.3 * Math.sin(ang), vx: v * Math.cos(ang), vy: 0.4 + 1.6 * rnd(), vz: v * Math.sin(ang), r: 0.3 + 0.3 * rnd(), grow: 1 + rnd(), m: 0.45 * deep * (0.5 + rnd()), life: 9 + 9 * rnd(), soot: 0, lift: 0.5 + 1.2 * rnd() }); } } // on the pad the jet strikes the plate, and the smoke rolls out to all sides
          if (!b.lit) { b.lit = true; for (let k = 0; k < (st.low ? 5 : 12); k++) { const ang = TAU * rnd(), v = 2 + 9 * rnd() ** 1.5; G.parcel({ x, y: 0.25, z: ROW_Z, vx: v * Math.cos(ang), vy: 0.4 + rnd(), vz: v * Math.sin(ang), r: 0.16 + 0.16 * rnd(), grow: 0.9 + 0.7 * rnd(), m: 0.2 * (0.5 + rnd()), life: 2 + 3 * rnd(), soot: 0.5, rise: 0 }); } } // what the first blow lifts from the apron
        }
        if (c.how === 'fail' && since >= 0 && !popped.has(i)) { popped.add(i); if (dt > 0) { for (let k = 0; k < (st.low ? 9 : 20); k++) { const ang = TAU * rnd(), v = 0.6 + 2.8 * rnd(); G.puff({ x, y: y + 0.35 * LONG, z: ROW_Z, vx: v * Math.cos(ang), vy: v * Math.sin(ang) + wake * 0.9, vz: g(1.2), size: 0.3 + 0.35 * rnd(), grow: 1.1 + 0.8 * rnd(), life: 1.8 + 1.6 * rnd(), heat: 0.7 * rnd(), alpha: 0.6, tone: [0.3, 0.29, 0.28], calm: 0.2 }); } for (let k = 0; k < 16; k++) { const ang = TAU * rnd(), v = 3 + 6 * rnd(); G.spark(x, y + 0.35 * LONG, ROW_Z, v * Math.cos(ang), v * Math.sin(ang) + 2, g(2), 0.3 + 0.9 * rnd()); } if (!seeking && since < 0.3) o.sound?.pop(clamp((x - MID_X) / 12, -1, 1)); } } // a puff of grey smoke and a few sparks, where its two halves part
        // its name and its height, beside it
        const tag = labels[i], p = V.set(x, y + LONG + 0.2, ROW_Z).project(cam), shown = seen && p.z < 1 && tau > 0.6 && (since < 0 || since < 1.4) && tau < TOTAL - 0.2; tag.hidden = !shown; if (shown) { const wpx = st.box.clientWidth, hpx = st.box.clientHeight; tag.style.transform = `translate(${((0.5 + 0.5 * p.x) * wpx).toFixed(1)}px, ${((0.5 - 0.5 * p.y) * hpx).toFixed(1)}px) translate(-50%, -100%)`; const text = out ? nth(rows[i].place) : s > 0 ? metres(a.hs[i]) : ''; if (tag.lastElementChild!.textContent !== text) tag.lastElementChild!.textContent = text; tag.classList.toggle('out', out); tag.style.opacity = since > 0.7 ? String(clamp(1 - (since - 0.7) / 0.7)) : '1'; }
      });
      if (fires > 0.01) G.glow({ x: mid.x / fires * 1, y: Math.max(0.6, mid.y / fires), z: ROW_Z }, Math.max(1, hi - lo), 0.55 * fires, o.calm); else if (s > 0) G.glow({ x: MID_X, y: 1, z: ROW_Z }, 1, 0, true); // the light of all their flames, as the range knows it: one glowing line
      if (tau >= TOTAL - SHOW.hold) showWinner(tau - (TOTAL - SHOW.hold)); if (tau >= TOTAL) ended();
      if (o.sound && dt > 0 && s > 0 && !seeking && tau < TOTAL) { if (!heard) { heard = true; o.sound.start(n); } o.sound.frame(a.t, clamp((flightTime(plan, s) - flightTime(plan, s - dt)) / dt, 0.2, 4), 30 + 0.4 * a.best, { burning: burn, air: clamp(airDensity(a.best) / 1.225), high: a.best, alone: tau >= TOTAL - SHOW.hold }); }
    };
    advance = step; show = () => st.draw(); draw = (s: number) => { step(s, 0); st.draw(); };
    dispose = () => { st.run(null); for (const b of birds) { scene.remove(b.group); b.dispose(); } scene.remove(high.mesh, gear); high.dispose(); G.clear(); G.flood(false); G.sunlight(1); scene.environmentIntensity = envWas; cam.position.copy(was.at); cam.quaternion.copy(was.turn); st.leave(); };
    /** From a moment on, as if nothing had happened before it: no smoke of theirs in the air, nobody gone. */
    reset = (from: number) => { G.clear(); popped = new Set(); dropped = new Set(); wasWarp = warp(at(from).best); wake = 0; clouded = warp(at(from).best) > warp(CLOUD[1] * top); const t = flightTime(plan, from); birds.forEach((b, i) => { b.emit = b.dust = 0; b.since = -1; b.lit = t > 0.5 && t < cues[i].out + 9; restore(b); }); heard = false; };
    layout();
  }
  /** To a moment of the picture, as if it had run up to there: the smoke of the last seconds is in the air. */
  function seek(to: number) { const goal = clamp(to, 0, TOTAL); reset?.(Math.max(0, goal - 3) - SHOW.intro); if (goal < TOTAL) { finish?.remove(); finish = null; box.classList.remove('over'); place(); if (goal < TOTAL - SHOW.hold) winner.hidden = true; } tau = Math.max(0, goal - 3); seeking = true; /* what is run through is not heard */ if (advance) for (; tau < goal - 1e-6; tau = Math.min(goal, tau + 1 / 30)) advance(tau - SHOW.intro, tau > 0 ? 1 / 30 : 0); /* the smoke of the last three seconds, without a picture of each step */ seeking = false; tau = goal; draw(tau - SHOW.intro); o.sound?.stop(); heard = true; }
  /** One picture further. `dt`: s since the last one. */
  const beat = (dt: number) => { if (tau >= TOTAL) return; if (tau < SHOW.intro - 1 && tau + dt >= SHOW.intro - 1) o.sound?.count?.(); /* the horn of the range, with the 1 of the count */ tau = Math.min(TOTAL, tau + dt); if (advance) { advance(tau - SHOW.intro, dt); show(); } else draw(tau - SHOW.intro); const sec = Math.floor(tau); if (sec !== told && tau > SHOW.intro) { told = sec; const flying = rows.filter((_, i) => flightTime(plan, tau - SHOW.intro) < cues[i].drop).length; said.textContent = flying > 1 ? `${flying} rockets are still flying.` : ''; } };
  /** The chart draws itself by its own clock. The picture at the range is drawn by the loop of the page, which asks here for each picture: while it is paused or over, the range lives on behind it. */
  function loop() { cancelAnimationFrame(frame); if (stage || closed || !playing) return; frame = requestAnimationFrame((now) => { const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; beat(dt); if (tau < TOTAL) loop(); }); }
  stage?.run((dt) => { if (closed) return; if (playing && tau < TOTAL) beat(Math.min(0.05, dt)); else { advance?.(tau - SHOW.intro, tau >= TOTAL ? Math.min(0.05, dt) : 0); show(); } });
  function close() { if (closed) return; closed = true; cancelAnimationFrame(frame); o.sound?.stop(); sized?.disconnect(); removeEventListener('keydown', keys, true); removeEventListener('resize', place); document.removeEventListener('visibilitychange', hidden); dispose(); if (box.open) box.close(); box.remove(); delete (window as unknown as { flyoffShow?: unknown }).flyoffShow; o.closed?.(seen); }
  const hidden = () => { if (document.hidden && playing && !closed) setPlaying(false); }, keys = (e: KeyboardEvent) => { if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); setPlaying(!playing); } };
  box.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); box.addEventListener('close', () => close()); addEventListener('keydown', keys, true); document.addEventListener('visibilitychange', hidden);
  const sized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { place(); resize(); if (!playing && !stage) draw(tau - SHOW.intro); }); box.showModal(); sized?.observe(stage?.box ?? frame_); const place = () => { const r = frame_.getBoundingClientRect(); document.body.style.setProperty('--fo-top', `${r.top}px`); document.body.style.setProperty('--fo-foot', `${Math.max(0, innerHeight - r.bottom)}px`); }; place(); addEventListener('resize', place); resize(); draw(-SHOW.intro); last = performance.now(); loop(); pause.focus();
  const api = { close, seek, /** For the checks: one moment, standing still. */ still(to: number) { setPlaying(false); seek(to); }, get at() { return tau; }, total: TOTAL, plan };
  (window as unknown as { flyoffShow?: typeof api }).flyoffShow = api; return api;
}
