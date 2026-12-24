// PROTOTYP, Ticket #43. Seiten rund um das Zeugnis. Drei Fassungen des Zeugnisses über ?zeugnis=tisch|buehne|seil, umschaltbar in der schwarzen Leiste.
// Jede Fassung: ziehen, antippen oder Pfeiltasten. Gespeichert wird bei jedem Loslassen.
// Gewählt von Giang am 24.12.2026: B. Beim Nachsehen und Ändern stehen Karte und Kaufurteil dagegen nebeneinander, sonst sähe man nur die halbe Antwort.
const ZFORM = { buehne: 'B: Zwei große Schritte (gewählt)', tisch: 'A: Alles auf einen Blick', seil: 'C: Drei Seile' };
const zf = (z) => (z.zform === 'buehne' && z.zg.art !== 'neu' ? 'tisch' : z.zform);
const AX = {
  schoko: '<rect x="8" y="12" width="48" height="40" rx="6" fill="#6d2f1c"/><path d="M24 12V52M40 12V52M8 32H56" stroke="#a65a30" stroke-width="4"/>',
  beere: '<path d="M32 60C12 46 8 32 14 24C20 17 28 20 32 24C36 20 44 17 50 24C56 32 52 46 32 60Z" fill="#ee2f6b"/><path d="M32 26Q20 20 18 10Q30 10 32 20Q34 10 46 10Q44 20 32 26Z" fill="#2fae72"/><g fill="#ffd53d"><circle cx="24" cy="34" r="2.600"/><circle cx="40" cy="34" r="2.600"/><circle cx="32" cy="42" r="2.600"/></g>',
  mild: '<path d="M16 48A13 13 0 0 1 18 22A17 17 0 0 1 48 25A12 12 0 0 1 50 48Z" fill="#fff" stroke="#8fb7e8" stroke-width="4"/>',
  kraft: '<path d="M38 4L12 36H28L22 60L52 26H34Z" fill="#ffd53d" stroke="#1c1340" stroke-width="4" stroke-linejoin="round"/>',
};
const ax = (n) => `<svg class="ax" viewBox="0 0 64 64" aria-hidden="true">${AX[n]}</svg>`;
const bohnchen = (u) => ({ immer: '●●●', gern: '●', nicht: '✕' }[u]);
const vonClaude = '<i class="vonclaude">von Claude</i>';
const FARBWEISE = {
  urteil: { name: 'Kaufurteil', von: (e) => ({ immer: 'Immer wieder', gern: 'Gern mal', nicht: 'Nicht nochmal' }[e.urteil]), werte: { 'Immer wieder': 'var(--haupt)', 'Gern mal': 'var(--pk-mitte)', 'Nicht nochmal': 'none' } },
  grad: { name: 'Röstgrad', von: (e) => e.grad, werte: { hell: '#e9a860', mittel: '#a65a30', dunkel: '#5b2a1c' } },
  art: { name: 'Aufbereitung', von: (e) => e.art || 'steht nicht drauf', werte: { gewaschen: '#2a86c8', 'natürlich': '#c2407a', honey: '#e0a020', 'steht nicht drauf': 'none' } },
  land: { name: 'Herkunft', von: (e) => { const t = erdteil(e.laender); return !t || t === 'Mischung' ? 'gemischt oder unbekannt' : t; }, werte: { Amerika: '#2a86c8', Afrika: '#c2407a', Asien: '#e0a020', 'gemischt oder unbekannt': 'none' } },
};
const punktSvg = (f, u) => `<svg viewBox="0 0 40 52" aria-hidden="true">${u === 'nicht' ? `<path d="M9 15L31 37M31 15L9 37" stroke="var(--pk-rand)" stroke-width="13" stroke-linecap="round"/><path d="M9 15L31 37M31 15L9 37" stroke="${f === 'none' ? 'var(--pk-leer)' : f}" stroke-width="7" stroke-linecap="round"/>` : `<ellipse cx="20" cy="26" rx="17" ry="23" fill="${f === 'none' ? 'var(--tafel)' : f}" stroke="var(--pk-rand)" stroke-width="4"/><path d="M22 5C12 16 28 30 18 47" fill="none" stroke="var(--pk-rand)" stroke-width="4" stroke-linecap="round"/>`}</svg>`;

// Die Geschmackskarte. Punkte liegen in Prozent, deshalb passt sie sich jeder Größe an.
function gkarte({ liste, farbe = 'urteil', minis = '', ecke = null, name = '', tun = '', wahl = null, blass = null, namen = false }) {
  const F = FARBWEISE[farbe], n = liste.length, gr = n <= 12 ? 'gross' : n <= 45 ? 'mittel' : 'klein', w = { gross: 0.05, mittel: 0.036, klein: 0.026 }[gr];
  // Punkte, die sich verdecken, rücken höchstens ein kleines Stück auseinander
  const p = liste.map((e) => ({ x: e.x * 100, y: e.y * 60 })); entzerre(p, w * 100, w * 78);
  const pt = liste.map((e, i) => { const wert = F.von(e), hoch = namen && p.some((q, n) => n !== i && Math.abs(q.x - p[i].x) < 17 && p[i].y - q.y > 0 && p[i].y - q.y < 13), k = (v) => Math.max(-4, Math.min(4, v)); return `<i class="pt u-${e.urteil} ${e.traum ? 'traum' : ''} ${blass && blass !== wert ? 'blass' : ''} ${wahl === e.b ? 'an' : ''} ${hoch ? 'hoch' : ''}" data-b="${e.b}" style="left:${(p[i].x + k(p[i].ox)).toFixed(2)}%;bottom:${((p[i].y + k(p[i].oy)) / 0.6).toFixed(2)}%">${punktSvg(F.werte[wert], e.urteil)}${e.traum ? krone : ''}${namen || wahl === e.b ? `<b>${e.name ?? bohne(e.b).name}</b>` : ''}</i>`; }).join('');
  return `<div class="gkarte p-${gr}" ${tun ? `data-tun="${tun}"` : ''} data-ziel="karte" role="group" aria-label="${name || 'Geschmackskarte'}"><div class="grund"></div>
    <span class="achse a-li">${ax('schoko')}<b>schokoladig,<br>nussig</b></span><span class="achse a-re">${ax('beere')}<b>fruchtig,<br>blumig</b></span><span class="achse a-ob">${ax('kraft')}<b>kräftig</b></span><span class="achse a-un">${ax('mild')}<b>mild</b></span>
    <div class="feld">${ecke ? `<svg class="ecke" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${ecke.d}" style="transform-origin:${(ecke.x * 100).toFixed(1)}px ${((1 - ecke.y) * 100).toFixed(1)}px"/></svg>` : ''}${pt}${ecke ? `<strong class="eckschild" style="left:${Math.max(17, Math.min(83, ecke.x * 100)).toFixed(1)}%;bottom:${Math.min(88, ecke.oben * 100 + (namen ? 9 : 1)).toFixed(1)}%">Lieblingsecke</strong>` : ''}${minis}</div></div>`;
}

const zlage = (z) => { const g = z.zg; return { b: bohne(g.b), leute: g.wer.map(person), e: (p) => eintrag(p, g.b) ?? { x: null, y: null, urteil: null } }; };
const alleFertig = (z) => z.zg.wer.every((p) => fertigZ(eintrag(p, z.zg.b)));
// Kleine Figur, die an ihrem Platz stehen bleibt. Sie lässt sich weiterziehen.
const mini = (p, e, teil, stil = '', st = 'wartet') => `<button class="zfig zwerg" data-zfig="${p.id}" data-teil="${teil}" style="${stil}" aria-label="${p.name}: ${teil === 'urteil' ? urteilName(e.urteil) : stelleInWorten(e.x, e.y)}. Ziehen zum Ändern${teil === 'karte' ? ', oder Pfeiltasten' : ''}">${fig(p.figur, st)}${e.von && teil !== 'urteil' ? vonClaude : ''}</button>`;
const bank = (z) => { const { leute, e } = zlage(z), g = z.zg; return `<div class="bank" style="--n:${leute.length}">${leute.map((p) => { const x = e(p.id), voll = fertigZ(x), an = g.dran === p.id && !voll; return `<button class="zfig platzhirsch ${an ? 'an' : ''} ${voll ? 'voll' : ''}" data-zfig="${p.id}" data-teil="bank" aria-pressed="${an}" aria-label="${p.name}, ziehen oder antippen, dann das Ziel antippen">${fig(p.figur, voll ? 'sieg' : an ? 'fragt' : 'wartet', '', `figur-${p.id}`)}<span>${p.name}</span></button>`; }).join('')}</div>`; };
const erinnere = (z) => { const { b } = zlage(z), p = z.zg.dran; return `<div class="erinnerung">${tuete(b, 'schlaeft')}<ul aria-label="Was die App schon weiß">${(ERINNERUNG[p] ?? []).map((t) => `<li>${t}</li>`).join('')}</ul></div>`; };
const minisKarte = (z) => { const { leute, e } = zlage(z); return leute.map((p) => [p, e(p.id)]).filter(([, x]) => x.x !== null).map(([p, x]) => mini(p, x, 'karte', `left:${(x.x * 100).toFixed(1)}%;bottom:${(x.y * 100).toFixed(1)}%`)).join(''); };
const stufe = (z, u) => { const { leute, e } = zlage(z), da = leute.filter((p) => e(p.id).urteil === u.id); return `<div class="stufe u-${u.id}" data-ziel="urteil:${u.id}"><button class="stufenknopf" data-tun="zurteil:${u.id}"><b>${u.name}</b><i aria-hidden="true">${bohnchen(u.id)}</i></button><div class="drauf">${da.map((p) => mini(p, e(p.id), 'urteil', '', u.st)).join('')}</div></div>`; };
const hinweis = (z) => { const g = z.zg, p = person(g.dran), x = eintrag(g.dran, g.b), wer = g.wer.length > 1 ? `${p.name}: ` : '';
  if (g.art === 'bleibt') return 'Tüte leer. Wenn sich was geändert hat, zieh deine Figur.'; if (alleFertig(z)) return g.art === 'claude' ? 'Das hat Claude eingetragen. Zieh die Figur, wenn was nicht stimmt.' : 'Danke!';
  return !x || x.x === null ? (zf(z) === 'seil' ? `${wer}Wo auf dem Seil stehst du?` : `${wer}Wie schmeckt sie? Zieh dich hin oder tipp hin.`) : zf(z) === 'seil' && x.y === null ? `${wer}Und wie kräftig?` : `${wer}Würdest du sie wieder kaufen?`; };
const zfuss = (z, saat) => { const g = z.zg, offen = g.wer.filter((p) => !fertigZ(eintrag(p, g.b))), teils = offen.length && offen.length < g.wer.length;
  return `<footer class="fuss">${guss(saat)}<p aria-live="polite">${hinweis(z)}</p><div>${g.art === 'bleibt' || g.art === 'claude' ? knopf('zfertig', g.art === 'bleibt' ? 'Ja, bleibt so' : 'Passt so', 'haupt') : ''}${zf(z) === 'buehne' && z.zg.schritt === 2 && g.art === 'neu' ? knopf('zschritt:1', 'Zur Karte', 'still klein') : ''}${teils && g.art === 'neu' ? knopf('zfertig', `${person(offen[0]).name} kommt später`, 'klein') : ''}</div></footer>`; };
const zkopf = (z) => { const g = z.zg, b = bohne(g.b); return `<header class="kopf">${g.art === 'claude' ? zurueck('katalog', 'Bohnen') : `<button class="zurueck" data-tun="zspaeter">${icon('zurueck')}${g.solo ? 'Weiß nicht mehr' : 'Später'}</button>`}<h1 tabindex="-1">${g.art === 'bleibt' ? 'Bleibt’s dabei?' : g.art === 'claude' ? b.name : zf(z) === 'buehne' && g.schritt === 2 ? `${b.name} wieder kaufen?` : `Wie war ${b.name}?`}</h1></header>`; };
const frueher = (z) => juengste(z.zg.dran, z.zg.b);

const ZEUGNIS = {
  tisch: (z) => `${zkopf(z)}<section class="zg f-tisch"><div class="akte">${erinnere(z)}${bank(z)}</div>${gkarte({ liste: frueher(z), minis: minisKarte(z), tun: 'zkarte' })}<div class="stufen">${URTEILE.map((u) => stufe(z, u)).join('')}</div></section>${zfuss(z, 5)}`,
  buehne: (z) => { const zwei = z.zg.schritt === 2; return `${zkopf(z)}<section class="zg f-buehne ${zwei ? 'zwei' : 'eins'}">${zwei ? `<div class="treppe">${URTEILE.map((u) => stufe(z, u)).join('')}</div>` : gkarte({ liste: frueher(z), minis: minisKarte(z), tun: 'zkarte' })}<div class="rampe">${erinnere(z)}${bank(z)}</div></section>${zfuss(z, 3)}`; },
  seil(z) {
    const { leute, e } = zlage(z), knoten = [0.1, 0.3, 0.5, 0.7, 0.9], nah = (v) => knoten.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
    const seil = (teil, li, lt, ri, rt, stellen) => `<div class="seil3"><span class="pfahl">${li}<b>${lt}</b></span><div class="strick"><svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6Q50 22 100 6"/></svg>${stellen.map(([w, n], i) => { const q = (i + 0.5) / stellen.length, wer = leute.filter((p) => { const x = e(p.id); return teil === 'urteil' ? x.urteil === w : x[teil] !== null && nah(x[teil]) === w; }); return `<div class="knoten" style="--t:${(4 * q * (1 - q)).toFixed(2)}" data-ziel="${teil}:${w}"><button data-tun="zknoten:${teil}:${w}" aria-label="${n}"></button>${wer.map((p) => mini(p, { ...e(p.id), x: e(p.id).x ?? 0.5, y: e(p.id).y ?? 0.5 }, teil, '', teil === 'urteil' ? URTEILE.find((u) => u.id === w).st : 'wartet')).join('')}${teil === 'urteil' && w === 'gern' ? '<em>Gern mal</em>' : ''}</div>`; }).join('')}</div><span class="pfahl">${ri}<b>${rt}</b></span></div>`;
    const st = (a, b) => [[0.1, `sehr ${a}`], [0.3, `eher ${a}`], [0.5, 'dazwischen'], [0.7, `eher ${b}`], [0.9, `sehr ${b}`]];
    return `${zkopf(z)}<section class="zg f-seil"><div class="seile">${seil('x', ax('schoko'), 'schokoladig, nussig', ax('beere'), 'fruchtig, blumig', st('schokoladig', 'fruchtig'))}${seil('y', ax('mild'), 'mild', ax('kraft'), 'kräftig', st('mild', 'kräftig'))}${seil('urteil', `<span class="gross-z">${bohnchen('nicht')}</span>`, 'Nicht nochmal', `<span class="gross-z">${bohnchen('immer')}</span>`, 'Immer wieder', [['nicht', 'Nicht nochmal'], ['gern', 'Gern mal'], ['immer', 'Immer wieder']])}</div><div class="rampe">${erinnere(z)}${bank(z)}</div></section>${zfuss(z, 9)}`;
  },
};
SCREENS.zeugnis = (z) => ZEUGNIS[zf(z)](z);

// Danach: Wer hat was gesagt? Der große Moment ist die Krone für eine neue Traumbohne.
SCREENS.zeugnisfertig = (z) => {
  const { b, leute, e } = zlage(z), traum = traumVon(b.id).filter((p) => z.zg.wer.includes(p.id)), ecke = z.zg.neueEcke, fehlt = PERSONEN.filter((p) => WARTET[p.id] === b.id);
  const titel = traum.length ? (traum.length > 1 ? 'Eure Traumbohne!' : `${traum[0].name}s Traumbohne!`) : leute.every((p) => e(p.id).urteil === 'nicht') ? 'Dann eine andere' : 'Ist notiert';
  const seite = (p) => { const x = e(p.id), da = fertigZ(x); return `<div class="zeuge ${da ? '' : 'fehlt'}">${fig(p.figur, da ? URTEILE.find((u) => u.id === x.urteil).st : 'schlaeft', '', `figur-${p.id}`)}<b>${da ? urteilName(x.urteil) : `${p.name} kommt später`}</b><small>${da ? stelleInWorten(x.x, x.y) : 'Die App fragt einmal nach'}</small></div>`; };
  const alle = [...leute, ...fehlt.filter((p) => !leute.includes(p))];
  return `<header class="kopf"><button class="zurueck" data-tun="zzurueck">${icon('zurueck')}Antwort ändern</button></header><section class="urkunde" data-solo><h1 tabindex="-1">${titel}</h1>${traum.length ? '<p class="gross">Zweimal gekauft, zweimal „Immer wieder“</p>' : ''}
    <div class="runde">${alle[0] ? seite(alle[0]) : ''}<div class="ehrentuete">${traum.length ? `<span class="tkrone">${krone}</span>` : ''}${tuete(b, traum.length ? 'sieg' : 'schlaeft')}</div>${alle[1] ? seite(alle[1]) : '<div class="zeuge"></div>'}</div></section>
    <footer class="fuss">${guss(6)}<p>${b.name} steht jetzt unter „Schon getrunken“</p><div>${ecke ? knopf(`zecke:${ecke}`, `Neu: ${person(ecke).name}s Lieblingsecke`, 'klein') : ''}${knopf('geh:start', 'Fertig', 'haupt')}</div></footer>`;
};

// „Mein Geschmack“, zweiter Reiter hinter der Figur
const personReiter = (z) => `<div class="umschalter" role="group" aria-label="Seite"><button data-tun="rezeptseite" aria-pressed="${z.screen === 'rezept'}">Meine Rezepte</button><button data-tun="geschmackseite" aria-pressed="${z.screen === 'geschmack'}">Mein Geschmack</button></div>`;
SCREENS.geschmack = (z) => {
  const p = person(z.person ?? 'giang'), l = geschmackListe(p.id, z.gzahl), F = z.gfarbe ?? 'urteil', fw = FARBWEISE[F], ecke = lieblingsecke(l), s = STECKBRIEF[p.id], w = l.find((e) => e.b === z.gwahl), neu = ZEUGNISSE.filter((e) => e.p === p.id && e.tag === 'heute' && fertigZ(e)).length;
  const zaehl = {}; for (const e of l) zaehl[fw.von(e)] = (zaehl[fw.von(e)] ?? 0) + 1;
  const gruppe = (u) => { const g = l.filter((e) => e.urteil === u.id).sort((a, b) => b.traum - a.traum), auf = z.galle === u.id, zeig = auf ? g : g.slice(0, 6); return `<div class="gruppe u-${u.id}"><h3>${u.name}<small>${g.length}</small></h3><ul>${zeig.map((e) => `<li><button data-tun="gwahl:${e.b}" aria-pressed="${z.gwahl === e.b}">${bohne(e.b) ? `<span class="tt">${tuete(bohne(e.b), 'wartet')}</span>` : `<span class="tt leer">${punktSvg('var(--pk-mitte)', 'gern')}</span>`}<span><b>${e.name}${e.traum ? krone : ''}</b><small>${stelleInWorten(e.x, e.y)}</small></span></button></li>`).join('')}</ul>${g.length > 6 ? `<button class="mehr" data-tun="galle:${auf ? '' : u.id}">${auf ? 'Weniger' : `Alle ${g.length} zeigen`}</button>` : ''}</div>`; };
  const claude = `<div class="brief"><p class="absender">${fig(p.figur, 'wartet')}<span>Claude über ${p.name}</span></p><h2>${s.kopf}</h2><p>${(z.gbrief ? s.text : s.text.slice(0, 2)).join(' ')}</p><button class="mehr" data-tun="gbrief" aria-expanded="${!!z.gbrief}">${z.gbrief ? 'Weniger' : 'Ganz lesen'}</button><p class="basis2">Beruht auf ${l.length - neu} Bohnen, 20.12.${neu ? ` <b>${neu} Zeugnis ist neuer.</b> Sag Claude: „Schreib meinen Steckbrief neu.“` : ''}</p></div>`;
  return `<header class="kopf">${zurueck()}<h1 class="klein1" tabindex="-1">${p.name}</h1>${personReiter(z)}</header>
    <section class="geschmack"><div class="tafel gk"><div class="gkopf"><div class="faerben" role="group" aria-label="Punkte färben nach">${Object.entries(FARBWEISE).map(([k, f]) => `<button data-tun="gfarbe:${k}" aria-pressed="${k === F}">${f.name}</button>`).join('')}</div></div>
      ${gkarte({ liste: l, farbe: F, ecke, name: `Geschmackskarte von ${p.name}, ${l.length} Bohnen`, tun: 'gpunkt', wahl: z.gwahl, blass: z.gblass, namen: l.length <= 8 && !z.gwahl })}
      <div class="glegende">${Object.entries(fw.werte).filter(([k]) => zaehl[k]).map(([k, f]) => `<button data-tun="gblass:${k}" aria-pressed="${z.gblass === k}">${punktSvg(F === 'urteil' && k === 'Gern mal' ? f : f, F === 'urteil' && k === 'Nicht nochmal' ? 'nicht' : 'gern')}${k}<small>${zaehl[k]}</small></button>`).join('')}${F === 'urteil' ? '' : `<span class="kreuzchen">${punktSvg('none', 'nicht')}Nicht nochmal</span>`}</div>
      <p class="gwer" aria-live="polite">${w ? `<b>${w.name}</b> ${[w.roesterei, w.grad, w.art, w.laender.map(landname).join(', ')].filter(Boolean).join(', ')}. ${urteilName(w.urteil)}${w.von ? ', von Claude eingetragen' : ''}.` : ecke ? 'Tipp einen Punkt an, dann steht hier, welche Bohne es ist.' : 'Noch keine Lieblingsecke. Dafür braucht es drei Bohnen mit „Immer wieder“, die nah beieinander liegen.'}</p></div>
      ${claude}<div class="gruppen">${URTEILE.map(gruppe).join('')}</div></section>`;
};

// Mahlgrad über das Alter der Packung. Stufen, weil sich der Mahlgrad nur beim Mitrücken ändert.
function mahlgraph(id, schmal) {
  const m = MAHLWEG[id]; if (!m) return '<p>Für diese Bohne gibt es noch keinen Verlauf.</p>';
  const s = schmal ? 33 : 24, w = 760, h = schmal ? 470 : 330, alle = [...m.jetzt, ...m.davor], t0 = Math.min(...alle.map((q) => q[0])) - 1, t1 = Math.max(...alle.map((q) => q[0])) + 1, lo = Math.min(...alle.map((q) => q[1])) - 0.35, hi = Math.max(...alle.map((q) => q[1])) + 0.45, U = h - s * 2.7, x = (t) => 6 + ((t - t0) / (t1 - t0)) * (w - 12), y = (v) => s * 0.4 + ((hi - v) / (hi - lo)) * (U - s * 0.4);
  const weg = (l) => `M${x(l[0][0])} ${y(l[0][1])}` + l.slice(1).map((q) => `H${x(q[0])}V${y(q[1])}`).join(''), wert = (l, k) => l.slice(0, -1).map((q) => `<text class="${k}" x="${x(q[0]) + 5}" y="${y(q[1]) + (k === 'j' ? s * 1.2 : -s * 0.45)}">${zahl(q[1])}</text>`).join(''), e = m.jetzt.at(-1);
  return `<svg class="mahlgraph" viewBox="0 0 ${w} ${h}" style="--s:${s}px" role="img" aria-label="Mahlgrad nach Tagen seit der Röstung. Diese Tüte: ${m.jetzt.slice(0, -1).map((q) => `Tag ${q[0]} ${zahl(q[1])}`).join(', ')}. Vorige Tüte: ${m.davor.slice(0, -1).map((q) => `Tag ${q[0]} ${zahl(q[1])}`).join(', ')}.">
    ${[10, 15, 20, 25, 30].map((t) => `<path class="gitter" d="M${x(t)} 0V${U}"/><text class="t" x="${x(t)}" y="${U + s * 1.15}" text-anchor="middle">${t}</text>`).join('')}<path class="basis" d="M0 ${U}H${w}"/><text class="t" x="${w}" y="${h - 4}" text-anchor="end">Tage nach der Röstung</text>
    <path class="md" d="${weg(m.davor)}"/>${wert(m.davor, 'd')}
    <path class="mj" d="${weg(m.jetzt)}"/>${wert(m.jetzt, 'j')}<circle class="mp" cx="${x(e[0])}" cy="${y(e[1])}" r="${s * 0.42}"/></svg>`;
}
const mahlteil = (z) => `<div class="mahlteil"><div class="mahlkopf"><b>Mit jedem Tag etwas feiner</b><span class="legende"><span><i></i>diese Tüte</span><span><i class="a"></i>vorige Tüte</span></span></div>${mahlgraph(offeneBohne()?.id, z.schmal)}<p>Kleinere Zahl ist feiner. Die vorige Tüte ging am Ende bis ${zahl(14)}.</p></div>`;

// Wessen Figur noch auf ein Zeugnis wartet: Person → Bohne
const WARTET = {}, GEFRAGT = {}; // GEFRAGT: hat schon einmal „Später“ getippt, das nächste Mal ist das letzte
const kaufzeile = (b, leute) => { const l = PERSONEN.filter((p) => leute.includes(p) || ZEUGNISSE.some((e) => e.p === p.id && e.b === b.id && e.urteil)); return l.length ? `<div class="kaufzeile">${l.map((p) => { const e = ZEUGNISSE.filter((x) => x.p === p.id && x.b === b.id && x.urteil).sort((x, y) => y.nr - x.nr)[0]; return `<button data-tun="zoeffne:${b.id}:${p.id}" aria-label="${p.name}: ${e ? urteilName(e.urteil) : 'noch kein Zeugnis'}">${fig(p.figur, e ? URTEILE.find((u) => u.id === e.urteil).st : 'wartet')}<span>${e ? urteilName(e.urteil) : 'Zeugnis geben'}${e?.von ? '<small>von Claude</small>' : ''}</span></button>`; }).join('')}</div>` : ''; };

// Alles, was antippbar ist. app hat z, geh, male, zaehl.
const GESCHMACK = {
  tun(app) {
    const { z, geh, male } = app; let t = 0;
    const eckeVon = (p) => !!lieblingsecke(juengste(p));
    const oeffne = (b, wer, mehr = {}) => { UHR.weg(t); const g = { b, wer, dran: wer.find((p) => !fertigZ(eintrag(p, b))) ?? wer[0], schritt: 1, art: 'neu', solo: false, ...mehr }; g.eckeVorher = Object.fromEntries(wer.map((p) => [p, eckeVon(p)])); g.traumVorher = traumVon(b).map((p) => p.id); geh('zeugnis', { zg: g, status: null, person: null }); };
    // Nach jeder Antwort: Wer ist dran, welcher Schritt, ist alles da?
    const weiter = (p) => {
      const g = z.zg, x = eintrag(p, g.b), ohneX = g.wer.find((q) => { const e = eintrag(q, g.b); return !e || e.x === null || e.y === null; }), offen = g.wer.filter((q) => !fertigZ(eintrag(q, g.b)));
      g.dran = zf(z) === 'buehne' ? (g.schritt === 1 ? ohneX ?? offen[0] ?? p : offen[0] ?? p) : fertigZ(x) ? offen[0] ?? p : p; UHR.weg(t);
      if (g.art !== 'neu') return male();
      if (zf(z) === 'buehne' && g.schritt === 1 && !ohneX) { male(); t = UHR.nach(z.ruhig ? 300 : 900, () => { g.schritt = 2; g.dran = g.wer.find((q) => !fertigZ(eintrag(q, g.b))) ?? p; male(); if (alleFertig(z)) t = UHR.nach(1300, fertig); }); return; }
      male(); if (!offen.length) t = UHR.nach(z.ruhig ? 700 : 1500, fertig);
    };
    const fertig = () => { UHR.weg(t); const g = z.zg; for (const p of g.wer) if (!fertigZ(eintrag(p, g.b))) { if (g.solo) delete WARTET[p]; else { WARTET[p] = g.b; GEFRAGT[p] = true; } } else delete WARTET[p];
      g.neueEcke = g.wer.find((p) => !g.eckeVorher[p] && eckeVon(p)) ?? null; if (g.neueEcke) z.eckeFrisch = g.neueEcke; const neu = traumVon(g.b).find((p) => !g.traumVorher.includes(p.id)); z.feier = neu ? neu.id : null; geh('zeugnisfertig'); };
    // Landet eine Antwort, hüpft die Figur von der Bank dorthin (Tippen) oder setzt nur auf (Ziehen)
    const setze = (p, was, gezogen) => {
      const g = z.zg, x = holeEintrag(p, g.b), start = buehne.querySelector(`.platzhirsch[data-zfig="${p}"] .fig`)?.getBoundingClientRect(); Object.assign(x, was); if (x.x !== null && x.y === null && zf(z) !== 'seil') x.y = 0.5; x.von = ''; x.tag = 'heute';
      const teil = 'urteil' in was ? 'urteil' : zf(z) === 'seil' ? Object.keys(was)[0] : 'karte'; weiter(p);
      const el = buehne.querySelector(`.zwerg[data-zfig="${p}"][data-teil="${teil}"] .fig`); if (!el) return; if (z.ruhig) return void spiele(el, [{ opacity: 0 }, { opacity: 1 }], 200);
      const r = el.getBoundingClientRect(); if (!gezogen && start) spiele(el, bogen(start.left + start.width / 2 - r.left - r.width / 2, start.bottom - r.bottom, start.height / r.height, 9 * rem()), 430, { easing: 'linear' });
      spiele(el.querySelector('.wandel'), [{ transform: 'scale(1.2,.74)' }, { transform: 'scale(.92,1.1)', offset: 0.5 }, { transform: 'none' }], 340, { delay: gezogen ? 0 : 420 });
    };
    // Letzte Zeigerstelle, damit ein Tipp auf die Karte weiß, wohin
    let zx = 0, zy = 0, hand = null, sperre = 0; addEventListener('click', (e) => { if (performance.now() < sperre) { sperre = 0; e.stopImmediatePropagation(); } }, true); // der Klick nach dem Ziehen zählt nicht
    addEventListener('pointerdown', (e) => { zx = e.clientX; zy = e.clientY; }, true);
    const inKarte = (el, x, y) => { const r = el.querySelector('.feld').getBoundingClientRect(), kl = (v) => Math.max(0.02, Math.min(0.98, v)); return { x: kl((x - r.left) / r.width), y: kl((r.bottom - y) / r.height) }; };
    addEventListener('pointerdown', (e) => { const el = e.button === 0 && e.target.closest?.('[data-zfig]'); if (!el || z.screen !== 'zeugnis') return; const f = el.querySelector('.fig').getBoundingClientRect(); hand = { p: el.dataset.zfig, teil: el.dataset.teil, id: e.pointerId, x: e.clientX, y: e.clientY, el, h: f.height, ox: f.left + f.width / 2 - e.clientX, oy: f.bottom - e.clientY, finger: e.pointerType !== 'mouse' }; });
    addEventListener('pointermove', (e) => {
      if (!hand || e.pointerId !== hand.id) return; if (!hand.geist && Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < 6) return;
      if (!hand.geist) { UHR.weg(t); z.zg.dran = hand.p; if (hand.teil === 'bank') male(); hand.geist = document.createElement('div'); hand.geist.className = 'hand'; hand.geist.innerHTML = `${fig(person(hand.p).figur, 'laeuft')}<i class="fuss2"></i><p></p>`; hand.geist.style.setProperty('--hh', `${Math.max(hand.h, 9 * rem())}px`); document.body.append(hand.geist); hand.el = buehne.querySelector(`[data-zfig="${hand.p}"][data-teil="${hand.teil}"]`) ?? hand.el; hand.el.classList.add('weg'); document.documentElement.classList.add('zieht'); }
      const lupf = hand.finger ? 3 * rem() : 0, fx = e.clientX + (hand.teil === 'bank' ? 0 : hand.ox), fy = Math.min(e.clientY + hand.oy, e.clientY + 6 * rem()) - lupf; hand.geist.style.transform = `translate(${fx}px,${fy}px)`; Object.assign(hand, { fx, fy });
      const unter = (x, y) => document.elementsFromPoint(x, y).map((q) => q.closest('[data-ziel]')).find(Boolean), ziel = unter(e.clientX, e.clientY) ?? unter(fx, fy - 2); // wohin: der Finger, wo auf der Karte: die Füße
      if (ziel !== hand.ziel) { hand.ziel?.classList.remove('drueber'); ziel?.classList.add('drueber'); hand.ziel = ziel; }
      let wort = ''; const [art, w] = (ziel?.dataset.ziel ?? '').split(':'); if (art === 'karte') { const o = inKarte(ziel, fx, fy), n = nachbar(juengste(hand.p, z.zg.b), o.x, o.y); wort = `<b>${stelleInWorten(o.x, o.y)}</b>${n ? `<br>neben ${bohne(n.b).name}` : ''}`; for (const i of ziel.querySelectorAll('.pt')) i.classList.toggle('nah', i.dataset.b === n?.b); } else if (art === 'urteil') wort = `<b>${urteilName(w)}</b>`; else if (ziel) wort = `<b>${ziel.querySelector('button').getAttribute('aria-label')}</b>`;
      if (hand.wort !== wort) { hand.geist.querySelector('p').innerHTML = hand.wort = wort; }
      hand.geist.querySelector('p').classList.toggle('links', fx > innerWidth * (z.schmal ? 0.5 : 0.72)); hand.geist.querySelector('p').classList.toggle('tief', fy < 24 * rem());
    });
    const los = (e, ab) => {
      if (!hand || e.pointerId !== hand.id) return; const h = hand; hand = null; if (!h.geist) return; h.ziel?.classList.remove('drueber'); h.el.classList.remove('weg'); document.documentElement.classList.remove('zieht'); sperre = performance.now() + 80;
      const [art, w] = (ab ? '' : h.ziel?.dataset.ziel ?? '').split(':'); if (art) { app.zaehl(); setze(h.p, art === 'karte' ? inKarte(h.ziel, h.fx, h.fy) : art === 'urteil' ? { urteil: w } : { [art]: +w }, true); h.geist.remove(); return; }
      if (z.ruhig) return h.geist.remove(); const r = h.el.getBoundingClientRect(); spiele(h.geist, [{ transform: h.geist.style.transform }, { transform: `translate(${r.left + r.width / 2}px,${r.bottom}px)` }], 260).onfinish = () => h.geist.remove(); male();
    };
    addEventListener('pointerup', (e) => los(e)); addEventListener('pointercancel', (e) => los(e, true));
    addEventListener('click', (e) => { const el = e.target.closest?.('[data-zfig]'); if (!el || z.screen !== 'zeugnis') return; e.stopPropagation(); z.zg.dran = el.dataset.zfig; male(); });
    addEventListener('keydown', (e) => { const el = e.target.closest?.('[data-zfig]'), d = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key]; if (!el || !d || z.screen !== 'zeugnis' || el.dataset.teil === 'urteil') return; e.preventDefault(); const p = el.dataset.zfig, x = holeEintrag(p, z.zg.b), kl = (v) => Math.max(0.02, Math.min(0.98, v)); Object.assign(x, x.x === null ? { x: 0.5, y: 0.5 } : { x: kl(x.x + d[0]), y: kl((x.y ?? 0.5) + d[1]) }, { von: '' }); z.zg.dran = p; male(); buehne.querySelector('.fuss p').textContent = stelleInWorten(x.x, x.y); (buehne.querySelector(`.zwerg[data-zfig="${p}"]`) ?? el).focus(); });
    GESCHMACK.oeffne = oeffne; GESCHMACK.fertig = fertig;
    return {
      zkarte: () => { const el = buehne.querySelector('.gkarte'); setze(z.zg.dran, inKarte(el, zx, zy)); }, zurteil: (u) => setze(z.zg.dran, { urteil: u }), zknoten: (teil, w) => setze(z.zg.dran, teil === 'urteil' ? { urteil: w } : { [teil]: +w }),
      zschritt: (n) => { UHR.weg(t); z.zg.schritt = +n; male(); }, zfertig: fertig, zzurueck: () => geh('zeugnis', { zg: { ...z.zg, art: 'bleibt', schritt: 1 } }),
      zspaeter: () => { UHR.weg(t); const g = z.zg; for (const p of g.wer) if (g.solo) delete WARTET[p]; else { WARTET[p] = g.b; GEFRAGT[p] = true; } geh('start', { person: null, meldung: g.solo ? 'Macht nichts, dann ohne Zeugnis' : 'Okay, eure Figuren fragen nochmal' }); },
      zwartet: (p) => { const b = WARTET[p], wer = PERSONEN.map((q) => q.id).filter((q) => WARTET[q] === b), alle = wer.every((q) => fertigZ(eintrag(q, b))); oeffne(b, wer, { art: alle ? 'bleibt' : 'neu', solo: wer.every((q) => GEFRAGT[q]), dran: fertigZ(eintrag(p, b)) ? wer.find((q) => !fertigZ(eintrag(q, b))) ?? p : p }); }, zoeffne: (b, p) => { const e = eintrag(p, b); oeffne(b, [p], { art: fertigZ(e) ? (e.von ? 'claude' : 'bleibt') : 'neu' }); }, zecke: (p) => geh('geschmack', { person: p, gzahl: 0, gwahl: null }),
      rezeptseite: () => geh('rezept', { version: null }), geschmackseite: () => geh('geschmack', { person: z.person ?? 'giang', gwahl: null, gblass: null, gbrief: false, galle: null }),
      gfarbe: (f) => { Object.assign(z, { gfarbe: f, gblass: null }); male(); }, gblass: (w) => { z.gblass = z.gblass === w ? null : w; male(); }, gbrief: () => { z.gbrief = !z.gbrief; male(); }, galle: (u) => { z.galle = u || null; male(); }, gwahl: (b) => { z.gwahl = z.gwahl === b ? null : b; male(); buehne.querySelector('.gkarte').scrollIntoView({ block: 'nearest' }); },
      gpunkt: () => { const n = [...buehne.querySelectorAll('.pt')].map((i) => { const r = i.getBoundingClientRect(); return [Math.hypot(r.left + r.width / 2 - zx, r.top + r.height / 2 - zy), i.dataset.b]; }).sort((a, b) => a[0] - b[0])[0]; z.gwahl = n && n[0] < 5 * rem() && n[1] !== z.gwahl ? n[1] : null; male(); },
      mahl: () => { z.mahlauf = !z.mahlauf; male(); },
      'p-zform': (d) => { const k = Object.keys(ZFORM); z.zform = k[(k.indexOf(z.zform) + +d + k.length) % k.length]; if (z.zg) z.zg.schritt = 1; if (z.screen === 'zeugnis') { buehne.innerHTML = ''; male(); } else app.leiste(); }, 'p-zahl': () => { z.gzahl = { 0: 5, 5: 30, 30: 100, 100: 0 }[z.gzahl ?? 0]; Object.assign(z, { gwahl: null, gblass: null, galle: null }); if (z.screen === 'geschmack') male(); else app.leiste(); },
    };
  },
  // Zum Hinspringen. Jeder Sprung beginnt beim selben Stand.
  sprung(app) {
    const { z, geh } = app, anfang = structuredClone(ZEUGNISSE), neu = () => { ZEUGNISSE.splice(0, ZEUGNISSE.length, ...structuredClone(anfang)); for (const p in WARTET) delete WARTET[p]; for (const p in GEFRAGT) delete GEFRAGT[p]; Object.assign(z, { feier: null, eckeFrisch: null, gzahl: 0, gwahl: null, gblass: null, gfarbe: 'urteil', gbrief: false, galle: null }); BOHNEN.sort((a, b) => (b.id === 'nordlicht') - (a.id === 'nordlicht')); bohne('nordlicht').zustand = 'offen'; }, leer = () => { neu(); bohne('nordlicht').zustand = 'leer'; }, N = 'nordlicht', beide = ['giang', 'helena'];
    GESCHMACK.neu = neu;
    const voll = (hu = 'immer') => { ZEUGNISSE.unshift(zeugnis('giang', N, 0.28, 0.68, 'immer', 'heute', 2), zeugnis('helena', N, 0.5, 0.36, hu, 'heute', 2)); }, auf = (mehr) => GESCHMACK.oeffne(N, beide, mehr);
    return {
      Zeugnis: () => { leer(); auf(); }, 'Zeugnis: Helena fehlt': () => { leer(); ZEUGNISSE.unshift(zeugnis('giang', N, 0.28, 0.68, 'immer', 'heute', 2)); WARTET.helena = N; GEFRAGT.helena = true; geh('start', { person: null, getraenk: null }); }, 'Zeugnis: Bleibt’s dabei?': () => { leer(); voll(); for (const e of ZEUGNISSE.slice(0, 2)) e.tag = '20.12.'; auf({ art: 'bleibt' }); },
      'Zeugnis: von Claude': () => { neu(); ZEUGNISSE.unshift(zeugnis('giang', N, 0.28, 0.68, 'immer', '23.12.', 2, 'Claude')); GESCHMACK.oeffne(N, ['giang'], { art: 'claude' }); }, 'Zeugnis: Traumbohne': () => { leer(); auf(); voll(); GESCHMACK.fertig(); }, 'Zeugnis: ohne Krone': () => { leer(); auf(); voll('gern'); GESCHMACK.fertig(); },
      'Mein Geschmack': () => { neu(); geh('geschmack', { person: 'giang' }); }, 'Mein Geschmack, 100 Bohnen': () => { neu(); geh('geschmack', { person: 'giang', gzahl: 100 }); }, 'Neue Lieblingsecke': () => { leer(); voll(); geh('geschmack', { person: 'giang', eckeFrisch: 'giang' }); },
      'Traumbohne im Regal': () => { leer(); voll(); geh('katalog', { karte: null }); buehne.querySelector('.karte.leer').scrollIntoView({ block: 'end' }); }, 'Mahlgrad nach Alter': () => { neu(); geh('rezept', { person: 'giang', getraenk: 'flat', version: null, mahlauf: true }); },
    };
  },
  // Die zwei großen Momente, nie beide hintereinander: Krone am Ende des Zeugnisses, Lieblingsecke beim ersten Öffnen von „Mein Geschmack“
  feiere(el, z) {
    if (z.screen === 'zeugnisfertig' && z.feier) { const wer = z.feier; z.feier = null; const k = el.querySelector('.tkrone'), f = el.querySelector(`.zeuge [data-gleit="figur-${wer}"]`), t = el.querySelector('.ehrentuete .bild'); if (!k || !f) return; if (ruhig()) return void spiele(k, [{ opacity: 0 }, { opacity: 1 }], 300);
      const a = f.getBoundingClientRect(), b = k.getBoundingClientRect(), dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top - b.top; gross(2300);
      spiele(f.querySelector('.wandel'), [{ transform: 'none' }, { transform: 'scale(1.12,.8)', offset: 0.35 }, { transform: 'translateY(-26px) scale(.92,1.14)', offset: 0.7 }, { transform: 'none' }], 620, { delay: 260 });
      spiele(k, bogen(dx, dy, 0.8, 17 * rem(), dx > 0 ? 400 : -400, (p) => p, 24), 760, { delay: 640, fill: 'backwards', easing: 'linear' }).onfinish = () => { bohnenplatzer(el, k, 13); };
      spiele(t, [{ transform: 'none' }, { transform: 'scale(1.08,.88)', offset: 0.25 }, { transform: 'translateY(-2.4rem) scale(.96,1.06)', offset: 0.55 }, { transform: 'scale(1.03,.97)', offset: 0.85 }, { transform: 'none' }], 620, { delay: 1390 }); return; }
    if (z.screen === 'geschmack' && z.eckeFrisch === z.person) { z.eckeFrisch = null; const p = el.querySelector('.ecke path'), s = el.querySelector('.eckschild'), feld = el.querySelector('.feld'); if (!p) return; if (ruhig()) return void [p, s].forEach((x) => spiele(x, [{ opacity: 0 }, { opacity: 1 }], 400));
      gross(2400); const r = p.getBoundingClientRect(), b = feld.getBoundingClientRect(), tr = document.createElement('i'); tr.className = 'kleckertropfen'; const [ox, oy] = p.style.transformOrigin.split(' ').map(parseFloat); tr.style.cssText = `left:${ox}%;top:${oy}%`; feld.append(tr);
      spiele(tr, [{ transform: `translateY(${-(b.height * oy / 100 + 6 * rem())}px) scale(.8,1.2)`, opacity: 1 }, { transform: 'none', opacity: 1 }], 420, { delay: 350, easing: 'cubic-bezier(.6,0,1,.7)', fill: 'both' }).onfinish = () => tr.remove();
      spiele(p, [{ transform: 'scale(0)' }, { transform: 'scale(.5,.42)', offset: 0.18 }, { transform: 'scale(1.1,1.12)', offset: 0.62 }, { transform: 'scale(.97)', offset: 0.82 }, { transform: 'none' }], 900, { delay: 770, fill: 'backwards' });
      for (const i of el.querySelectorAll('.pt.u-immer')) { const q = i.getBoundingClientRect(), d = Math.hypot(q.left - r.left - r.width / 2, q.top - r.top - r.height / 2) / rem(); if (d < 22) spiele(i.querySelector('svg'), [{ transform: 'none' }, { transform: 'translateY(-2.6rem) rotate(-14deg)', offset: 0.45 }, { transform: 'scale(1.12,.86)', offset: 0.8 }, { transform: 'none' }], 520, { delay: 820 + d * 14 }); }
      spiele(s, [{ transform: 'translate(-50%,2rem) scale(0)' }, { transform: 'translate(-50%,0) scale(1.18) rotate(3deg)', offset: 0.6 }, { transform: 'translate(-50%,0)' }], 420, { delay: 1560, fill: 'backwards' }); }
  },
};
