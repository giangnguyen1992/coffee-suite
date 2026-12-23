// Prüfung: node klick.mjs <playwright-core> <Zielordner> tablet|handy|rate. Klickt den ganzen Weg durch und misst die Bildrate gedrosselt.
const { chromium } = await import(process.argv[2]), ziel = process.argv[3], basis = new URL('index.html', import.meta.url).href;
const b = await chromium.launch({ channel: 'chrome' });
const auf = async (w, h, q = '') => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.setDefaultTimeout(6000); p.on('pageerror', (e) => console.log('FEHLER', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('KONSOLE', m.text())); await p.goto(`${basis}?theme=light&tempo=4${q}`); await p.evaluate(() => document.fonts.ready); return p; };
const weg = async (n, w, h) => {
  const p = await auf(w, h); let i = 0; const bild = async (t) => { await p.waitForTimeout(650); await p.screenshot({ path: `${ziel}/weg-${n}-${++i}-${t}.png` }); }, k = (t) => p.click(`#buehne [data-tun="${t}"], dialog[open] [data-tun="${t}"]`), schirm = () => p.getAttribute('#buehne', 'data-screen');
  await k('person:giang'); await bild('getraenke'); await k('getraenk:flat'); await p.waitForTimeout(900); await k('wahl:schlechter'); await bild('duell-regler');
  await k('wahl:besser'); await p.locator('[data-regler=staerke]').fill('-1'); await bild('duell-besser'); await k('urteil'); await bild('ergebnis'); await k('probieren'); await p.waitForTimeout(300); await p.waitForFunction(() => document.querySelector('#buehne').dataset.screen === 'bereit'); await bild('bereit-neu');
  await p.click('#leiste [data-tun=p-waage]'); await p.waitForSelector('.fertig-tafel', { timeout: 15000 }); await bild('shot-fertig'); await k('stell:gramm:1'); await k('shotfertig'); await bild('start-danach');
  const offen = await p.locator('.blase').count(); await k('person:helena'); const frage = await p.locator('dialog[open]').count(); await k('nichts');
  await p.selectOption('#p-sprung', 'Rezept mit Versionen'); await p.waitForTimeout(400); await k('version:3'); await bild('version'); await k('geh:start'); await k('geh:katalog'); await k('karte:nordlicht'); await bild('karte'); await k('karte:'); await p.waitForTimeout(700); await k('karte:kiruna'); await p.waitForTimeout(700); await k('oeffne:kiruna'); await bild('zweite-bohne'); await k('tausch:kiruna'); await k('geh:start');
  await k('gast'); await bild('gast'); await k('nimm:keks'); await k('geh:verlauf'); await k(n === 'handy' ? 'verlauf:8' : 'verlauf:8'); await bild('verlauf-pech');
  await p.selectOption('#p-sprung', 'Rezept mit Versionen'); await p.waitForTimeout(400); await k('figur'); await k('nimm:mokka'); await bild('figur');
  const klein = await p.evaluate(() => [...document.querySelectorAll('#buehne button')].filter((x) => x.offsetParent && Math.min(x.offsetHeight, x.offsetWidth) < 44).map((x) => x.dataset.tun));
  console.log(n, { offen, frage, schirm: await schirm(), klein });
};
const rate = async (a) => { const p = await auf(1280, 800, `&shot=${a}&tempo=1&zu=${encodeURIComponent('Shot, 15 s')}`), c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: 6 }); await p.waitForTimeout(800);
  const r = await p.evaluate(() => new Promise((f) => { const d = []; let v = performance.now(), s = v; requestAnimationFrame(function t(n) { d.push(n - v); v = n; if (n - s < 5000) requestAnimationFrame(t); else { d.sort((a, b) => a - b); f({ bilder: Math.round(d.length / 5), p95ms: Math.round(d[Math.floor(d.length * 0.95)]) }); } }); })); console.log('6× gedrosselt', a, r); await p.close(); };
const teil = process.argv[4];
if (teil === 'rate') for (const a of ['voll', 'berg', 'tafel']) await rate(a); else await weg(teil, ...(teil === 'handy' ? [390, 780] : [1280, 800]));
await b.close();
