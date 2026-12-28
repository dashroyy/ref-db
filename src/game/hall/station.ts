// What every station of the hall gives, and what it gets from the hall.
import type * as THREE from 'three';
import type { StationKey } from '../../lib/game/hallplan.ts';
import type { V3 } from './kit.ts';
import type { Paint } from './screens.ts';
import type { Surface } from './surface.ts';
import type { Work } from './work.ts';

/** `world`: for what flies about, in the axes of the hall. `lamp`: the one small light that whoever runs may use. `room`: m along the wall. `screen`: puts a live picture on a panel. */
export interface Shop { surface: Surface; work: Work; world: THREE.Group; room: number; /** Set by a station for as long as it runs: how bright the hall is, 1 = as always. */ dim: number; /** A finished motor is looked at, and not an empty case. */ closed: boolean; lamp: { at: THREE.Vector3; color: THREE.Color; /** cd */ power: number }; screen(name: string, at: V3, lean: number, base: V3, turn: number, into: THREE.Group, size?: readonly [number, number]): void }
export interface Span3 { x: readonly [number, number]; y: readonly [number, number]; z: readonly [number, number] }
/** The place where a workpiece sits, its axis along x (drive.ts), and what the machine shows there by itself. */
export interface Seat { place: THREE.Object3D; own: readonly THREE.Object3D[] }
export interface Station {
  key: StationKey; group: THREE.Group; /** s for one round of its work, and the moment that makes the best still. */ time: number; best: number;
  /** What the picture has to show, m in its own axes, and the way from there to the camera. */ near: Span3; way: V3; /** A closer look: at what, from how far. */ close?: { at(): V3; far: number; way: V3 };
  /** s into the round at which the step is over; after it the machine only goes back. The film shows what is before it. For drive.ts: where the workpiece is, and where the tool meets it, m in its own axes. */ done?: number; seat?: Seat; tool?(): V3; /** The panel, if it does not tell enough alone: at what, from how far. */ screen?: { at: V3; far: number; way: V3 }; /** For the film (film/): the player's own part from raw to finished, `part` 0–1. Without it the film shows step(part × done). */ film?(part: number, clock: number): void;
  step(t: number, clock: number): void; /** Another station runs now. */ hide(): void; /** One short line on what is going on. */ say(): string; /** Its machine works now, and can be heard (sound/hall.ts). */ works?(): boolean; /** What stands on its panel. */ paint?: Paint; dispose(): void;
}
