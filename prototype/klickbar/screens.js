// PROTOTYP. Alle Screens außer dem Shot. Jede Funktion liest den Zustand z und gibt HTML zurück.
const knopf = (tun, text, art = '', mehr = '') => `<button class="knopf ${art}" data-tun="${tun}" ${mehr}><span>${text}</span></button>`;
const zurueck = (ziel = 'start', text = 'Start') => `<button class="zurueck" data-tun="geh:${ziel}">${icon('zurueck')}${text}</button>`;
const wann = (x) => (x.tag.startsWith('Gestern') || x.tag.startsWith('Heute') ? x.tag : x.tag.split(',')[0]);
const ringe = (z) => SHOTS.filter((x) => x.tag === 'Heute' || x.tag === 'Gestern').slice(0, 7).map((x, i) => `<i style="--l:${[7, 78, 40, 90, 24, 60, 50][i]}%;--o:${[34, 20, 50, 58, 62, 8, 30][i]}%;--w:${[21, 17, 14, 15, 12, 16, 13][i]}rem">${ring(x.id * 5 + 2)}</i>`).join('');

const bohnenkarte = (z, b) => { const um = z.karte === b.id, leute = PERSONEN.filter((p) => SHOTS.some((x) => x.p === p.id && x.bohne === b.id));
      return `<article class="karte ${um ? 'um' : ''} ${b.zustand}" style="--p:${b.pastell}"><div class="dreh">
      <button class="vorn" data-tun="karte:${b.id}" ${um ? 'inert' : ''}>${tuete(b, b.zustand === 'leer' ? 'schlaeft' : 'wartet')}${traumVon(b.id).length ? `<span class="traumkrone">${krone}</span><span class="traumvon">${traumVon(b.id).map((p) => fig(p.figur, 'sieg')).join('')}</span>` : ''}${b.zustand === 'offen' ? '<strong class="sticker">offen</strong>' : ''}<span class="schild"><small>${b.roesterei || '&nbsp;'}</small><b>${b.name}</b><span class="grad g-${b.grad}"><i></i><i></i><i></i>${b.grad}</span><span class="worte">${b.worte.join(', ') || '&nbsp;'}</span></span></button>
      <div class="hinten" ${um ? '' : 'inert'}><button class="umdrehen" data-tun="karte:" aria-label="Karte umdrehen">${icon('drehen')}</button><b>${b.name}</b><dl>${[['Mahlgrad', zahl(b.mahl)], ['Herkunft', b.laender.map((l) => `<button class="hin" data-tun="hin:${l}">${landname(l)}</button>`).join(', ')], ['Sorte', b.sorte], ['Geröstet', b.geroestet], ['Geöffnet', b.geoeffnet]].filter(([, w]) => w).map(([n, w]) => `<div class="d-${n[0]}"><dt>${n}</dt><dd>${w}</dd></div>`).join('')}</dl>
        ${kaufzeile(b, leute)}
        <div class="knoepfe">${b.zustand === 'offen' ? knopf(`leer:${b.id}`, 'Ist leer', 'klein') : b.zustand === 'schrank' ? knopf(`oeffne:${b.id}`, 'Aufmachen', 'haupt klein') : knopf(`nachgekauft:${b.id}`, 'Nachgekauft', 'haupt klein')}</div></div></div></article>`; };

const SCREENS = {
  start(z) {
    const p = z.person && person(z.person), reihe = p ? [...GETRAENKE].sort((a, b) => (b.id === p.letztes) - (a.id === p.letztes)) : [];
    return `<header class="kopf">${p ? `${zurueck()}<h1 tabindex="-1">Was gibt’s, ${p.name}?</h1>` : `<h1 tabindex="-1">Wer hat Durst?</h1><button class="bohnenname" data-tun="bohnenwahl">${icon('bohne')}<span>${offeneBohne()?.name ?? 'Keine Bohne offen'}</span></button>`}</header>
    <div class="leute ${p ? 'gewaehlt' : ''}" style="--n:${p ? 1 : PERSONEN.length}">${(p ? [p] : PERSONEN).map((q) => { const o = offen(q.id);
      return `<div class="mensch"><button class="figknopf" data-tun="${p ? 'rezepte' : 'person'}:${q.id}">${fig(q.figur, z.status === 'laedt' ? 'laeuft' : (o || WARTET[q.id]) && !p ? 'fragt' : 'wartet', '', `figur-${q.id}`)}<span>${p ? `${icon('buch')}Meine Rezepte` : q.name}</span></button>
      ${o && !p ? `<button class="blase" data-tun="duell:${o.id}"><span>Wie war der?<small>${wann(o)}, ${o.uhr}</small></span></button>` : WARTET[q.id] && !p ? `<button class="blase" data-tun="zwartet:${q.id}"><span>${fertigZ(eintrag(q.id, WARTET[q.id])) ? `Bleibt’s bei ${bohne(WARTET[q.id]).name}?` : `Wie war ${bohne(WARTET[q.id]).name}?`}<small>Die Tüte ist leer</small></span></button>` : ''}</div>`; }).join('')}</div>
    <section class="theke"><div class="ringe">${ringe(z)}</div>${tropfen(71, 5, 16)}${p ? `<div class="getraenke">${reihe.map((g, i) => `<button class="knopf trink ${i ? '' : 'gross'}" style="--f:var(--g${GETRAENKE.indexOf(g) + 1})" data-tun="getraenk:${g.id}" aria-pressed="${z.getraenk === g.id}">${kruemel()}${gefaess(g.id)}<span>${g.name}${i ? '' : '<small>wie letztes Mal</small>'}</span></button>`).join('')}</div>` : ''}</section>
    <footer class="fuss">${guss(3)}<p aria-live="polite">${z.status === 'laedt' ? 'Rezept hüpft auf die Maschine …' : p ? 'Tipp dein Getränk an' : z.meldung || 'Tipp deine Figur an'}</p><div>${p ? '' : knopf('geh:katalog', `${icon('bohne')}Bohnen`, 'still') + knopf('geh:verlauf', `${icon('uhr')}Verlauf`, 'still')}</div></footer>`;
  },

  bereit(z) {
    const p = person(z.person), g = getraenk(z.getraenk), r = rezept(p.id, g.id), v = dran(r), neu = r.probieren;
    return `<header class="kopf">${zurueck()}</header>
    <section class="bereit"><div class="held ${z.pech ? 'unglueck' : ''}">${z.pech ? klecks(4) + klecks(9) : ''}<button class="heldknopf" data-tun="rezepte:${p.id}" aria-label="Meine Rezepte">${fig(p.figur, z.status === 'laedt' ? 'laeuft' : z.pech ? 'pech' : 'wartet', '', `figur-${p.id}`)}</button><div class="tasse">${gefaess(g.id)}</div></div>
      <div class="ansage"><h1 tabindex="-1">${z.status === 'laedt' ? 'Hüpft auf die Maschine …' : z.pech ? 'Kann passieren. Nochmal!' : `${p.name[0]} ${g.name} ist aktiv`}</h1>
        ${neu ? `<p class="neuheit">Neu zum Probieren: ${v.was}</p>` : ''}
        <dl class="riesig"><div><dt>Mahlgrad</dt><dd>${zahl(offeneBohne()?.mahl ?? 14.5)}</dd></div><div><dt>Kaffee rein</dt><dd>${zahl(v.dosis, 0)}<small> g</small></dd></div></dl>
        <p class="rest">${zahl(v.ertrag, 0)} g in die Tasse bei ${v.temp} °C. Das macht die Maschine von allein.</p></div></section>
    <div class="ringe unten"><i style="--l:97%;--w:17rem">${ring(41)}</i></div>
    <footer class="fuss">${guss(8)}<p>Mahlen, einspannen, an der Maschine starten. Ich schau auf die Waage.</p></footer>`;
  },

  duell(z) {
    const x = SHOTS.find((s) => s.id === z.shot), p = person(x.p), g = getraenk(x.g), r = rezept(x.p, x.g, x.bohne), alt = z.gegner, neuV = version(r, x.v), w = z.wahl;
    const seite = (s, V, art, titel) => `<button class="gegner ${art}" data-tun="wahl:${art === 'neu' ? 'besser' : 'schlechter'}" aria-pressed="${w === (art === 'neu' ? 'besser' : 'schlechter')}">
      <span class="faust">${(art === 'alt') === (w !== 'besser') ? `<span class="kronenplatz" data-gleit="krone">${krone}</span>` : ''}${gefaess(x.g, !w ? (art === 'neu' ? 'laeuft' : 'wartet') : w === 'gleich' ? 'wartet' : (w === 'besser') === (art === 'neu') ? 'sieg' : 'pech', `tasse-${art}`)}</span>
      <b>${titel}</b><small>${wann(s)}, ${s.uhr}</small><small class="eck">${zahl(s.gramm, 0)} g in ${s.sek} s, ${V.temp} °C</small></button>`;
    return `<header class="kopf">${zurueck()}</header>
    <h1 class="frage" tabindex="-1">Welcher ${g.name} war besser?</h1>
    <section class="ring-box" data-solo data-wahl="${w ?? ''}">${seite(x, neuV, 'neu', 'Der Neue')}<div class="mitte"><div class="richter">${fig(p.figur, w ? (w === 'besser' ? 'sieg' : 'wartet') : 'fragt', '', `figur-${p.id}`)}</div>${knopf('wahl:gleich', 'Gleich gut', 'klein', `aria-pressed="${w === 'gleich'}"`)}</div>${seite(alt, version(r, alt.v), 'alt', 'Dein Bester bisher')}</section>
    <section class="gruende"><p>Der Neue: ${neuV.was}.</p></section>
    <footer class="fuss">${guss(5)}<p>Tipp auf die bessere Tasse</p><div>${knopf('vergessen', 'Weiß nicht mehr', 'still klein')}${knopf('pech', 'Verunglückt', 'still klein')}</div></footer>`;
  },

  // Die Antwort ist hier schon gespeichert. Die Regler sind freiwillig und ändern den Tipp sofort.
  ergebnis(z) {
    const x = SHOTS.find((s) => s.id === z.shot), { urteil, tipp } = z.ergebnis, p = person(x.p), g = getraenk(x.g), r = rezept(x.p, x.g, x.bohne), b = version(r, r.beste), sieg = urteil === 'besser';
    const R = (id, name, l, m) => { const w = z.regler[id]; return `<label class="regler ${w === null ? 'leer' : ''}"><span class="rname">${name}</span><input type="range" min="-2" max="2" step="1" value="${w ?? 0}" data-regler="${id}" aria-label="${name}" aria-valuetext="${w === null ? 'nicht beantwortet' : [`sehr ${l}`, l, 'passt so', m, `sehr ${m}`][w + 2]}"><span class="enden"><i>${l}</i><i>passt so</i><i>${m}</i></span></label>`; };
    const st = R('staerke', 'Stärke', g.milch ? 'geht in der Milch unter' : 'wässrig', g.milch ? 'erschlägt die Milch' : 'zu kräftig'), ge = R('geschmack', 'Geschmack', g.milch ? 'spitz, säuerlich' : 'sauer', g.milch ? 'herb, bitter' : 'bitter');
    return `<header class="kopf">${zurueck('duell', 'Antwort ändern')}</header>
    <div class="feier ${sieg ? 'sieg' : ''}">${sieg ? konfetti() : ''}<div class="held">${fig(p.figur, sieg ? 'sieg' : 'wartet', '', `figur-${p.id}`)}</div>
      <div class="ansage"><h1 tabindex="-1">${{ besser: 'Neuer Bester!', schlechter: 'Der Alte bleibt vorn', gleich: 'Gleichstand, der Alte bleibt' }[urteil]}</h1><p class="gross">${g.name} mit ${zahl(b.ertrag, 0)} g bei ${b.temp} °C</p>
      <div class="zettel" aria-live="polite">${ring(12)}<b>${tipp ? `Nächstes Mal: ${tipp.was}` : 'Passt, dein Rezept steht'}</b><p>${tipp ? tipp.weil : 'Ab jetzt gibt es keinen Tipp mehr, außer du willst.'}</p></div>
      <div class="knoepfe">${tipp ? knopf('probieren', 'Probieren', 'haupt') + knopf('solassen', 'So lassen') : knopf('solassen', 'Fertig', 'haupt')}</div></div></div>
    <section class="nachfrage"><p>Magst du sagen, wie der Neue war?</p><div>${g.milch ? st + ge : ge + st}</div></section>`;
  },

  rezept(z) {
    const p = person(z.person ?? 'giang'), g = getraenk(z.getraenk ?? p.letztes), r = rezept(p.id, g.id), b = version(r, r.beste), wort = { start: 'Start', besser: 'Gewonnen', schlechter: 'Verloren', gleich: 'Gleichstand', offen: 'Duell offen', neu: 'Noch nicht probiert' };
    const o = offen(p.id, g.id), liste = [...r.versionen].reverse(), auf = z.version;
    return `<header class="kopf">${zurueck()}${personReiter(z)}</header>
    <section class="rezept"><aside><button class="figaendern" data-tun="figur" aria-label="Figur ändern">${fig(p.figur, 'wartet', '', `figur-${p.id}`)}<span>${icon('stift')}Figur ändern</span></button><h1 tabindex="-1">${p.name}</h1>
      <div class="reiter" role="group" aria-label="Getränk">${GETRAENKE.map((x) => `<button data-tun="reiter:${x.id}" aria-pressed="${x.id === g.id}">${gefaess(x.id)}<span>${x.name}</span></button>`).join('')}</div></aside>
      <div class="tafel gebissen">${ring(77)}<div class="bestes"><div>${krone}<h2>${g.name}</h2><p>mit ${offeneBohne()?.name ?? '–'}${r.steht ? ', dein Rezept steht' : ''}</p></div>
        <dl class="dreier"><div><dt>Mahlgrad</dt><dd><button class="mahlknopf" data-tun="mahl" aria-expanded="${!!z.mahlauf}" aria-label="Mahlgrad ${zahl(offeneBohne()?.mahl ?? 14.5)}, Verlauf zeigen">${zahl(offeneBohne()?.mahl ?? 14.5)}<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></dd></div><div><dt>rein</dt><dd>${b.dosis}<small> g</small></dd></div><div><dt>raus</dt><dd>${b.ertrag}<small> g</small></dd></div><div><dt>heiß</dt><dd>${b.temp}<small> °C</small></dd></div></dl></div>
        ${z.mahlauf ? mahlteil(z) : ''}<ol class="spur">${liste.map((x) => { const best = x.nr === r.beste, s = SHOTS.find((s) => s.p === p.id && s.g === g.id && s.bohne === offeneBohne()?.id && s.v === x.nr && s.urteil !== 'pech');
          return `<li class="${best ? 'best' : ''} u-${x.urteil}"><button data-tun="version:${x.nr}" aria-expanded="${auf === x.nr}"><i class="punkt">${best ? krone : x.nr}</i><span><b>${x.was}</b><small>${x.ertrag} g, ${x.temp} °C, ${x.tag}${x.von === 'Claude' ? ', Idee von Claude' : ''}</small></span><em>${best ? 'Bester' : wort[x.urteil]}</em></button>
          ${auf === x.nr ? `<div class="tiefer">${s ? graph({ w: 760, h: 420, vgl: best ? null : kurve(vergleich(p.id, g.id)), ziel: x.ertrag, schrift: 22, teile: [4, 2.4, 2] }).html.replace('<svg', `<svg data-shot="${s.id}"`) + legende(`Version ${x.nr}, ${wann(s)}`, best ? '' : 'Bester') : '<p>Mit dieser Version gibt es noch keinen Shot.</p>'}
            <p>${x.dosis} g zu ${x.ertrag} g ist 1:${zahl(x.ertrag / x.dosis, 2)}. Am Display steht gerundet 1:${zahl(Math.round((x.ertrag / x.dosis) * 2) / 2)}, das passt so.</p>
            ${best ? '' : x.urteil === 'offen' && o ? knopf(`duell:${o.id}`, 'Jetzt bewerten', 'haupt klein') : knopf(`beste:${x.nr}`, 'Wieder zum Besten machen', 'klein')}</div>` : ''}</li>`; }).join('')}</ol>
        ${r.steht || !r.probieren ? `<div class="weiterprob">${knopf('weiterprobieren', 'Weiter probieren', 'klein')}</div>` : ''}</div></section>`;
  },

  katalog(z) {
    const karte = (b) => bohnenkarte(z, b);
    const teil = (t, zu) => { const l = BOHNEN.filter((b) => b.zustand === zu); return l.length ? `<section class="fach"><h2>${t}</h2><div class="karten">${l.map(karte).join('')}</div></section>` : ''; };
    return `<header class="kopf">${zurueck()}<h1 tabindex="-1">Bohnen</h1>${umschalter(z)}<p class="rechts leise">Neue Tüte? Schick Claude ein Foto.</p></header><div class="regal">${teil('Offen', 'offen')}${teil('Im Schrank', 'schrank')}${teil('Schon getrunken', 'leer')}</div>`;
  },

  verlauf(z) {
    const l = SHOTS.filter((x) => !z.nur || x.p === z.nur), x = SHOTS.find((s) => s.id === z.shot) ?? (z.schmal ? null : l[0]);
    const zeichen = { besser: 'Neuer Bester', schlechter: 'Verloren', gleich: 'Gleichstand', offen: 'Noch offen', pech: 'Verunglückt', start: 'Erster Shot', wiederholt: 'Der Beste', vergessen: 'Ohne Urteil' };
    let tag = '';
    const liste = `<div class="chronik"><div class="sieb" role="group" aria-label="Wer">${[{ id: '', name: 'Alle' }, ...PERSONEN].map((p) => `<button data-tun="nur:${p.id}" aria-pressed="${(z.nur ?? '') === p.id}">${p.figur ? fig(p.figur) : ''}${p.name}</button>`).join('')}</div>
      <ul>${l.map((s) => { const kopf = s.tag !== tag ? `<li class="tag">${(tag = s.tag)}</li>` : ''; return `${kopf}<li><button data-tun="verlauf:${s.id}" aria-pressed="${s === x}" class="u-${s.urteil}">${fig(person(s.p).figur, s.urteil === 'pech' ? 'pech' : 'wartet')}<span><b>${getraenk(s.g).name}</b><small>${s.uhr}, ${zahl(s.gramm, 0)} g in ${s.sek} s</small></span><em>${s.urteil === 'besser' ? krone : ''}${zeichen[s.urteil]}</em></button></li>`; }).join('')}</ul></div>`;
    if (!x) return `<header class="kopf">${zurueck()}<h1 tabindex="-1">Verlauf</h1></header><div class="verlauf">${liste}</div>`;
    const r = rezept(x.p, x.g, x.bohne), alt = x.v === r.beste && x.urteil !== 'pech' ? null : vergleich(x.p, x.g, x) ?? vergleich(x.p, x.g, null, x.bohne), V = version(r, x.v), gr = graph({ w: 760, h: z.schmal ? 620 : 560, vgl: alt && kurve(alt), ziel: V.ertrag, eigen: kurve(x), schrift: z.schmal ? 34 : 25 });
    SCREENS.danach = (el) => { const d = el.querySelector('.detail'); gr.zeig(kurve(x), 99, d.querySelector('.graph'), false); ablesbar(d, gr, kurve(x), alt && kurve(alt), V.ertrag); };
    const detail = `<div class="detail tafel"><div class="titelzeile"><div><h2>${getraenk(x.g).name}, ${person(x.p).name}</h2><p>${x.tag}, ${x.uhr} mit ${bohne(x.bohne).name}. ${V.was}.</p></div><dl class="dreier"><div><dt>Tasse</dt><dd>${zahl(x.gramm, 0)}<small> g</small></dd></div><div><dt>Zeit</dt><dd>${x.sek}<small> s</small></dd></div></dl></div>
      ${legende('Dieser Shot', alt ? `Bester bisher, ${wann(alt)}` : '')}${gr.html}<div class="unterzeile"><p class="ablesen"><span class="leise">Über die Kurven streichen zum Ablesen</span></p>${x.urteil !== 'wiederholt' ? '' : knopf(`kaputt:${x.id}`, 'War verunglückt', 'still klein')}</div></div>`;
    return `<header class="kopf">${z.schmal ? zurueck('verlauf', 'Verlauf') : zurueck()}${z.schmal ? '' : '<h1 tabindex="-1">Verlauf</h1>'}</header><div class="verlauf">${z.schmal ? '' : liste}${detail}</div>`;
  },

  // Claudes Link nach dem Anlegen (#18). Sticker und Zeile gibt es nur bei der ersten Bohne aus einem Land.
  neu(z) {
    const b = bohne(z.neueBohne), l = b.laender[0], erste = beiLand(l).length === 1, w = WELT.laender[l];
    return `<header class="kopf">${zurueck()}</header><section class="ankunft"><div class="liegt" data-solo>${bohnenkarte(z, b)}${erste ? `<svg class="landsticker" viewBox="0 0 120 120" aria-hidden="true"><path class="rand" d="${w.umriss}"/><path d="${w.umriss}"/></svg>` : ''}</div>
      <div class="ansage"><h1 tabindex="-1">${b.name} ist da</h1><p class="gross">Claude hat die Tüte eingetragen. Sie liegt im Schrank.</p>${erste ? `<button class="neuland" data-tun="reiterwelt:album"><b>Neu im Album: ${w.name}</b><span>${entdeckt().length} von ${Object.keys(WELT.laender).length} Ländern, ansehen</span></button>` : ''}
      <div class="knoepfe">${knopf('nix', 'Bild hochladen', 'haupt')}${knopf('geh:katalog', 'Ins Regal')}</div></div></section>`;
  },
  // Bohnzo hat sich verschluckt. Er sagt nichts, der Text kommt von der App.
  fehler: (z) => `<section class="ankunft patzer"><div class="wuerg" data-solo>${bohnzo(z.fehler === 'server' ? 'stecker' : 'loeffel')}</div><div class="ansage"><h1 tabindex="-1">${z.fehler === 'server' ? 'Der Server antwortet nicht' : 'Diese Seite gibt es nicht'}</h1><p class="gross">${z.fehler === 'server' ? 'Die App versucht es gleich noch einmal.' : 'Vielleicht ist der Link alt.'}</p><div class="knoepfe">${z.fehler === 'server' ? knopf('geh:start', 'Jetzt versuchen', 'haupt') : knopf('geh:start', 'Zum Start', 'haupt')}</div></div></section>`,

  ruhe: () => `<div class="ruhe" data-tun="geh:start"><p class="uhrzeit">8:14</p><div>${PERSONEN.map((p) => fig(p.figur, 'schlaeft', '', `figur-${p.id}`)).join('')}</div><p class="zzz" aria-hidden="true">Z<b>z</b></p><button class="wecken" data-tun="geh:start">Antippen zum Aufwecken</button></div>`,
};

const DIALOGE = {
  bohnenwahl: () => { const o = BOHNEN.filter((b) => b.zustand === 'offen'), s = BOHNEN.filter((b) => b.zustand === 'schrank'); return `<h2>Welche Tüte ist offen?</h2><div class="wahl">${[...o, ...s].map((b) => `<button data-tun="${b.zustand === 'offen' ? 'zu' : `oeffne:${b.id}`}" aria-pressed="${b.zustand === 'offen'}">${tuete(b)}<b>${b.name}</b><small>${b.zustand === 'offen' ? 'offen' : 'im Schrank'}</small></button>`).join('')}</div>${knopf('zu', 'Schließen', 'klein')}`; },
  zweite: (z) => `<h2>Ist ${offeneBohne().name} leer?</h2><p>Oder hast du jetzt zwei offen?</p><div class="knoepfe">${knopf(`tausch:${z.neueBohne}`, 'Ja, leer', 'haupt')}${knopf(`dazu:${z.neueBohne}`, 'Zwei offen')}</div>`,
  uebernehmen: (z) => `<div class="mini">${fig(person(z.dran).figur, 'fragt')}</div><h2>${person(z.dran).name} ist noch dran. Übernehmen?</h2><div class="knoepfe">${knopf('uebernehmen', 'Übernehmen', 'haupt')}${knopf('zu', 'Warten')}</div>`,
  figur: (z) => `<h2>Such dir eine Figur aus</h2><div class="casting">${Object.entries(KOERPER).map(([k, b]) => { const wer = PERSONEN.find((p) => p.figur === k), ich = wer?.id === z.person; return `<button data-tun="nimm:${k}" ${wer && !ich ? 'disabled' : ''} aria-pressed="${ich}">${fig(k, wer && !ich ? 'schlaeft' : 'wartet')}<span>${wer ? wer.name : b.name}</span></button>`; }).join('')}</div>${knopf('zu', 'Schließen', 'klein')}`,
};
