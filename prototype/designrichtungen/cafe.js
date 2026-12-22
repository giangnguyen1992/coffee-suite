{
  const MUSTER = {
    giang: ['var(--blau-fest)', '<path d="M0 66H200M0 92H200" stroke="var(--milch)" stroke-width="12"/>'],
    helena: ['var(--milch)', [30, 62, 94, 126].map((x, i) => [44, 82, 120].map((y) => `<circle cx="${x + (y === 82 ? 16 : 0)}" cy="${y}" r="8" fill="#c23b3b"/>`).join('')).join('')],
    jonas: ['#d98a35', '<path d="M0 96C30 76 50 116 80 96S130 76 170 96V170H0Z" fill="var(--milch)"/>'],
  };
  const KOERPER = 'M16 22H148C150 92 134 146 108 156H56C30 146 14 92 16 22Z';
  const tasse = (id) => {
    const [farbe, muster] = MUSTER[id];
    return `<svg class="tasse" viewBox="0 -44 200 206" aria-hidden="true">
      <g class="dampf"><path d="M52 6c-14-14 12-22 0-38"/><path d="M82 6c-14-14 12-22 0-38"/><path d="M112 6c-14-14 12-22 0-38"/></g>
      <clipPath id="k-${id}"><path d="${KOERPER}"/></clipPath>
      <path d="M142 48C192 40 190 108 132 108" fill="none" stroke="${farbe}" stroke-width="16"/>
      <path d="${KOERPER}" fill="${farbe}"/>
      <g clip-path="url(#k-${id})">${muster}<path d="M106 0H200V170H70C100 140 112 80 106 0Z" fill="#4d1420" opacity=".16"/><path d="M16 22H148V32H16Z" fill="#fff" opacity=".5"/></g></svg>`;
  };
  const leer = `<svg class="tasse" viewBox="0 -44 200 206" aria-hidden="true"><path d="${KOERPER}M142 48C192 40 190 108 132 108" fill="none" stroke="currentColor" stroke-width="6" stroke-dasharray="14 12" stroke-linecap="round"/><path d="M82 62V114M56 88H108" stroke="currentColor" stroke-width="9" stroke-linecap="round"/></svg>`;
  // Schichten im Querschnitt: Espresso, Milch, Schaum
  const glas = (id, b, h, schichten) => {
    let y = 128;
    const oben = 128 - h, x = 70 - b / 2, form = `M${x} ${oben}H${x + b}L${x + b - 10} 116Q${x + b - 12} 126 ${x + b - 22} 126H${x + 22}Q${x + 12} 126 ${x + 10} 116Z`;
    return `<svg viewBox="0 0 140 128" aria-hidden="true"><clipPath id="gl-${id}"><path d="${form}"/></clipPath><g clip-path="url(#gl-${id})">${schichten.map(([f, d]) => `<rect x="0" y="${(y -= d)}" width="140" height="${d + 1}" fill="${f}"/>`).join('')}</g><path d="${form}" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/></svg>`;
  };
  const BILD = {
    flat: glas('flat', 104, 92, [['#7a3d20', 30], ['#dba873', 36], ['#fffaf0', 12]]),
    capp: glas('capp', 118, 100, [['#7a3d20', 28], ['#dba873', 24], ['#fffaf0', 40]]),
    esp: glas('esp', 74, 66, [['#7a3d20', 32], ['#d3904a', 10]]),
  };
  VARIANTEN.cafe = {
    name: 'Gemütliches Café',
    start: () => `
      <h1>Wer trinkt?</h1>
      <p class="bohne">${icon('bohne')}<span><span data-feld="bohne"></span>, Mahlgrad <span data-feld="mahlgrad"></span></span></p>
      <div class="regal">${PERSONEN.map((p) => `<button data-waehle-person="${p.id}">${tasse(p.id)}<span>${p.name}</span></button>`).join('')}<button class="leer" data-gast>${leer}<span>Neuer Gast</span></button></div>
      <div class="tresen">
        <div class="getraenke">${GETRAENKE.map((g) => `<button data-waehle-getraenk="${g.id}">${BILD[g.id]}${g.name}</button>`).join('')}</div>
        <div class="stand" aria-live="polite">
          <div data-bei="person"><h2>Nimm deine Tasse aus dem Regal</h2></div>
          <div data-bei="getraenk"><h2>Hallo <span data-feld="person"></span>, was darf es sein?</h2></div>
          <div data-bei="laedt"><h2>Rezept geht an die Maschine</h2><div class="tropf"><i></i><i></i><i></i></div></div>
          <div data-bei="aktiv"><h2>Rezept ist aktiv</h2>
            <div class="werte"><span>${icon('waage')}<em style="font-style:normal"><span data-feld="dosis" style="display:inline"></span> g auf <span data-feld="ziel" style="display:inline"></span> g</em></span><span>${icon('temp')}<em style="font-style:normal"><span data-feld="temp" style="display:inline"></span> °C</em></span></div>
            <button class="weiter" data-tun="shot">Mahlen, dann starten</button></div>
        </div>
      </div>`,
    shot: () => `
      <svg class="szene" width="600" height="622" viewBox="0 0 600 622" aria-hidden="true">
        <path d="M150 0H450V54Q450 74 430 74H170Q150 74 150 54Z" fill="var(--stahl)"/><path d="M262 74H338L326 122H274Z" fill="var(--stahl)"/><path d="M150 40H450" stroke="var(--crema)" stroke-width="6"/>
        <clipPath id="innen"><path d="M126 322H474C474 470 440 582 390 606H210C160 582 126 470 126 322Z"/></clipPath>
        <rect class="strahl" x="0" y="0" width="1" height="1"/>
        <path class="henkel" d="M470 380C560 364 556 512 446 510" stroke-width="22"/>
        <path class="glas" style="stroke:none" d="M126 322H474C474 470 440 582 390 606H210C160 582 126 470 126 322Z"/>
        <g clip-path="url(#innen)"><g class="pegel"><rect class="fuellung" x="100" y="0" width="400" height="320"/><rect class="schaum" x="100" y="0" width="400" height="16"/></g></g>
        <path class="glas" style="fill:none" d="M126 322H474C474 470 440 582 390 606H210C160 582 126 470 126 322Z"/>
        <path class="marke-ziel" d="M126 376H474"/><text class="marke-text" x="20" y="386"></text>
        <g class="dampf" transform="translate(210 226) scale(1.1)"><path d="M10 76c-14-14 12-22 0-38"/><path d="M140 76c-14-14 12-22 0-38"/><path d="M175 60c-14-14 12-22 0-38"/></g>
      </svg>
      <p class="wer gross"><span data-feld="getraenk"></span> für <span data-feld="person"></span></p>
      <svg id="c-kurven" class="kurven" role="img" aria-label="Gewicht, Durchfluss und geplanter Druck über die Zeit"></svg>
      <div class="tresen"><dl class="zahlen"><dd class="gross" style="font-size:140px;line-height:1"><span class="g"></span> <small>g</small></dd>
        <div><dt>${icon('uhr')}Zeit</dt><dd><span class="t"></span> <small>s</small></dd></div>
        <div class="fluss"><dt>${icon('tropfen')}Durchfluss</dt><dd><span class="f"></span> <small>g/s</small></dd></div>
        <button class="weg" data-tun="start" hidden>Shot ist fertig</button></dl></div>`,
    live(el, r) {
      const q = (s) => el.querySelector(s), male = diagramm(q('#c-kurven'), { w: 600, h: 520, ziel: r.ziel });
      const pegel = q('.pegel'), strahl = q('.strahl'), weg = q('.weg'), fluss = q('.fluss');
      q('.marke-text').textContent = `${r.ziel} g`;
      return (werte, m, { fertig, uhr }) => {
        male(werte, m);
        const y = 606 - (m.g / r.ziel) * 230;
        pegel.setAttribute('transform', `translate(0 ${y})`);
        const b = m.fluss < 0.12 ? 0 : 5 + m.fluss * 7;
        strahl.setAttribute('transform', `translate(${300 - b / 2} 122) scale(${b} ${Math.max(0, y - 118)})`);
        setze(q('.g'), zahl(m.g)); setze(q('.t'), zahl(uhr, 0)); setze(q('.f'), zahl(m.fluss));
        weg.hidden = !fertig; fluss.hidden = fertig;
      };
    },
  };
}
