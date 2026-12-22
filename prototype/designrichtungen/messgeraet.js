{
  const X = (g) => 20 + (g / 50) * 1160;
  VARIANTEN.messgeraet = {
    name: 'Technisches Messgerät',
    start: () => `
      <div class="lcd" aria-live="polite">
        <div class="kopf">
          <h1 data-bei="person">Person wählen</h1><h1 data-bei="getraenk">Getränk wählen</h1><h1 data-bei="laedt">Rezept wird übertragen</h1><h1 data-bei="aktiv">Rezept ist aktiv</h1>
          <p><span data-feld="wofuer"></span></p></div>
        <dl class="werte">
          <div><dt>${icon('waage')}Dosis</dt><dd><span data-feld="dosis"></span> <small>g</small></dd></div>
          <div><dt>${icon('tropfen')}Zielmenge</dt><dd><span data-feld="ziel"></span> <small>g</small></dd></div>
          <div><dt>${icon('temp')}Temperatur</dt><dd><span data-feld="temp"></span> <small>°C</small></dd></div>
          <div><dt>${icon('muehle')}Mahlgrad, <span data-feld="bohne"></span></dt><dd><span data-feld="mahlgrad"></span></dd></div>
        </dl>
        <div class="segmente" aria-hidden="true">${Array.from({ length: 40 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
      </div>
      <section class="feld personen"><h2>Person</h2><div class="tasten">${PERSONEN.map((p) => `<button data-waehle-person="${p.id}">${p.name}</button>`).join('')}<button class="gast" data-gast>Neuer Gast</button></div></section>
      <section class="feld schalter"><h2>Getränk</h2><div class="drehen"><div class="knopf"></div>${GETRAENKE.map((g) => `<button data-waehle-getraenk="${g.id}">${g.name}</button>`).join('')}</div></section>
      <section class="feld los"><h2>Shot</h2><div data-bei="person getraenk laedt"><button disabled>Start</button><p>Erst Rezept laden</p></div><div data-bei="aktiv"><button data-tun="shot">Start</button><p>Jetzt mahlen</p></div></section>`,
    shot: () => `
      <dl class="lcd">
        <div class="haupt"><dt>${icon('waage')}Gewicht, <span data-feld="wofuer"></span></dt><dd><span class="g"></span> <small>g</small></dd></div>
        <div><dt>${icon('uhr')}Zeit</dt><dd><span class="t"></span> <small>s</small></dd></div>
        <div class="fluss"><dt>${icon('tropfen')}Durchfluss</dt><dd><span class="f"></span> <small>g/s</small></dd></div>
        <div class="ende" hidden><dt>Shot beendet</dt><button class="weg" data-tun="start">Fertig</button></div>
      </dl>
      <svg class="skala" viewBox="0 0 1200 124" aria-hidden="true">
        <rect class="weg-bis" x="20" y="36" height="44" width="0"/>
        ${Array.from({ length: 101 }, (_, i) => `<path d="M${X(i / 2)} 80v-${i % 10 ? (i % 2 ? 12 : 22) : 44}"/>`).join('')}<path d="M20 80H1180"/>
        ${[0, 10, 20, 30, 40, 50].map((g) => `<text x="${X(g)}" y="110">${g}</text>`).join('')}
        <g class="z-ort"><path class="zielmarke" d="M0 34L-15 8H15Z"/><text class="z-text" x="24" y="26" style="text-anchor:start"></text></g>
        <g class="n-ort"><path class="nadel" d="M-4 14H4V88H-4Z"/></g>
      </svg>
      <svg id="m-kurven" class="kurven" role="img" aria-label="Gewicht, Durchfluss und geplanter Druck über die Zeit"></svg>`,
    live(el, r) {
      const q = (s) => el.querySelector(s), male = diagramm(q('#m-kurven'), { w: 1200, h: 384, l: 20, r: 20, luft: 36, unten: 30, teile: [4.6, 2.2, 2.2], ziel: r.ziel, texte: { g: 'Gewicht in g', f: 'Durchfluss in g/s', d: 'Druck in bar, <tspan class="marke">Soll aus dem Rezept, nicht gemessen</tspan>' } });
      const n = q('.n-ort'), bis = q('.weg-bis');
      q('.z-ort').setAttribute('transform', `translate(${X(r.ziel)} 0)`); q('.z-text').textContent = `Ziel ${r.ziel} g`;
      return (werte, m, { fertig, uhr, ruhig, jetzt }) => {
        male(werte, m);
        // Nadel zittert ein wenig, solange Kaffee läuft
        const zittern = ruhig || m.fluss < 0.12 ? 0 : Math.sin(jetzt / 47) * 1.6 + Math.sin(jetzt / 31);
        n.setAttribute('transform', `translate(${X(m.g) + zittern} 0)`); bis.setAttribute('width', X(m.g) - 20);
        setze(q('.g'), zahl(m.g)); setze(q('.t'), zahl(uhr)); setze(q('.f'), zahl(m.fluss));
        q('.fluss').hidden = fertig; q('.ende').hidden = !fertig;
      };
    },
  };
}
