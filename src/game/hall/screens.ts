// The small pictures on the panels of the machines. Each is a canvas that is painted a few times a second while its station runs. The numbers on them are what the hall shows, and no more.
import * as THREE from 'three';

export type Paint = (c: CanvasRenderingContext2D, w: number, h: number, t: number) => void;
export const FONT = "'Barlow', 'Barlow Condensed', Arial, sans-serif";
export function makeScreen(w: number, h: number, W = 384) {
  const H = Math.round((W * h) / w), canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const c = canvas.getContext('2d')!, map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const m = new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.15, 1.15, 1.15) }), mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); let last = -1;
  return { mesh, paint(f: Paint, t: number, now: number) { if (Math.abs(now - last) < 0.12) return; last = now; c.save(); f(c, W, H, t); c.restore(); map.needsUpdate = true; }, dispose() { mesh.geometry.dispose(); map.dispose(); m.dispose(); } };
}
export type Screen = ReturnType<typeof makeScreen>;
/** The frame that the panels share: a dark ground, a line at the top with the name, and rows of name and value. */
export function sheet(c: CanvasRenderingContext2D, w: number, h: number, name: string, rows: readonly (readonly [string, string])[], part?: number) {
  c.fillStyle = '#10161b'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f4a66'; c.fillRect(0, 0, w, h * 0.15); c.fillStyle = '#e6edf2'; c.font = `600 ${h * 0.095}px ${FONT}`; c.textBaseline = 'middle'; c.fillText(name, w * 0.035, h * 0.08); c.font = `500 ${h * 0.085}px ${FONT}`;
  rows.forEach(([k, v], i) => { const y = h * (0.26 + 0.135 * i); c.fillStyle = '#93a3ad'; c.textAlign = 'left'; c.fillText(k, w * 0.045, y); c.fillStyle = '#f2f6f8'; c.textAlign = 'right'; c.fillText(v, w * 0.955, y); c.fillStyle = '#26323a'; c.fillRect(w * 0.045, y + h * 0.062, w * 0.91, 1); }); c.textAlign = 'left';
  if (part !== undefined) { c.fillStyle = '#26323a'; c.fillRect(w * 0.045, h * 0.88, w * 0.91, h * 0.05); c.fillStyle = '#4aa3df'; c.fillRect(w * 0.045, h * 0.88, w * 0.91 * Math.min(1, Math.max(0, part)), h * 0.05); }
}
/** Metres in, millimetres out. */
export const mm = (x: number, digits = 0) => `${(1000 * x).toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits })} mm`;
