// Small line icons for the buttons, drawn on a 20 × 20 grid. An element with data-icon gets the icon in front of its text.
const PATHS: Record<string, string> = {
  design: 'M3 17l1-4L13.5 3.5a1.8 1.8 0 0 1 2.6 0l.4.4a1.8 1.8 0 0 1 0 2.6L7 16l-4 1zM12 5l3 3',
  make: 'M10 3.5a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM10 7.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM10 3.500V1.800M10 18.200v-1.700M3.500 10H1.800M18.200 10h-1.700M5.400 5.400L4.200 4.200M15.800 15.800l-1.200-1.200M14.600 5.400l1.200-1.200M4.200 15.800l1.200-1.200',
  fire: 'M10 2.5c.6 3-3.8 4.6-3.8 8.9a3.9 3.9 0 0 0 7.8.2c0-1.7-.8-2.7-1.2-4-1 .4-1.4 1.1-1.5 2C10.200 8 11.300 5 10 2.500zM6.500 17.500h7',
  section: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM10 3v14M10 6.500h4.500M10 10h6.500M10 13.500h4.500',
  explode: 'M8 10H2.500M5 7.500L2.500 10 5 12.500M12 10h5.500M15 7.500l2.500 2.500-2.500 2.500M10 4v12',
  sizes: 'M2.500 7h15v6h-15zM6 7v2.500M9.500 7v3.500M13 7v2.500',
  sensors: 'M8 11.500V4.500a2 2 0 0 1 4 0v7a3.500 3.500 0 1 1-4 0zM10 8v6',
  undo: 'M7 4L3.500 7.500 7 11M3.500 7.500H12a4.300 4.300 0 0 1 0 8.500H8', redo: 'M13 4l3.500 3.500L13 11M16.500 7.500H8a4.300 4.300 0 0 0 0 8.500h4',
  play: 'M6 4l10 6-10 6z', pause: 'M6.500 4v12M13.500 4v12', replay: 'M4 10a6 6 0 1 0 2-4.500M4 3.500V7h3.500', help: 'M7.500 7.500a2.600 2.600 0 1 1 3.700 2.400c-.8.4-1.200.9-1.200 1.900M10 14.800v.2M10 2.500a7.500 7.500 0 1 0 0 15 7.500 7.500 0 0 0 0-15z',
  settings: 'M3 6h8M15 6h2M3 14h2M9 14h8M13 4v4M7 12v4', random: 'M3.500 6h3l6.500 8h3.500M3.500 14h3l1.800-2.200M11 7.800L13 6h3.500M14.500 4l2 2-2 2M14.500 12l2 2-2 2', reset: 'M16 10a6 6 0 1 1-2-4.500M16 3.500V7h-3.500', link: 'M8.500 11.500l3-3M9 6l1.500-1.500a3.200 3.200 0 0 1 4.500 4.500L13.500 10.500M11 14l-1.500 1.500A3.200 3.200 0 0 1 5 11l1.500-1.500',
  learn: 'M10 5.500C8 4 5.500 3.500 2.500 3.500v11.500c3 0 5.500.5 7.500 2 2-1.500 4.500-2 7.500-2V3.500c-3 0-5.500.5-7.500 2zM10 5.500V17', report: 'M4 2.500h8.500l3.500 3.500v11.500H4zM7 9h6M7 12h6M7 15h3.500', compare: 'M3 4h5.500v12H3zM11.500 4H17v12h-5.500z',
  contracts: 'M5 3.500h10v14H5zM8 2.500h4v2.500H8zM7.500 8.500h5M7.500 11.500h5M7.500 14.500h3', batch: 'M3 6.500a1.800 1.800 0 0 1 3.600 0V15H3zM8.200 6.500a1.800 1.800 0 0 1 3.600 0V15H8.200zM13.400 6.500a1.800 1.800 0 0 1 3.600 0V15h-3.600zM2 17.500h16',
  flow: 'M2.500 7l4 2v2l-4 2M7.500 9c3-3.500 5-3.500 10-4M7.500 10h9.500M7.500 11c3 3.500 5 3.500 10 4', check: 'M4 10.500l4 4 8-9', send: 'M3 10h13M11 5l5 5-5 5', range: 'M3 16h14M5 16V8M5 9h7l4-2v4l-4-2', heat: 'M4 14c2-2-1-4 1-7M9 14c2-2-1-4 1-7M14 14c2-2-1-4 1-7', sound: 'M3.500 8v4h3l4 3.500v-11L6.500 8zM13.500 7.500a3.500 3.500 0 0 1 0 5M15.800 5.500a6.500 6.500 0 0 1 0 9', copy: 'M7 7h9.500v9.500H7zM4 13H3.500V3.500H13V4', calm: 'M3 12c2.300 0 2.300-4 4.700-4S10 12 12.300 12 14.700 8 17 8',
};
const NS = 'http://www.w3.org/2000/svg';
export function icon(name: string): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PATHS[name] ?? ''); s.append(p); return s;
}
/** The text of a button, and its icon. The icon stays as it was when none is given. */
export function label(b: HTMLElement, text: string, name = b.dataset.icon) { b.dataset.icon = name; b.replaceChildren(...(name ? [icon(name)] : []), text); }
export const addIcons = () => { for (const e of document.querySelectorAll<HTMLElement>('[data-icon]')) if (!e.querySelector('.i')) e.prepend(icon(e.dataset.icon!)); };
