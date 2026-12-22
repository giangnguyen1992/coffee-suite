{
  const auge = (x, y, r = 17) => `<g><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle class="pupille" cx="${x}" cy="${y}" r="${r * 0.52}" fill="#1c1340"/><circle class="lid" cx="${x}" cy="${y}" r="${r + 1}" fill="var(--haut)"/></g>`;
  const beine = '<path d="M84 196V228H70M136 196V228H150" fill="none" stroke="#1c1340" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>';
  const mund = (y) => `<path d="M94 ${y}Q110 ${y + 20} 126 ${y}" fill="none" stroke="#1c1340" stroke-width="7" stroke-linecap="round"/>`;
  const FIGUR = {
    // Bohne, Milchtropfen, Zuckerwürfel
    giang: `<g style="--haut:#a34a24">${beine}<ellipse cx="110" cy="112" rx="76" ry="96" fill="#a34a24"/><path d="M150 40C186 84 182 158 140 196C160 150 166 90 150 40Z" fill="#7c3216"/><path d="M116 18C92 40 126 54 108 74" fill="none" stroke="#5f2410" stroke-width="9" stroke-linecap="round"/>${auge(84, 108)}${auge(130, 108)}${mund(140)}</g>`,
    helena: `<g style="--haut:#fff6ea">${beine}<path d="M110 8C150 62 186 100 186 136A76 66 0 0 1 34 136C34 100 70 62 110 8Z" fill="#fff6ea"/><path d="M150 62C172 90 186 114 186 136A76 66 0 0 1 116 202C158 176 168 120 150 62Z" fill="#ffd9c9"/>${auge(86, 122)}${auge(134, 122)}${mund(154)}<circle cx="62" cy="148" r="11" fill="#ff9fb0"/><circle cx="156" cy="148" r="11" fill="#ff9fb0"/></g>`,
    jonas: `<g style="--haut:#7ed3f2">${beine}<rect x="32" y="40" width="156" height="158" rx="30" fill="#7ed3f2"/><path d="M150 40H158A30 30 0 0 1 188 70V168A30 30 0 0 1 158 198H112C152 178 160 110 150 40Z" fill="#4fb0d8"/><path d="M58 70h20M58 70v18" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none"/>${auge(82, 116)}${auge(132, 116)}${mund(148)}</g>`,
  };
  const figur = (id) => `<svg viewBox="0 0 220 236" aria-hidden="true">${FIGUR[id]}</svg>`;
  const gast = '<svg viewBox="0 0 220 236" aria-hidden="true"><circle cx="110" cy="122" r="84" fill="none" stroke="var(--tinte)" stroke-width="10" stroke-dasharray="4 22" stroke-linecap="round"/><path d="M110 88V156M76 122H144" stroke="var(--tinte)" stroke-width="16" stroke-linecap="round"/></svg>';
  const welle = `<svg viewBox="0 0 3840 1100" aria-hidden="true"><path d="M0 20${'q80 -28 160 0t160 0'.repeat(12)}V1100H0Z"/></svg>`;
  const texte = `<p class="g-z"><span class="g"></span><small> g</small></p><p class="neben"><span><b class="t" style="font-weight:inherit"></b> <small>s</small></span><span><b class="f" style="font-weight:inherit"></b> <small>g/s</small></span></p>`;
  VARIANTEN.verspielt = {
    name: 'Verspielt',
    start: () => `
      <h1>Wer hat Durst?</h1>
      <p class="bohne">${icon('bohne')}<span><span data-feld="bohne"></span>, Mahlgrad <span data-feld="mahlgrad"></span></span></p>
      <div class="bande">${PERSONEN.map((p) => `<button data-waehle-person="${p.id}">${figur(p.id)}<span>${p.name}</span></button>`).join('')}<button data-gast>${gast}<span>Neuer Gast</span></button></div>
      <div class="getraenke">${GETRAENKE.map((g) => `<button data-waehle-getraenk="${g.id}">${g.name}</button>`).join('')}</div>
      <div class="stand" aria-live="polite">
        <div data-bei="person"><h2>Tipp deine Figur an</h2></div>
        <div data-bei="getraenk"><h2>Und was gibt’s, <span data-feld="person"></span>?</h2></div>
        <div data-bei="laedt"><h2>Hüpft zur Maschine …</h2></div>
        <div data-bei="aktiv"><section><h2>Rezept ist aktiv!</h2><p><span data-feld="dosis"></span> g rein, <span data-feld="ziel"></span> g raus, <span data-feld="temp"></span> °C</p></section><button class="weiter" data-tun="shot">Mahlen und los</button></div>
      </div>`,
    shot: () => `
      <div class="texte trocken">${texte}</div>
      <div class="schwimmer"><div class="figur"></div></div>
      <div class="see"><div class="welle">${welle}</div></div>
      <div class="zielseil"><b class="ziel-text"></b></div>
      <div class="texte nass" aria-hidden="true">${texte}</div>
      <div class="texte"><p class="oben"></p></div>
      <div class="tafel"><svg id="v-kurven" class="kurven" role="img" aria-label="Gewicht, Durchfluss und geplanter Druck über die Zeit"></svg></div>
      <div class="konfetti" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="--f:${['#ffd53d', '#fff6ea', '#7ed3f2', '#ff5230'][i % 4]};--x:${Math.round(Math.cos(i * 0.7) * (180 + (i % 5) * 60))}px;--y:${Math.round(Math.sin(i * 1.1) * 220 - 40)}px;--r:${i * 77}deg"></i>`).join('')}</div>
      <button class="weg" data-tun="start" hidden>Lecker, fertig!</button>`,
    live(el, r) {
      const q = (s) => el.querySelector(s), alle = (s) => el.querySelectorAll(s), male = diagramm(q('#v-kurven'), { w: 482, h: 534, l: 8, r: 8, ziel: r.ziel, texte: { d: 'Druck <tspan class="marke">nur geplant (Soll)</tspan>' } });
      q('.figur').innerHTML = figur(el.dataset.person || 'giang');
      const wer = PERSONEN.find((p) => p.id === (el.dataset.person || 'giang')).name;
      q('.ziel-text').textContent = `Ziel ${r.ziel} g`;
      const see = q('.see'), nass = q('.nass'), schwimmer = q('.schwimmer'), pupillen = alle('.pupille');
      return (werte, m, { fertig, uhr, dauer }) => {
        male(werte, m);
        const y = 780 - (m.g / r.ziel) * 590;
        see.style.transform = `translateY(${y - 20}px)`;
        nass.style.clipPath = `inset(${Math.max(0, y)}px 0 0 0)`;
        schwimmer.style.transform = `translateY(${y - 128}px)`;
        for (const p of pupillen) p.setAttribute('transform', fertig ? '' : `translate(-4 ${m.g < 1 ? 5 : -6})`);
        for (const e of alle('.g')) setze(e, zahl(m.g));
        for (const e of alle('.t')) setze(e, zahl(uhr, 0));
        for (const e of alle('.f')) setze(e, zahl(m.fluss));
        setze(q('.oben'), fertig ? `Geschafft in ${zahl(dauer, 0)} s!` : m.g < 0.2 ? 'Gleich tropft’s …' : `Weiter so, ${wer}!`);
        q('.weg').hidden = !fertig;
      };
    },
  };
}
