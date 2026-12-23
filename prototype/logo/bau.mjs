// PROTOTYP. node bau.mjs schreibt die SVG-Dateien nach svg/ und daraus index.html, das per Doppelklick aufgeht.
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { LOGOS } from './logos.mjs';
const hier = new URL('.', import.meta.url), uri = (s) => 'data:image/svg+xml,' + encodeURIComponent(s);
mkdirSync(new URL('svg/', hier), { recursive: true });
const koerper = readFileSync(new URL('../klickbar/koerper.js', hier), 'utf8');
const figur = new Function(`${koerper}; return (k, dunkel) => { const b = KOERPER[k], s = schatten(b.h); return '<svg viewBox="0 0 220 236" style="--glieder:' + (dunkel ? '#e9e2ff' : '#1c1340') + '" aria-hidden="true">' + b.svg(b.h, s) + gesicht(b.g, 'wartet', b.h).replace(/<circle class="lid"[^>]*>/g, '') + '</svg>'; }`)();
const T = [['hell', false], ['dunkel', true]], bild = (s, k, alt = '') => `<img class="${k}" src="${uri(s)}" alt="${alt}">`;
const spalten = Object.entries(LOGOS).map(([id, l], i) => {
  const d = {}; for (const [t, dk] of T) for (const art of ['wort', 'icon', 'favicon']) { d[art + t] = l[art](dk); writeFileSync(new URL(`svg/${id}-${art}-${t}.svg`, hier), d[art + t]); }
  const zeile = (titel, f) => `<h3>${titel}</h3><div class="paar">${T.map(([t, dk]) => `<div class="feld ${t}">${f(t, dk)}</div>`).join('')}</div>`;
  return `<section aria-labelledby="${id}"><h2 id="${id}"><b>${'ABC'[i]}</b> ${l.name}</h2><p>${l.idee}</p>
<h3>Schriftzug</h3><div class="stapel">${T.map(([t]) => `<div class="feld ${t} wort">${bild(d['wort' + t], 'schrift', 'Bohnzo')}</div>`).join('')}</div>
${zeile('App-Icon', (t) => `<div class="app gross">${bild(d['icon' + t], '')}<span>Bohnzo</span></div><div class="reihe"><div class="app"><i></i><span>Kalender</span></div><div class="app">${bild(d['icon' + t], '')}<span>Bohnzo</span></div></div>`)}
${zeile('Favicon, 16 px', (t) => `<div class="leiste"><div class="tab">${bild(d['favicon' + t], '')}<span>Bohnzo</span></div></div><canvas width="16" height="16" data-src="${uri(d['favicon' + t])}" role="img" aria-label="Favicon vergrößert"></canvas>`)}
<button data-hell="${uri(d.faviconhell)}" data-dunkel="${uri(d.favicondunkel)}">Oben im Tab zeigen</button>
${zeile('Neben den Avataren', (t, dk) => `<div class="bande">${figur('bohne', dk)}${figur('becher', dk)}${bild(d['icon' + t], '')}</div>`)}</section>`;
}).join('\n');
writeFileSync(new URL('index.html', hier), `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Bohnzo</title><link rel="icon" href="data:,">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500..700&family=Figtree:wght@500..800&display=swap"><style>
/* PROTOTYP. Farben der App stehen in ../klickbar/farben.css (Himbeer). Der Seitenrahmen bleibt neutral. */
* { box-sizing: border-box; } body { margin: 0; padding: 20px 24px 40px; background: #ececef; color: #1c1c22; font: 500 15px/1.4 Figtree, system-ui, sans-serif; }
h1 { font: 700 26px/1.1 Fredoka, sans-serif; margin: 0 0 16px; } h2 { font: 700 22px/1.1 Fredoka, sans-serif; margin: 0 0 4px; } h2 b { color: #c0144f; } p { margin: 0 0 12px; min-height: 2.8em; } h3 { font-size: 14px; font-weight: 700; margin: 18px 0 6px; }
main { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 28px; } @media (max-width: 860px) { main { grid-template-columns: minmax(0, 1fr); } }
.hell { color-scheme: light; } .dunkel { color-scheme: dark; } .feld { background: light-dark(#ffb1cc, #1a1f73); color: light-dark(#1c2796, #ffc4d9); border-radius: 14px; overflow: hidden; min-width: 0; }
.stapel { display: grid; gap: 8px; } .wort { display: grid; place-items: center; height: 220px; padding: 14px; } .schrift { max-width: 100%; width: 100%; height: 192px; object-fit: contain; }
.paar { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .paar .feld { padding: 14px 10px; display: grid; justify-items: center; align-content: start; gap: 14px; }
.app { display: grid; justify-items: center; gap: 5px; font: 500 12px/1 system-ui, sans-serif; color: light-dark(#111, #fff); width: 64px; } .app :is(img, i) { width: 60px; height: 60px; border-radius: 14px; display: block; } .app i { background: light-dark(#fff, #3a3a44); }
.app.gross { width: auto; font-size: 15px; gap: 8px; } .app.gross img { width: 124px; height: 124px; border-radius: 28px; } .reihe { display: flex; gap: 14px; }
.paar:has(.app) .feld { background: light-dark(#dfe5ee, #15161c); } .paar:has(.tab) .feld { background: light-dark(#dee1e6, #202124); padding: 0 0 14px; }
.leiste { width: 100%; padding: 8px 8px 0; } .tab { display: flex; align-items: center; gap: 8px; background: light-dark(#fff, #3c3d41); color: light-dark(#1f1f1f, #e8e8e8); border-radius: 9px 9px 0 0; padding: 8px 10px; font: 12px/1 system-ui, sans-serif; } .tab img { width: 16px; height: 16px; }
canvas { width: 96px; height: 96px; image-rendering: pixelated; } .bande { display: flex; align-items: end; gap: 8px; width: 100%; } .bande > * { flex: 1 1 0; min-width: 0; width: 0; } .bande img { border-radius: 22%; }
button { margin-top: 8px; font: inherit; font-weight: 700; color: inherit; background: #fff; border: 1px solid #9a9aa5; border-radius: 8px; padding: 8px 14px; cursor: pointer; } button[aria-pressed=true] { background: #1c2796; color: #fff; } button:focus-visible { outline: 3px solid #c0144f; outline-offset: 2px; }
</style></head><body><h1>Drei Logos für Bohnzo</h1><main>${spalten}</main><script>
for (const c of document.querySelectorAll('canvas')) { const i = new Image(); i.onload = () => c.getContext('2d').drawImage(i, 0, 0, 16, 16); i.src = c.dataset.src; }
const dunkel = matchMedia('(prefers-color-scheme: dark)'), knoepfe = [...document.querySelectorAll('button')];
const zeig = (k) => { for (const b of knoepfe) b.setAttribute('aria-pressed', b === k); document.querySelector('link[rel=icon]').href = dunkel.matches ? k.dataset.dunkel : k.dataset.hell; };
for (const k of knoepfe) k.onclick = () => zeig(k); dunkel.onchange = () => zeig(knoepfe.find((k) => k.ariaPressed === 'true')); zeig(knoepfe[0]);
</script></body></html>`);
