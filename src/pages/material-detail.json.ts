// The detail records of the material library: a static file (/material-detail.json) that the datasheet fetches when it
// opens. Keyed by the material key, with the citations of each record in place.
import { MATERIALS } from '../lib/materials';
import { DETAIL, SOURCES } from '../lib/matdetail';

export function GET() {
  const out = Object.fromEntries(MATERIALS.filter((m) => DETAIL[m.name]).map((m) => [m.key, { ...DETAIL[m.name], src: DETAIL[m.name].src.map((s) => SOURCES[s]) }]));
  return new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json' } });
}
