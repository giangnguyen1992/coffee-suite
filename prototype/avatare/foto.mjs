// Prüfung: node foto.mjs <Pfad zu playwright-core/index.js> <Zielordner>
const { chromium } = (await import(process.argv[2])).default;
const b = await chromium.launch({ channel: 'chrome' }), ziel = process.argv[3], basis = new URL('index.html', import.meta.url).href;
for (const v of ['bande', 'winkfold', 'baukasten']) {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.on('pageerror', (e) => console.log('FEHLER', v, e.message));
  for (const s of ['start', 'gast', 'stimmung']) for (const t of s === 'gast' ? ['light'] : ['light', 'dark']) {
    await p.goto(`${basis}?variant=${v}&screen=${s}&theme=${t}`); await p.evaluate(() => document.fonts.ready); await p.keyboard.press('h'); await p.waitForTimeout(500);
    await p.screenshot({ path: `${ziel}/${v}-${s}${t === 'dark' ? '-dunkel' : ''}.png` });
  }
  // Ablauf: Gast anlegen, danach ändern
  await p.goto(`${basis}?variant=${v}&theme=light`); await p.click('#buehne [data-screen=gast]'); await p.fill('#gastname', 'Mira');
  await p.click('#buehne [data-wahl]:not([disabled]):not([aria-pressed=true])'); const name = await p.inputValue('#gastname');
  await p.click('[data-fertig]'); const n = await p.locator('[data-person]').count(); await p.click('[data-aendern]'); const w = await p.inputValue('#gastname'); await p.click('[data-fertig]');
  await p.keyboard.press('h'); await p.waitForTimeout(400); await p.screenshot({ path: `${ziel}/${v}-ablauf.png` });
  console.log(v, { name, n, w, danach: await p.locator('[data-person]').count() });
}
await b.close();
