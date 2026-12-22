// The detail record of a library material: composition, heat treatment, elongation, hardness, strength at temperature,
// resistance to stress corrosion cracking, published fatigue strength, and the sources of the values. The data are in
// src/data/matdetail.json, keyed by the exact name in src/data/materials.json. The datasheet fetches them from
// /material-detail.json when it opens, so no other page carries them. A field that no public source gives is absent.
import data from '../data/matdetail.json' with { type: 'json' };

import type { Detail, Source } from './matdetail-text.ts';
export * from './matdetail-text.ts';

export const DETAIL = data.detail as unknown as Record<string, Detail>;
export const SOURCES = data.sources as Record<string, Source>;
