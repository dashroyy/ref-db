// What the lathe shows in the film beyond its own round (cut.ts): a solid bar is turned to size, and then its bore is opened from the tail end, with the case cut open so that one sees it. Of a printed case
// only the ends are turned. A deposited one is turned from end to end, as the lathe does by itself.
import * as THREE from 'three';
import { makeOf } from '../../../lib/game/make.ts';
import { ease } from '../../../lib/game/film.ts';
import { SECTION, revolve } from '../../geometry.ts';
import { makeSpray } from '../fx.ts';
import { makeBag, type V3 } from '../kit.ts';
import { TONE } from '../shell.ts';
import type { Shop } from '../station.ts';

/** `spin`: what turns. `tube`: the part that is to size. `tail`: the live centre in the open end. `cutAt`, `doneAt`: up to where the raw bar still stands, and from where the finished tube does. `go`: a round of the lathe. */
interface Lathe { group: THREE.Group; spin: THREE.Group; tube: THREE.Mesh; tail: THREE.Group; edge: THREE.Object3D; cutAt: { value: number }; doneAt: { value: number }; carriage: THREE.Object3D; go(t: number, clock: number): void; quiet(): void; time: number }
export function latheFilm(q: Shop, o: Lathe) {
  const route = makeOf(q.work.d).route, { R, wall, L, s, Y } = q.work.size, r = R - wall; let made: { cut: THREE.Group; core: THREE.Mesh; tool: THREE.Group; chips: ReturnType<typeof makeSpray>; end: () => void } | null = null, on = false, head: V3 | null = null;
  /** Built when the film first comes to the lathe. */
  const build = () => {
    const mm = 1000, tube = new THREE.Mesh(revolve([[(-L / 2) * mm, r * mm], [(L / 2) * mm, r * mm], [(L / 2) * mm, R * mm], [(-L / 2) * mm, R * mm]], SECTION, 96), q.work.M.case), core = new THREE.Mesh(revolve([[0, 0], [mm, 0], [mm, r * mm * 0.999], [0, r * mm * 0.999]], SECTION, 96), q.work.M.case), plug = new THREE.Mesh(revolve([[(-L / 2) * mm, 0], [(L / 2) * mm, 0], [(L / 2) * mm, r * mm * 0.998], [(-L / 2) * mm, r * mm * 0.998]], undefined, 48), q.work.M.case); for (const m of [tube, core, plug]) m.castShadow = m.receiveShadow = true;
    const cut = new THREE.Group(); cut.position.y = Y; cut.add(tube, core); const b = makeBag(); b.bar('metal', 0x8b9195, 0.46 * r, L + 0.10 * s, [(L + 0.10 * s) / 2, 0, 0], 'x', { r: 0.26, seg: 32 }); b.turned('metal', 0x6d7276, [[0, 0], [-0.004 * s, 0.4 * r], [0, 0.94 * r], [0.05 * s, 0.94 * r], [0.07 * s, 0.46 * r]], [0, 0, 0], 'x', { r: 0.34, seg: 48 }); for (let i = 0; i < 3; i++) b.within([0, 0, 0], [(i * 2 * Math.PI) / 3, 0, 0], () => b.box('metal', 0xd2a53c, [0.022 * s, Math.max(0.004, 0.14 * r), 0.016 * s], [0.004 * s, 0.93 * r, 0], { r: 0.25, c: 0.001 })); b.bar('metal', TONE.steel, 0.05 * s + 0.1 * R, 0.10 * s, [L + 0.12 * s, 0, 0], 'x', { r: 0.2 });
    const tool = b.done(q.surface.M), chips = makeSpray(80, { seed: 17, hot: false, life: 0.6, speed: 1.0, way: [0.9, 0.35, 0.5], wide: 0.7, thick: 0.0055, color: 0xc9bfa6 }); tool.position.y = Y; o.group.add(cut, tool); o.spin.add(plug); q.world.add(chips.mesh); made = { cut, core, tool, chips, end: () => { for (const m of [tube, core, plug]) m.geometry.dispose(); plug.removeFromParent(); cut.removeFromParent(); tool.removeFromParent(); q.world.remove(chips.mesh); } }; made.cut.userData.plug = plug;
  }, v = new THREE.Vector3(), show = (bore: boolean) => { if (!made) return; o.spin.visible = true; (made.cut.userData.plug as THREE.Object3D).visible = !bore; made.cut.visible = made.tool.visible = bore; o.tube.visible = !bore; o.tail.visible = !bore; for (const c of o.spin.children) if (c.userData.raw) c.visible = !bore; if (!bore) made.chips.mesh.visible = false; };
  const off = () => { if (!on) return; on = false; head = null; show(false); if (made) (made.cut.userData.plug as THREE.Object3D).visible = false; };
  return {
    /** Where the tool of the film is, for the close look. */ at: () => head, off,
    film: route === 'waam' ? undefined : (part: number, clock: number) => {
      on = true; if (route === 'lpbf') { o.go(0.13 * part * o.time, clock); o.cutAt.value = -9e3; o.doneAt.value = -9e3; o.edge.visible = part < 0.97; return; }
      if (!made) build(); const out = Math.min(1, part / 0.46), bore = part > 0.50; o.go(out * o.time * 0.9999, clock); if (part > 0.46) { o.quiet(); o.carriage.position.z = 0.22 * s * ease(0.46, 0.51, part) + 0.02; o.cutAt.value = -9e3; o.doneAt.value = -9e3; o.edge.visible = false; } show(bore); if (!bore) { head = null; return; }
      const a = Math.min(1, (part - 0.53) / 0.42), deep = Math.max(0, a), x = L / 2 - L * deep; made!.core.position.x = -L / 2; made!.core.scale.x = Math.max(0.0005, 1 - deep); made!.core.visible = deep < 0.999; made!.tool.position.x = part < 0.53 ? L / 2 + 0.03 * s : part > 0.95 ? -L / 2 + 0.002 : x; made!.tool.rotation.x = clock * 8; o.spin.rotation.x = 0.35; head = [made!.tool.position.x, Y, 0.2 * r]; const cutting = a > 0 && a < 1; made!.chips.mesh.visible = cutting; o.group.localToWorld(v.set(x + 0.01, Y - 0.3 * r, 0.5 * r)); made!.chips.set(clock, v.toArray(), 0, cutting ? 1 : 0);
    },
    dispose() { made?.end(); made = null; },
  };
}
