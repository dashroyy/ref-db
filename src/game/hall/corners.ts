// The four machines for building a case up instead of cutting it down, each a station like the others: they are registered here, and scene.ts takes them from here.
import type { CornerKey } from '../../lib/game/hallplan.ts';
import { pressStation } from './press.ts';
import { printerStation } from './printer.ts';
import { scanStation } from './scanner.ts';
import type { Shop, Station } from './station.ts';
import { wireStation } from './wirearc.ts';

export const CORNERS: Record<CornerKey, (q: Shop) => Station> = { lpbf: printerStation, waam: wireStation, ct: scanStation, hip: pressStation };
