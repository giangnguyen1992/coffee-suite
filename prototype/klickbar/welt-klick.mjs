// Prüfung: node welt-klick.mjs <playwright-core/index.mjs>. Tippen, Ziehen, Umdrehen, Öffnen auf allen drei Weltkarten, dazu die Bildrate bei 6-fach gedrosselter CPU.
const { chromium } = await import(process.argv[2]), basis = new URL('index.html', import.meta.url).href, b = await chromium.launch({ channel: 'chrome' });
const pruefe = async (w, g, vp) => {
  const n = `${w}/${g}`, p = await b.newPage({ viewport: vp, hasTouch: g === 'handy' }), sag = (t, ok) => console.log(ok ? '  ok ' : 'FEHLER', n, t); p.setDefaultTimeout(5000); p.on('pageerror', (e) => sag(e.message, false));
  try {
    await p.goto(`${basis}?zu=Bohnenkatalog&welt=${w}&theme=light`); await p.click(`.umschalter button:nth-child(${w === 'album' ? 3 : 2})`); if (w === 'globus') await p.keyboard.press('ArrowRight'); await p.waitForTimeout(w === 'globus' ? 1900 : 700);
    const land = () => p.evaluate(() => [...document.querySelectorAll('.fund h2')].find((e) => e.checkVisibility())?.firstChild.textContent ?? null), zu = () => p.click('.fund [data-tun="land:"]');
    // Tippen auf die sichtbare Mitte jeder Tüte, die ganz im Bild ist: Kommt wirklich dieses Land?
    if (w !== 'album') {
      const ziele = await p.evaluate(() => [...document.querySelectorAll('.nadel-b:not(.hinten-b) .pack')].map((e) => { const r = e.getBoundingClientRect(); return [e.parentElement.dataset.k, r.x + r.width / 2, r.y + r.height / 2, Math.round(Math.min(r.width, r.height))]; }).filter(([, x, y]) => x > 10 && x < innerWidth - 10 && y > 60 && y < innerHeight - 60).map(([k, x, y, m]) => [k, x, y, m, document.elementFromPoint(x, y)?.closest('[data-tun]')?.dataset.tun]));
      const falsch = ziele.filter(([k, , , , t]) => t !== `land:${k}`); sag(`${ziele.length} Tüten im Bild, kleinste ${Math.min(...ziele.map((q) => q[3]))} px, verdeckt: ${falsch.map((q) => `${q[0]}→${q[4]}`).join(' ') || 'keine'}`, !falsch.length);
      const [, x, y] = ziele[0]; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 90, y + 10, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500); sag('Ziehen öffnet nichts', (await land()) === null);
    }
    await p.evaluate(() => document.querySelector('[data-tun="land:ET"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))); await p.waitForTimeout(1500); sag('Äthiopien offen', (await land()) === 'Äthiopien');
    await p.click('.fund .misch button'); await p.waitForTimeout(1500); sag('Mischung springt nach Brasilien', (await land()) === 'Brasilien');
    await p.click('.fund .karte .vorn'); await p.waitForTimeout(800); sag('Karte dreht sich', await p.evaluate(() => !!document.querySelector('.fund .karte.um'))); await p.click('.fund .karte.um .umdrehen'); await p.waitForTimeout(700);
    await zu(); await p.waitForTimeout(1100); sag('Schließen', (await land()) === null);
    await p.click('.umschalter button:first-child'); await p.waitForTimeout(600); await p.click('[data-tun="karte:kiruna"]'); await p.waitForTimeout(800); await p.click('.karte.um [data-tun="hin:KE"]'); await p.waitForTimeout(1700); sag('Herkunft auf der Karte führt nach Kenia', (await land()) === 'Kenia');
    await p.click('.fund .karte .vorn'); await p.waitForTimeout(800); await p.click('.fund [data-tun="oeffne:kiruna"]'); await p.click('dialog [data-tun="tausch:kiruna"]'); await p.waitForTimeout(400); sag('Kiruna aufgemacht', await p.evaluate(() => offeneBohne().id === 'kiruna'));
    const breit = await p.evaluate(() => { const e = document.querySelector('#buehne'); return e.scrollWidth - e.clientWidth; }); sag('nichts zu breit', breit <= 1);
  } catch (e) { sag(e.message.split('\n')[0], false); }
  await p.close();
};
const rate = async (w) => { const p = await b.newPage({ viewport: { width: 1280, height: 800 } }), c = await p.context().newCDPSession(p); await p.goto(`${basis}?zu=Weltkarte&welt=${w}&theme=light`); await p.waitForTimeout(1500); await c.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const r = await p.evaluate(() => new Promise((f) => { const d = [], l = ['ID', 'BR', 'ET', 'CO']; let v = performance.now(), s = v, i = 0; requestAnimationFrame(function t(n) { d.push(n - v); v = n; if (n - s > i * 1500 && i < 4) document.querySelector(`[data-tun="land:${l[i++]}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })); if (n - s < 6000) requestAnimationFrame(t); else { d.sort((a, b) => a - b); f({ bilder: Math.round(d.length / 6), p95ms: Math.round(d[Math.floor(d.length * 0.95)]), max: Math.round(d.at(-1)) }); } }); })); console.log('6× gedrosselt', w, r); await p.close(); };
if (process.argv[3] === 'rate') { await rate('reise'); await rate('globus'); } else await Promise.all(['reise', 'globus', 'album'].flatMap((w) => [pruefe(w, 'tablet', { width: 1280, height: 800 }), pruefe(w, 'handy', { width: 390, height: 780 })]));
await b.close();
