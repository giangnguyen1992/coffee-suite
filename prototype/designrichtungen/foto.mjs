// Prüfung: node foto.mjs <Pfad zu playwright-core> <Zielordner>. Klickt den Ablauf durch und macht Bilder.
const { chromium } = (await import(process.argv[2])).default;
const b = await chromium.launch({ channel: 'chrome' }), ziel = process.argv[3];
const basis = new URL('index.html', import.meta.url).href;
const seite = async (o = {}) => {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 800 }, ...o })).newPage();
  p.on('pageerror', (e) => console.log('FEHLER', e.message));
  return p;
};
const bilder = [['start', 'screen=start&theme=light'], ['aktiv', 'screen=start&status=aktiv&theme=dark'], ['shot', 'screen=shot&t=18&pause&theme=light'], ['shot-d', 'screen=shot&t=30&pause&theme=dark']];
await Promise.all(['cafe', 'messgeraet', 'verspielt'].flatMap((v) => [
  ...bilder.map(async ([n, q]) => {
    const p = await seite();
    await p.goto(`${basis}?variant=${v}&${q}`); await p.evaluate(() => document.fonts.ready); await p.keyboard.press('h'); await p.waitForTimeout(900);
    await p.screenshot({ path: `${ziel}/${v}-${n}.png` });
  }),
  (async () => {
    const p = await seite({ reducedMotion: 'reduce', colorScheme: 'light' });
    await p.goto(`${basis}?variant=${v}`);
    const gesperrt = await p.locator('[data-waehle-getraenk=flat]').isDisabled();
    await p.setViewportSize({ width: 1512, height: 860 }); await p.click('[data-waehle-person=helena]'); await p.waitForTimeout(100); await p.screenshot({ path: `${ziel}/${v}-k1.png` });
    await p.click('[data-waehle-getraenk=flat]'); const s1 = await p.getAttribute('#buehne', 'data-status');
    await p.waitForTimeout(1600); const s2 = await p.getAttribute('#buehne', 'data-status');
    await p.click('[data-tun=tempo]'); await p.click('#buehne [data-tun=shot]');
    await p.waitForSelector('#buehne [data-tun=start]:visible', { timeout: 15000 }); await p.waitForTimeout(300); await p.screenshot({ path: `${ziel}/${v}-k2.png` });
    const g = await p.locator('.g').first().innerText();
    const laufend = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    const klein = await p.evaluate(() => [...document.querySelectorAll('#buehne button')].filter((x) => x.offsetParent && Math.min(x.offsetHeight, x.offsetWidth) < 96).length);
    await p.click('#buehne [data-tun=start]'); const s3 = await p.getAttribute('#buehne', 'data-status');
    console.log(v, { gesperrt, s1, s2, s3, g, laufend, klein });
  })(),
]));
await b.close();
