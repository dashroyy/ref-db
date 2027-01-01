// Makes the pictures that a shared link shows (public/share/*.png): one for the site and one for each phase of the route.
// They use the motor drawing, the fonts and the colours of the home page, so run it again when one of those changes, or when a
// phase gets another name. It needs Playwright, which is not a dependency of the site:
//   npm run build && npm run preview, then: node scripts/share-pictures.cjs http://localhost:4321/
// The last one, game.jpg, is that of the game: the firing of the home page's banner under the name. The word "game" after the address makes only this one.
const { chromium } = require('playwright'), sharp = require('sharp'), path = require('path'), fs = require('fs');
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
    for (const c of process.argv[3] === 'game' ? [] : cards) {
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
    const still = `data:image/webp;base64,${fs.readFileSync(path.join(__dirname, '../src/assets/game-firing.webp')).toString('base64')}`;
    await p.evaluate(({ still, logo }) => {
      document.documentElement.dataset.theme = 'dark';
      document.body.innerHTML = `<style>
        body { margin: 0; background: #0b0d10 !important; }
        .card { position: relative; box-sizing: border-box; width: 1200px; height: 630px; padding: 44px 60px; overflow: hidden; color: #eef3f6; font-family: 'IBM Plex Sans', sans-serif; }
        .card .fire { position: absolute; left: 0; bottom: 0; width: 1200px; height: 449px; mask-image: linear-gradient(transparent 0, #000 24%); }
        .card .top { position: absolute; right: 60px; top: 50px; display: flex; align-items: center; gap: 12px; font-size: 26px; } .card .top :is(svg, img) { width: 40px; height: 40px; } .card .top b { font-family: 'IBM Plex Mono', monospace; font-weight: 600; } .card .top i { font-style: normal; color: #fc3d21; }
        .card h1 { position: relative; margin: 0; font-size: 68px; font-weight: 600; line-height: 1.1; letter-spacing: -0.028em; color: #fff; } .card p { position: relative; margin: 14px 0 0; font-size: 31px; line-height: 1.3; color: #dfe3e6; }
      </style><div class="card"><img class="fire" src="${still}"><div class="top">${logo}<b>REF<i>·</i>DB</b></div><h1>Rocket Engineer Simulator</h1><p>Design a solid motor in 3D, have it made, and fire it. Free, in your browser.</p></div>`;
    }, { still, logo });
    await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await p.waitForTimeout(150);
    await sharp(await p.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 630 } })).jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(OUT, 'game.jpg')); console.log('game.jpg');
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
