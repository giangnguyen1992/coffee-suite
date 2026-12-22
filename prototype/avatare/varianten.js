// PROTOTYP. A, B und C unterscheiden sich darin, was ein Avatar ist, wie man zu ihm kommt und ob sein Gesicht mitspielt.
const STIMMUNG = {
  wartet: 'Wartet', laeuft: 'Shot läuft', fragt: 'Duell-Frage', sieg: 'Duell gewonnen', pech: 'Shot verunglückt', schlaeft: 'Tablet ruht',
};
const svg = (innen, st = 'wartet') => `<svg class="fig s-${st}" viewBox="0 0 220 236" aria-hidden="true"><g class="bewegt">${innen}</g></svg>`;
const zufall = (l) => l[Math.floor(Math.random() * l.length)];
const wink = (o, x, y, w) => Winkfold.renderAvatarSvg({ motion: document.documentElement.hasAttribute('data-ruhig') ? 'off' : 'always', size: w, ...o }).replace('<svg ', `<svg x="${x}" y="${y}" `);

const VARIANTEN = {
  bande: {
    name: 'A: Kaffeebande', kurz: 'Eigene Figuren. Jede gibt es nur einmal, man sucht sich eine aus.',
    vorgabe: { giang: 'bohne', helena: 'tropfen', jonas: 'wuerfel' },
    neu: (vergeben) => Object.keys(KOERPER).find((k) => !vergeben.includes(k)),
    fig(k, st) { const b = KOERPER[k]; return svg((st === 'sieg' ? armeSieg(b.arme) : '') + b.svg(b.h, schatten(b.h)) + gesicht(b.g, st ?? 'wartet', b.h), st); },
    gast: (z) => `<h1>Welche Figur bist du?</h1><div class="casting">${Object.entries(KOERPER).map(([k, b]) => {
      const wer = z.personen.find((p) => p.id !== z.wer && p.av.bande === k);
      return `<button data-wahl="${k}" aria-pressed="${z.entwurf === k}" ${wer ? 'disabled' : ''}>${VARIANTEN.bande.fig(k, wer ? 'schlaeft' : z.entwurf === k ? 'sieg' : 'wartet')}<span>${wer ? wer.name : b.name}</span></button>`;
    }).join('')}</div>
    <div class="stand"><input id="gastname" maxlength="12" autocomplete="off" aria-label="Name" placeholder="${KOERPER[z.entwurf].name}" value="${z.name}"><button class="weiter" data-fertig>Das bin ich</button></div>`,
    wahl(z, k) { z.entwurf = k; },
    ersatz: (e) => KOERPER[e].name,
  },
  winkfold: {
    name: 'B: Winkfold pur', kurz: 'Fertige Figuren aus der Bibliothek. Der Name bestimmt die Figur.',
    vorgabe: {}, neu: (_, name) => VARIANTEN.winkfold.ausName(name || 'Gast', 0), paket: 'bauhaus',
    ausName: (name, n) => Winkfold.resolveAvatar({ name: n ? `${name} ${n}` : name, variant: VARIANTEN.winkfold.paket }).id,
    fig: (id, st) => svg(wink({ avatar: id }, 20, 38, 184), st),
    gast: (z) => `<h1>Wie heißt du?</h1><div class="taufe"><section><input id="gastname" maxlength="12" autocomplete="off" aria-label="Name" placeholder="Name" value="${z.name}"><p>Deine Figur entsteht aus deinem Namen.</p><button class="zwei" data-wahl="nochmal">Andere Figur</button></section><div id="gross">${VARIANTEN.winkfold.fig(z.entwurf, 'wartet')}</div></div>
    <div class="stand"><div class="pakete">${['bauhaus', 'blots', 'blocks', 'doodles', 'pixels', 'profiles', 'bloom', 'stamps'].map((p) => `<button data-wahl="paket:${p}" aria-pressed="${VARIANTEN.winkfold.paket === p}">${p}</button>`).join('')}</div><button class="weiter" data-fertig>Fertig</button></div>`,
    wahl(z, k) {
      if (k.startsWith('paket:')) { this.paket = k.slice(6); for (const p of z.personen) p.av.winkfold = this.ausName(p.name, 0); z.wurf = 0; } else {
        // Weiterwürfeln, bis wirklich eine andere Figur kommt
        const alt = z.entwurf; do z.wurf++; while (this.ausName(z.name || 'Gast', z.wurf) === alt && z.wurf < 99);
      }
      z.entwurf = this.ausName(z.name || 'Gast', z.wurf);
    },
    tippt(z) { z.wurf = 0; z.entwurf = this.ausName(z.name || 'Gast', 0); },
    ersatz: () => 'Gast',
  },
  baukasten: {
    name: 'C: Baukasten', kurz: 'Eigener Körper, Gesicht von Winkfold. Gewürfelt, dann frei änderbar.',
    vorgabe: {
      giang: { koerper: 'bohne', farbe: 'kaffee', gesicht: 'sly', kopf: 'muetze' },
      helena: { koerper: 'tropfen', farbe: 'milch', gesicht: 'mlem', kopf: 'blume' },
      jonas: { koerper: 'wuerfel', farbe: 'himmel', gesicht: 'wink', kopf: 'ohne' },
    },
    teile: { koerper: Object.keys(KOERPER), farbe: Object.keys(FARBEN), gesicht: ['mlem', 'wink', 'sly', 'nom', 'meh', 'hmph'], kopf: Object.keys(KOPF) },
    neu(vergeben = []) { // Körper und Farbe zusammen sollen nicht doppelt vorkommen
      let e; do e = Object.fromEntries(Object.entries(this.teile).map(([t, l]) => [t, zufall(l)])); while (vergeben.some((v) => v.koerper === e.koerper || v.farbe === e.farbe) && vergeben.length < 6);
      return e;
    },
    stimme: { laeuft: 'starstruck', fragt: 'doubt', sieg: 'yippee', pech: 'bonk', schlaeft: 'snooze' },
    gesicht(e, st, b) {
      const f = wink({ avatar: `blots/${this.stimme[st] ?? e.gesicht}` }, b.g[0] - b.w / 2, b.g[1] - b.w * 0.36, b.w);
      return f.replace(/<circle cx="50" cy="50" r="50"[^>]*\/>/, '').replaceAll('#000000', e.farbe === 'kaffee' ? '#fff6ea' : TINTE);
    },
    fig(e, st) { const b = KOERPER[e.koerper], h = FARBEN[e.farbe]; return svg((st === 'sieg' ? armeSieg(b.arme) : '') + b.svg(h, schatten(h)) + this.gesicht(e, st, b) + KOPF[e.kopf](...b.k), st); },
    gast(z) {
      const e = z.entwurf, nah = { gesicht: '30 50 160 130', kopf: '0 -36 220 236' };
      const reihe = (t) => `<div class="reihe r-${t}" role="group" aria-label="${{ koerper: 'Körper', farbe: 'Farbe', gesicht: 'Gesicht', kopf: 'Kopf' }[t]}">${this.teile[t].map((w) => `<button data-wahl="${t}:${w}" aria-pressed="${e[t] === w}" aria-label="${KOERPER[w]?.name ?? w}" ${t === 'farbe' ? `style="--f:${FARBEN[w]}"` : ''}>${
        t === 'farbe' ? '<i></i>' : t === 'gesicht' ? `<svg viewBox="0 0 100 100">${this.gesicht({ ...e, gesicht: w, farbe: 'milch' }, 'wartet', { g: [50, 36], w: 100 })}</svg>` : t === 'kopf' ? (w === 'ohne' ? '–' : `<svg viewBox="-60 -56 120 90">${KOPF[w](w === 'blume' ? -36 : 0, w === 'blume' ? -24 : 0)}</svg>`) : `<svg viewBox="0 0 220 236">${KOERPER[w].svg(FARBEN[e.farbe], schatten(FARBEN[e.farbe]))}</svg>`}</button>`).join('')}</div>`;
      return `<div class="podest">${this.fig(e, 'wartet')}</div><div class="kasten">${Object.keys(this.teile).map(reihe).join('')}</div>
      <div class="stand"><input id="gastname" maxlength="12" autocomplete="off" aria-label="Name" placeholder="Name" value="${z.name}"><button class="zwei" data-wahl="wuerfeln">Würfeln</button><button class="weiter" data-fertig>Fertig</button></div>`;
    },
    wahl(z, k) { if (k === 'wuerfeln') z.entwurf = this.neu(); else { const [t, w] = k.split(':'); z.entwurf = { ...z.entwurf, [t]: w }; } },
    ersatz: () => 'Gast',
  },
};
