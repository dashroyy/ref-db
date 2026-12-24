// The tone curve of the picture: from light, which has no upper end, to the colours of a screen. It is the filmic fit that three.js calls ACES,
// with half of its mixing between red, green and blue, and light brighter than white keeps more of its colour (`rich`). As the fit comes it turns bright
// orange to pale pink. So a flame goes from orange over gold to white, as in a photograph, and steel, concrete and wood keep the contrast that they had.
// It is written once here, for the shader and for the code, so that a legend and the picture show the same colour (`untone`).
type M3 = readonly (readonly [number, number, number])[]; type V3 = [number, number, number];
const MIX = 0.5, WHITE = 0.6; // WHITE: how three.js sets the exposure of this curve
const part = (m: M3): M3 => m.map((r, i) => r.map((v, j) => MIX * v + (1 - MIX) * (i === j ? 1 : 0)) as V3);
const IN = part([[0.59719, 0.35458, 0.04823], [0.076, 0.90834, 0.01566], [0.0284, 0.13383, 0.83777]]), OUT = part([[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]]);
const inverse = (m: M3): M3 => { const [[a, b, c], [d, e, f], [g, h, i]] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C; return [[A / D, (c * h - b * i) / D, (b * f - c * e) / D], [B / D, (a * i - c * g) / D, (c * d - a * f) / D], [C / D, (b * g - a * h) / D, (a * e - b * d) / D]]; };
const IN_ = inverse(IN), OUT_ = inverse(OUT), times = (m: M3, v: readonly number[]): V3 => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) as V3, TOP = 0.996; // TOP: above it the way back runs off to endless light
const encode = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055), decode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), unit = (v: number) => Math.min(1, Math.max(0, v));
// Colour that is kept in light brighter than white: from FROM on, the weaker two of red, green and blue are held back. The strongest stays, so the way back is exact
const KEEP = 0.25, FROM = 2, FULL = 7, held = (m: number) => { const t = unit((m - FROM) / (FULL - FROM)); return 1 + KEEP * t * t * (3 - 2 * t); }, bend = (c: V3, back: boolean) => { const m = Math.max(...c); return m <= FROM ? c : (c.map((v) => m * (v / m) ** (back ? 1 / held(m) : held(m))) as V3); };
/** The colour on the screen, sRGB 0–1, of an amount of light. */
export const tone = (light: readonly number[]): V3 => times(OUT, bend(times(IN, light).map((v) => Math.max(0, v / WHITE)) as V3, false).map((v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081))).map((v) => encode(unit(v))) as V3;
/** The light that comes out as this sRGB colour: a model gets the colours of its legend, and the background those of the page. A pure colour asks for a little less than no light of the other two: the picture can hold that, and the curve takes it. */
export const untone = (srgb: readonly number[]): V3 => {
  const back = (y: number) => { const a = 1 - 0.983729 * y, b = 0.0245786 - 0.432951 * y, c = -0.000090537 - 0.238081 * y; return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a); };
  return times(IN_, bend(times(OUT_, srgb.map(decode)).map((y) => back(Math.min(TOP, Math.max(0, y)))) as V3, true)).map((v) => v * WHITE) as V3;
};
const f = (v: number) => v.toFixed(7), mat = (m: M3) => `mat3(${[0, 1, 2].map((c) => m.map((r) => f(r[c])).join(', ')).join(', ')})`;
/** GLSL: `toned` makes the colour for the screen (sRGB) of a light, and `untoned` the light of such a colour. */
export const TONE_GLSL = /* glsl */ `
  float held(float m){ return 1.0 + ${f(KEEP)} * smoothstep(${f(FROM)}, ${f(FULL)}, m); }
  vec3 toned(vec3 c){ vec3 v = max(${mat(IN)} * c / ${f(WHITE)}, 0.0); float m = max(max(v.r, v.g), v.b); if (m > ${f(FROM)}) v = m * pow(v / m, vec3(held(m)));
    v = clamp(${mat(OUT)} * ((v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081)), 0.0, 1.0); return mix(1.055 * pow(v, vec3(0.4166667)) - 0.055, 12.92 * v, vec3(lessThanEqual(v, vec3(0.0031308)))); }
  vec3 untoned(vec3 s){ vec3 y = clamp(${mat(OUT_)} * mix(pow((s + 0.055) / 1.055, vec3(2.4)), s / 12.92, vec3(lessThanEqual(s, vec3(0.04045)))), 0.0, ${f(TOP)}), a = 1.0 - 0.983729 * y, b = 0.0245786 - 0.432951 * y, v = (sqrt(b * b + 4.0 * a * (0.000090537 + 0.238081 * y)) - b) / (2.0 * a);
    float m = max(max(v.r, v.g), v.b); if (m > ${f(FROM)}) v = m * pow(v / m, vec3(1.0 / held(m))); return ${mat(IN_)} * v * ${f(WHITE)}; }`;
