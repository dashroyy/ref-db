// The design panel: the contract or the sandbox, the dimensions of the selected part, and the cross-section of the charge
// with handles to drag. It owns the design; looktest.ts redraws the motor when the design changes.
import { CASE_METALS, CHOICES, CONTRACT, SANDBOX, boltRoom, caseLimit, boltSizes, choose, evaluate, fieldsOf, getField, nameIt, paintIt, rangeOf, randomDesign, readDesign, review, setBolts, setField, setPort, sizeThroat, toContract, type ChoiceKey, type Field, type Review } from '../lib/game/contract.ts';
import { LOOK_MOTOR, grainOd, metalOf, propOf, type MotorDesign } from '../lib/game/motor.ts';
import { BOLT_CLASS, PAINTS } from '../lib/game/stock.ts';
import { LESSONS, type Lesson, type Seen } from '../lib/game/lessons.ts';
import { lessonDone } from './learn.ts';
import type { BurnBack } from '../lib/grain.ts';
import type { PartKey } from './geometry.ts';
import { bandOf, secs } from '../lib/game/view.ts';
import { turbo } from './studio.ts';
import { label } from './icons.ts';

/** What can be picked in the list: the drawn parts, and two that are not one part. */
export type Item = PartKey | 'motor' | 'propellant';

export const h = <K extends keyof HTMLElementTagNameMap>(tag: K, o: Partial<Omit<HTMLElementTagNameMap[K], 'style' | 'children'>> & Record<string, unknown> = {}, ...kids: (Node | string)[]) => {
  const e = document.createElement(tag); for (const [k, v] of Object.entries(o)) if (k.includes('-') || k === 'role') e.setAttribute(k, String(v)); else (e as unknown as Record<string, unknown>)[k] = v; e.append(...kids); return e;
};
const byId = (id: string) => document.getElementById(id)!;
const KEY = 'refdb-motor-lab';

export interface PanelHooks { change(d: MotorDesign, dragging: boolean): void; mode(sandbox: boolean): void; site: string; timeOf(y: number): number; end(): number; select(p: Item): void; seen(): Seen; lessons(): void }

export function makePanel(hooks: PanelHooks) {
  const saved = (() => { try { const s = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { contract: readDesign(s.contract), sandbox: readDesign(s.sandbox), mode: s.mode, lesson: LESSONS.find((l) => l.key === s.lesson) ?? null, kept: readDesign(s.kept) }; } catch { return { contract: null, sandbox: null, mode: '', lesson: null, kept: null }; } })();
  /** A contract design: the customer has fixed the diameter. */
  const plain = (d: MotorDesign | null) => toContract(d ?? SANDBOX).design;
  const designs = { contract: plain(saved.contract), sandbox: saved.sandbox ?? SANDBOX };
  let sandbox = saved.mode === 'sandbox', design = designs[sandbox ? 'sandbox' : 'contract'], past: MotorDesign[] = [], future: MotorDesign[] = [], checked: { d: MotorDesign; r: Review } | null = null, part: Item = 'motor', steady = true, bb: BurnBack | null = null, time = 0, facts: [string, string][] = [], sent: { d: MotorDesign; kept: string[] } | null = null, page = '', title = '', drag: string | null = null;
  let lesson: Lesson | null = saved.lesson, kept: MotorDesign = saved.kept ?? SANDBOX, hint = 0; // the lesson, the sandbox design from before it, and how much help is shown
  const shared = /^#d=([\w-]+)$/.exec(location.hash); if (shared) { try { const d = readDesign(JSON.parse(atob(shared[1].replace(/-/g, '+').replace(/_/g, '/')))); if (d) { designs.sandbox = design = d; sandbox = true; lesson = null; } } catch { /* not a design: ignore the link */ } }
  const save = () => { designs[sandbox ? 'sandbox' : 'contract'] = design; try { localStorage.setItem(KEY, JSON.stringify({ ...designs, mode: sandbox ? 'sandbox' : 'contract', ...(lesson ? { lesson: lesson.key, kept } : {}) })); } catch { /* private window */ } };

  const set = (d: MotorDesign, keep = true, dragging = false) => { if (d === design) return; if (keep) { past.push(design); if (past.length > 100) past.shift(); future = []; } design = d; save(); hooks.change(d, dragging); card(); if (!dragging) props(); buttons(); };
  const undo = () => { const d = past.pop(); if (d) { future.push(design); set(d, false); } }, redo = () => { const d = future.pop(); if (d) { past.push(design); set(d, false); } };
  const buttons = () => { (byId('b-undo') as HTMLButtonElement).disabled = !past.length; (byId('b-redo') as HTMLButtonElement).disabled = !future.length; };
  byId('b-undo').onclick = undo; byId('b-redo').onclick = redo;
  addEventListener('keydown', (e) => { if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).closest('input[type=text]')) return; const k = e.key.toLowerCase(); if (k === 'z' || k === 'y') { e.preventDefault(); (k === 'y' || e.shiftKey ? redo : undo)(); } });
  const setMode = (v: boolean) => { save(); sandbox = v; design = designs[v ? 'sandbox' : 'contract']; past = []; future = []; save(); hooks.mode(v); hooks.change(design, false); card(); props(); buttons(); };
  byId('m-contract').onclick = () => setMode(false); byId('m-sandbox').onclick = () => setMode(true);

  /** The sandbox design goes to the contract, at the customer's diameter. Undo brings the old contract design back. */
  const send = () => { const old = designs.contract, { design: d, kept } = toContract(design); designs.contract = d; sent = { d, kept }; setMode(false); if (old !== d) past.push(old); buttons(); byId('card').parentElement!.scrollTop = 0; };

  /** Put a design in the sandbox. It ends a lesson. */
  const toSandbox = (d: MotorDesign) => { const old = designs.sandbox; if (sandbox) design = d; lesson = null; designs.sandbox = d; setMode(true); if (old !== d) past.push(old); buttons(); };
  const learn = (key: string) => { const l = LESSONS.find((q) => q.key === key); if (!l) return; if (!lesson) kept = sandbox ? design : designs.sandbox; lesson = l; hint = 0; if (sandbox) design = l.start; designs.sandbox = l.start; setMode(true); hooks.select(l.part as Item); byId('card').parentElement!.scrollTop = 0; };
  const leave = () => { if (sandbox) design = kept; designs.sandbox = kept; lesson = null; setMode(true); };
  const lessonCard = (l: Lesson, box: HTMLElement, state: HTMLElement, act: HTMLButtonElement) => {
    const s = hooks.seen(), goals = l.goals.map((g) => ({ g, ok: g.ok(s) })), met = goals.filter((g) => g.ok).length, all = met === goals.length, i = LESSONS.indexOf(l), next = LESSONS[i + 1]; if (all) lessonDone(l.key);
    box.append(h('div', { className: 'head' }, h('small', {}, `Lesson ${i + 1} of ${LESSONS.length}`), h('button', { type: 'button', className: 'quiet', textContent: 'Leave', title: 'Back to your own sandbox design', onclick: leave })), h('h2', {}, l.title), h('p', {}, l.task),
      h('div', { className: 'checks goals' }, ...goals.map(({ g, ok }) => h('div', { className: `todo ${ok ? 'ok' : ''}` }, h('span', { className: 'ck', textContent: ok ? '✓' : '·', 'aria-label': ok ? 'met' : 'not met' }), h('span', {}, g.label), h('span', { className: 'n' }, g.now(s))))));
    if (all) box.append(h('div', { className: 'note done' }, h('p', {}, h('b', {}, 'Done. '), l.why), h('a', { href: `${hooks.site}${l.page}/`, target: '_blank', rel: 'noopener' }, 'Read more')));
    else { if (hint) box.append(h('div', { className: 'note' }, h('p', {}, l.hint))); box.append(h('div', { className: 'row' }, h('button', { type: 'button', textContent: hint ? 'Show an answer' : 'Give me a hint', onclick: () => { if (hint) set(l.answer); else { hint = 1; card(); } } }), h('button', { type: 'button', textContent: 'Start again', onclick: () => set(l.start) }))); }
    state.replaceChildren(h('span', { className: all ? 'ok' : '' }, all ? 'Every goal is met.' : `${met} of ${goals.length} goals met.`)); label(act, next ? 'Next lesson' : 'All lessons', 'learn'); act.disabled = !all; act.onclick = () => (next ? learn(next.key) : hooks.lessons());
  };

  // ---- the contract, or the sandbox ----
  const card = () => {
    byId('m-contract').setAttribute('aria-pressed', String(!sandbox)); byId('m-sandbox').setAttribute('aria-pressed', String(sandbox));
    const box = byId('card'), state = byId('state'), act = byId('b-check') as HTMLButtonElement; box.replaceChildren(); act.disabled = false;
    if (sandbox && lesson) return lessonCard(lesson, box, state, act);
    if (sandbox) {
      const random = () => set(randomDesign(Math.random));
      const link = h('button', { type: 'button', textContent: 'Copy link', title: 'A link to this design', onclick: async () => { const s = `${hooks.site.startsWith('http') ? hooks.site : location.origin + hooks.site}game/#d=${btoa(JSON.stringify(design)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`; try { await navigator.clipboard.writeText(s); link.textContent = 'Copied'; } catch { prompt('Copy this link', s); } setTimeout(() => (link.textContent = 'Copy link'), 2500); } });
      box.append(h('p', {}, 'Everything can be changed. Pick a part below, or start from a random motor.'), h('div', { className: 'row' }, h('button', { type: 'button', textContent: 'Random', onclick: random }), h('button', { type: 'button', textContent: 'Reset', onclick: () => set({ ...SANDBOX }) }), link)); state.textContent = 'When you like it, send it to be checked and scored.'; label(act, 'Send to the contract', 'send'); act.onclick = send;
      return;
    }
    const now = checked?.d === design ? checked.r : null;
    box.append(h('p', {}, h('b', {}, CONTRACT.customer), ` needs ${CONTRACT.qty} boost motors, 200 mm in diameter. The materials and the shape are up to you. Meet every line, at the lowest mass.`));
    if (sent?.d === design) box.append(h('div', { className: 'note', role: 'status' }, h('p', {}, h('b', {}, 'Your sandbox design is here.'), sent.kept.length ? ' This had to change for the contract:' : ' Nothing had to change.'), ...(sent.kept.length ? [h('ul', {}, ...sent.kept.map((k) => h('li', {}, k)))] : []), h('p', {}, 'Undo brings back the contract design you had.')));
    const LIMITS = review0.checks, list = h('div', { className: 'checks' });
    LIMITS.forEach((c0) => { const c = now?.checks.find((q) => q.key === c0.key); const head = [h('span', { className: 'ck', textContent: c ? (c.pass ? '✓' : '✕') : '·', 'aria-label': c ? (c.pass ? 'met' : 'not met') : 'not checked' }), h('span', {}, c0.label), h('span', { className: 'n' }, c ? c.value : '–', h('small', {}, c0.key === 'heat' ? `≤ ${caseLimit(design)}` : c0.limit))];
      list.append(c ? h('details', { className: c.pass ? 'ok' : 'bad' }, h('summary', {}, ...head), ...c.working.map((w) => h('p', {}, w)), h('a', { href: `${hooks.site}${c.page}/`, target: '_blank', rel: 'noopener' }, 'Open the topic page')) : h('div', { className: 'todo' }, ...head)); });
    box.append(list); label(act, 'Check the design', 'check'); act.disabled = !!now; act.onclick = () => { checked = { d: design, r: review(design) }; card(); };
    if (!now) state.textContent = checked ? 'The design has changed since the last check.' : 'Not checked yet.';
    else { const miss = now.checks.filter((c) => !c.pass).length; state.replaceChildren(h('span', { className: now.pass ? 'ok' : 'bad' }, now.pass ? 'Meets the contract' : `${miss} of ${now.checks.length} not met`), '. Scored mass ', h('b', { className: 'n' }, `${now.mass.total.toFixed(1)} kg`)); }
  };
  const review0 = review(LOOK_MOTOR); // for the labels and the limits

  // ---- the selected part ----
  const props = () => {
    const box = byId('props'), at = document.activeElement?.id; box.replaceChildren(); byId('part-t').textContent = title; byId('cross').hidden = part !== 'charge'; if (part === 'charge' && stale) { place(); draw(); }
    const pick = (id: string, label: string, options: [string, string][], value: string, on: (v: string) => void) => { const q = h('select', { id }, ...options.map(([v, t]) => h('option', { value: v, selected: v === value }, t))); q.onchange = () => on(q.value); return h('div', { className: 'field pick' }, h('label', { htmlFor: id }, label), q); };
    const stock = (key: ChoiceKey, label: string) => pick(`p-${key}`, label, Object.entries(CHOICES[key]).map(([k, m]) => [k, 'about' in m ? `${m.name.replace('Training propellant ', '')}: ${m.about.toLowerCase()}` : m.name]), design[key] ?? Object.keys(CHOICES[key])[0], (v) => set(choose(design, key, v)));
    const slider = (f: Field) => {
      const keep = part === 'motor' && steady, [min, max] = rangeOf(f, design), id = `f-${f.key}`, v = getField(design, f.key), text = h('input', { type: 'text', id, value: String(v), inputMode: 'text', autocomplete: 'off', title: 'You can type a sum, such as 120 + 2*1.5' }), slide = h('input', { type: 'range', min: String(min), max: String(max), step: String(f.step), value: String(v), 'aria-label': f.label });
      const put = () => { const n = evaluate(text.value); if (Number.isNaN(n)) { text.setAttribute('aria-invalid', 'true'); return; } text.removeAttribute('aria-invalid'); const d = setField(design, f.key, n, sandbox, keep); if (getField(d, f.key) !== getField(design, f.key)) set(d); else text.value = String(getField(design, f.key)); };
      text.onchange = put; text.onkeydown = (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); set(setField(design, f.key, getField(design, f.key) + (e.key === 'ArrowUp' ? 1 : -1) * f.step * (e.shiftKey ? 10 : 1), sandbox, keep)); } };
      // a drag always starts again from the design before it, so that rounding does not add up
      let from: MotorDesign | null = null; slide.oninput = () => { const first = !from; from ??= design; const d = setField(from, f.key, +slide.value, sandbox, keep); text.value = String(getField(d, f.key)); set(d, first, true); }; slide.onchange = () => { from = null; hooks.change(design, false); props(); };
      return h('div', { className: 'field' }, h('label', { htmlFor: id }, f.label), text, h('span', {}, f.unit), slide);
    };
    const all = fieldsOf(design, sandbox), of = (...keys: string[]) => keys.flatMap((k) => all.filter((f) => f.key === k)).map(slider), mine = all.filter((f) => f.part === part);
    if (part === 'motor') {
      const c = h('input', { type: 'checkbox', id: 'p-steady', checked: steady }); c.onchange = () => { steady = c.checked; };
      box.append(h('p', { className: 'hint' }, `Drag the handles on the motor, or set its shape here.${sandbox ? '' : ' The customer has fixed the diameter.'}`), ...of('caseOd', 'grainLength'), h('label', { className: 'tick' }, c, h('span', {}, 'Resize the nozzle too, to keep the pressure')), ...of('dome', 'throatD', 'exitD', 'coneDeg'), h('h3', {}, 'Look'), words(), pick('p-paint', 'Paint', Object.entries(PAINTS).map(([k, q]) => [k, q.name]), design.paint ?? 'bare', (v) => restyle(paintIt(design, v))));
    } else if (part === 'case') box.append(pick('p-metal', 'Material', Object.entries(CASE_METALS).map(([k, m]) => [k, m.name]), design.caseMat ?? 'd6ac', (v) => set(choose(design, 'caseMat', v))), ...mine.map(slider));
    else if (part === 'charge') box.append(pick('p-port', 'Port', [['star', 'Star'], ['circular', 'Round bore'], ['slots', 'Slotted']], design.port.kind, (v) => set(setPort(design, v as 'star'))), ...mine.map(slider), ...((design.segments ?? 1) > 1 || design.ends ? [h('p', { className: 'hint' }, 'Hot gas reaches the insulation from the start at the gaps and the burning ends, so it has to be thicker.')] : []));
    else if (part === 'propellant') { box.append(stock('propellant', 'Type'), ...mine.map(slider)); if (!sandbox) box.append(h('p', { className: 'hint' }, 'Its values can be changed in the sandbox only.')); if (design.burn || design.mix) box.append(h('button', { type: 'button', className: 'wide', textContent: `Back to the values of ${propOf(design).name.split(' ').pop()}`, onclick: () => set(choose(design, 'propellant', design.propellant ?? 'a')) })); }
    else if (part === 'closure' || part === 'plug') box.append(stock('closureMat', 'Material'), ...(part === 'closure' ? [joint()] : []));
    else if (part === 'bolts') {
      const b = design.bolts ?? SANDBOX.bolts!; box.append(joint()); if (design.joint !== 'thread') {
        const most = boltRoom(design, b.size), n = h('input', { type: 'range', id: 'p-bn', min: '4', max: String(most), step: '1', value: String(b.n) }), out = h('output', {}, String(b.n)); let first = true;
        n.oninput = () => { out.textContent = n.value; set(setBolts(design, { n: +n.value }), first, true); first = false; }; n.onchange = () => { hooks.change(design, false); props(); };
        box.append(pick('p-bs', 'Size', boltSizes(design).map((v) => [String(v), `M${v}`]), String(b.size), (v) => set(setBolts(design, { size: +v }))), pick('p-bc', 'Class', Object.keys(BOLT_CLASS).map((v) => [v, v]), b.cls, (v) => set(setBolts(design, { cls: v }))), h('div', { className: 'knob' }, h('label', { htmlFor: 'p-bn' }, 'Number'), out, n));
      }
    } else { const key = ({ insulation: 'insul', throat: 'insert', cone: 'coneMat', seal: 'sealMat' } as const)[part]; box.append(stock(key, part === 'throat' ? 'Insert' : 'Material'), ...mine.map(slider)); }
    if (part === 'propellant' || part === 'throat') box.append(h('button', { type: 'button', className: 'wide', textContent: 'Size the nozzle for 8 MPa', onclick: () => set(sizeThroat(design, 8, bb ?? undefined)) }));
    // the look changes nothing that was checked
    function restyle(d: MotorDesign) { if (checked?.d === design) checked = { ...checked, d }; if (sent?.d === design) sent = { ...sent, d }; set(d); }
    function words() { const q = h('input', { type: 'text', id: 'p-name', className: 'words', maxLength: 18, value: design.name ?? '', placeholder: 'Painted on the case', autocomplete: 'off' }); q.onchange = () => { const d = nameIt(design, q.value); if (d.name !== design.name) restyle(d); else q.value = design.name ?? ''; }; return h('div', { className: 'field pick' }, h('label', { htmlFor: 'p-name' }, 'Name'), q); }
    function joint() { return pick('p-joint', 'Held by', [['flange', 'Bolted flange'], ['thread', 'Thread in the case']], design.joint ?? 'flange', (v) => set(choose(design, 'joint', v))); }
    if (!sandbox) box.append(h('button', { type: 'button', className: 'wide', textContent: 'Copy it to the sandbox', onclick: () => { const d = design; setMode(true); toSandbox(d); } }));
    const dl = h('dl'); for (const [a, b] of facts) dl.append(h('dt', {}, a), h('dd', {}, b)); box.append(h('h3', {}, 'Result'), dl, h('a', { href: `${hooks.site}${page}/`, target: '_blank', rel: 'noopener' }, 'Open the topic page')); if (at) document.getElementById(at)?.focus();
  };

  // ---- the cross-section: colour is the time at which the flame arrives ----
  const canvas = byId('section') as HTMLCanvasElement, N = 230, ctx = canvas.getContext('2d')!, px = Math.min(2, devicePixelRatio || 1), S = Math.round(N * px); canvas.width = canvas.height = S;
  const img = ctx.createImageData(S, S), layer = document.createElement('canvas'); layer.width = layer.height = S; const lc = layer.getContext('2d')!; let when = new Float32Array(S * S), stale = true; // stale: the picture is out of date, because nobody could see it
  const scale = () => (S / 2 - 6 * px) / (design.caseOd / 2); // px per mm: the case fills the picture
  // up in the picture is +y of the motor, which is +x of the port; +z is to the right
  const place = () => {
    if (byId('cross').hidden) { stale = true; return; } stale = false; when.fill(-1); if (!bb?.map) return; const { n, h: cell, dist } = bb.map, R = grainOd(design) / 2, k = scale();
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const z = (i + 0.5 - S / 2) / k, y = (S / 2 - j - 0.5) / k; if (z * z + y * y >= R * R) continue; const u = (y + R) / cell - 0.5, v = (z + R) / cell - 0.5, a = Math.max(0, Math.min(n - 2, Math.floor(u))), b = Math.max(0, Math.min(n - 2, Math.floor(v))), fu = u - a, fv = v - b, near = dist[Math.min(n - 1, Math.round(v)) * n + Math.min(n - 1, Math.round(u))]; let q = dist[b * n + a] * (1 - fu) * (1 - fv) + dist[b * n + a + 1] * fu * (1 - fv) + dist[(b + 1) * n + a] * (1 - fu) * fv + dist[(b + 1) * n + a + 1] * fu * fv; if (Number.isNaN(q)) q = near; when[j * S + i] = Number.isNaN(q) ? -1 : q <= 0 ? 0 : Math.max(1e-3, hooks.timeOf(q)); }
  };
  const tipAngle = () => 0, gapAngle = () => (design.port.kind === 'star' ? Math.PI / design.port.points : design.port.kind === 'slots' ? Math.PI / design.port.slots : 0);
  const handles = (): { key: string; r: number; a: number }[] => { const p = design.port; return p.kind === 'star' ? [{ key: 'tipD', r: p.tipD / 2, a: tipAngle() }, { key: 'valleyD', r: p.valleyD / 2, a: gapAngle() }] : p.kind === 'slots' ? [{ key: 'slotD', r: p.slotD / 2, a: 0 }, { key: 'coreD', r: p.coreD / 2, a: gapAngle() }] : p.kind === 'circular' ? [{ key: 'd', r: p.d / 2, a: 0 }] : []; };
  const xy = (r: number, a: number) => [S / 2 + r * Math.sin(a) * scale(), S / 2 - r * Math.cos(a) * scale()];
  const draw = () => {
    if (stale) return; const end = hooks.end(), D = img.data, band = bandOf(end), bands = Math.max(1, end / band); byId('band').textContent = secs(band);
    for (let i = 0; i < when.length; i++) {
      const t = when[i], o = i * 4; if (t < 0) { D[o + 3] = 0; continue; }
      const gas = t <= 0 || t < time; let c: [number, number, number];
      if (gas) c = time > 0 && time < end && time - t < 0.07 && t > 0 ? [1, 0.93, 0.8] : t <= 0 ? [0.045, 0.06, 0.075] : [0.1, 0.075, 0.07];
      else {
        // a dark line between two bands, smoothed over about a point of the screen, and a thicker one at every fifth
        const s = t / band, b = Math.floor(s), right = i % S < S - 1 && when[i + 1] > 0 ? when[i + 1] : t, under = i + S < when.length && when[i + S] > 0 ? when[i + S] : t, slope = Math.max(1e-4, Math.hypot(right - t, under - t) / band), n = Math.round(s), k = slope > 0.6 ? 1 : Math.min(1, Math.max(0.3, Math.abs(s - n) / slope / px - (n % 5 ? 0 : 0.4) + 0.3)); c = turbo(0.06 + (0.88 * (b + 0.5)) / bands); c = [c[0] * k, c[1] * k, c[2] * k];
      }
      D[o] = c[0] * 255; D[o + 1] = c[1] * 255; D[o + 2] = c[2] * 255; D[o + 3] = 255;
    }
    lc.putImageData(img, 0, 0); ctx.clearRect(0, 0, S, S); ctx.drawImage(layer, 0, 0);
    const k = scale(), ring = (r: number, w: number, c: string) => { ctx.beginPath(); ctx.arc(S / 2, S / 2, r * k, 0, 7); ctx.lineWidth = Math.max(px, w * k); ctx.strokeStyle = c; ctx.stroke(); };
    ring(grainOd(design) / 2 + design.insulation / 2, design.insulation, '#30363c'); ring(design.caseOd / 2 - design.wall / 2, design.wall, '#c3ced6');
    // the time beside every fifth line, along the longest way that the flame has
    let far = 0, best = -1; for (let q = 0; q < 72; q++) { const [x, y] = xy(grainOd(design) / 2 - 2, (q * Math.PI) / 36), v = when[Math.min(S - 1, Math.round(y)) * S + Math.min(S - 1, Math.round(x))]; if (v > best + 1e-3) { best = v; far = (q * Math.PI) / 36; } }
    ctx.font = `600 ${11 * px}px 'IBM Plex Mono', monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3 * px; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.fillStyle = '#fff';
    for (let r = 1, last = 0; r < grainOd(design) / 2 - 5 / k; r += 0.5 / k) { const [x, y] = xy(r, far), v = when[Math.round(y) * S + Math.round(x)], n = Math.floor(v / (5 * band)); if (v > 0 && n > last && n * 5 * band > time) { const s = secs(n * 5 * band); ctx.strokeText(s, x, y); ctx.fillText(s, x, y); } last = Math.max(last, n); }
    for (const q of handles()) { const [x, y] = xy(q.r, q.a); ctx.beginPath(); ctx.arc(x, y, 5.5 * px, 0, 7); ctx.fillStyle = drag === q.key ? '#ff5a3d' : '#fff'; ctx.fill(); ctx.lineWidth = 2 * px; ctx.strokeStyle = '#0b1118'; ctx.stroke(); }
  };
  const mouse = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * S, ((e.clientY - b.top) / b.height) * S]; };
  canvas.onpointerdown = (e) => { const [x, y] = mouse(e), near = handles().map((q) => { const [a, b] = xy(q.r, q.a); return { q, d: Math.hypot(a - x, b - y) }; }).sort((a, b) => a.d - b.d)[0]; if (!near || near.d > 22 * px) return; drag = near.q.key; canvas.setPointerCapture(e.pointerId); past.push(design); future = []; hooks.select('charge'); };
  canvas.onpointermove = (e) => { if (!drag) return; const q = handles().find((f) => f.key === drag); if (!q) return; const [x, y] = mouse(e), r = ((x - S / 2) * Math.sin(q.a) - (y - S / 2) * Math.cos(q.a)) / scale(); const d = setField(design, drag, 2 * r, sandbox); if (getField(d, drag) !== getField(design, drag)) set(d, false, true); };
  canvas.onpointerup = canvas.onpointercancel = () => { if (!drag) return; drag = null; if (past[past.length - 1] === design) past.pop(); hooks.change(design, false); props(); buttons(); draw(); };

  let grabbed: MotorDesign | null = null; // the design before a drag of a handle on the motor
  return {
    /** For the handles on the motor. A drag always starts again from the design before it. */
    canShape: (key: string) => fieldsOf(design, sandbox).some((f) => f.key === key),
    shape(key: string, value: (from: MotorDesign) => number, first: boolean) { if (first) grabbed = design; const d = setField(grabbed!, key, value(grabbed!), sandbox, steady); if (d !== grabbed && getField(d, key) !== getField(design, key)) set(d, past[past.length - 1] !== grabbed, true); },
    shaped() { grabbed = null; hooks.change(design, false); props(); buttons(); },
    get design() { return design; }, get sandbox() { return sandbox; }, get metal() { return metalOf(design); }, get part() { return part; }, sandboxOn() { if (!sandbox) setMode(true); }, toSandbox, learn, get checked() { return checked?.d === design; },
    /** The review of the current design, made now if it has not been. */
    review() { if (checked?.d !== design) { checked = { d: design, r: review(design) }; card(); } return checked!.r; },
    start() { hooks.mode(sandbox); hooks.change(design, false); card(); buttons(); },
    show(p: Item, t: string, rows: [string, string][], pg: string) { part = p; title = t; facts = rows; page = pg; props(); },
    facts(rows: [string, string][]) { facts = rows; },
    burned(b: BurnBack) { bb = b; place(); draw(); }, at(t: number) { if (Math.abs(t - time) < 0.02 && t !== 0) return; time = t; draw(); }, set,
  };
}
