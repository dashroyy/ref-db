// Makes the pictures that a shared link shows (public/share/*.png): one for the site and one for each phase of the route.
// They use the motor drawing, the fonts and the colours of the home page, so run it again when one of those changes, or when a
// phase gets another name. It needs Playwright, which is not a dependency of the site:
//   npm run build && npm run preview, then: node scripts/share-pictures.cjs http://localhost:4321/
const { chromium } = require('playwright'), sharp = require('sharp'), path = require('path');
const OUT = path.join(__dirname, '../public/share'), url = process.argv[2] ?? 'http://localhost:4321/';
// the part of the motor that a phase is about; the other phases show the whole motor
const PARTS = { motor: ['grain', 'nozzle', 'insul'], size: ['case', 'dome'], feature: ['seal', 'dome', 'nozzle'] };

(async () => {
  const { PHASES, route } = await import('../src/data/zones.mjs');
  const cards = [{ k: 'site', title: 'Solid rocket motor and mechanical design reference', line: '' },
    ...PHASES.map((p) => ({ k: p.k, title: p.sub, dark: p.dark, line: route().filter((z) => z.phase === p.k && z.core && z.slug).slice(0, 4).map((z) => z.label).join(' · ') }))];
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
    await p.goto(url); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
    const [svg, logo] = await p.evaluate(() => [document.querySelector('.motor svg').outerHTML, document.querySelector('.site-title svg, .site-title img')?.outerHTML ?? '']);
    for (const c of cards) {
      await p.evaluate(({ c, svg, logo, parts }) => {
        document.documentElement.dataset.theme = 'dark';
        document.body.innerHTML = `<style>
          body { margin: 0; background: #070c12 !important; }
          .card { position: relative; box-sizing: border-box; width: 1200px; height: 630px; padding: 54px 64px; overflow: hidden; color: #eef3f6; font-family: 'IBM Plex Sans', sans-serif; }
          .card .top { display: flex; align-items: center; gap: 16px; font-size: 30px; font-weight: 600; letter-spacing: 0.02em; }
          .card .top :is(svg, img) { width: 46px; height: 46px; } .card .top b { font-family: 'IBM Plex Mono', monospace; font-weight: 600; } .card .top i { font-style: normal; color: #fc3d21; }
          .card h1 { max-width: 1000px; margin: 26px 0 0; font-size: ${c.line ? 78 : 60}px; font-weight: 600; line-height: 1.06; letter-spacing: -0.028em; color: #fff; }
          .card p { display: flex; align-items: center; gap: 14px; margin: 18px 0 0; font-size: 28px; color: #b9c7d0; } .card p u { width: 15px; height: 15px; border-radius: 50%; background: ${c.dark}; }
          .card .draw { position: absolute; left: ${c.line ? 150 : 170}px; bottom: ${c.line ? -8 : 4}px; width: ${c.line ? 900 : 860}px; } .card .draw svg { display: block; width: 100%; height: auto; overflow: visible; }
          .card .draw a { ${c.line ? 'display: none;' : ''} text-decoration: none; } .card .draw a text { font: 600 17px 'IBM Plex Sans'; fill: #eef3f6; } .card .draw a line { stroke: #8fa3af; } .card .draw a circle { fill: #fff; }
          .card .draw [data-p] { opacity: ${parts ? 0.5 : 1}; } ${(parts ?? []).map((x) => `.card .draw [data-p='${x}']`).join(', ') || '.none'} { opacity: 1 !important; }
        </style><div class="card"><div class="top">${logo}<b>REF<i>·</i>DB</b></div><h1></h1>${c.line ? '<p><u></u><span></span></p>' : ''}<div class="draw">${svg}</div></div>`;
        document.querySelector('.card h1').textContent = c.title; if (c.line) document.querySelector('.card p span').textContent = c.line;
      }, { c, svg, logo, parts: PARTS[c.k] });
      await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
      // a palette makes the file a third of the size
      await sharp(await p.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 630 } })).png({ palette: true, quality: 92, effort: 10 }).toFile(path.join(OUT, `${c.k}.png`));
      console.log(`${c.k}.png`);
    }
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
