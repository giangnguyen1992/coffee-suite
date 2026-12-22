// PROTOTYP. Zustand nur im Speicher.
{
  const REIHE = ['bande', 'winkfold', 'baukasten'], SCREENS = ['start', 'gast', 'stimmung'];
  const buehne = document.getElementById('buehne'), leiste = document.getElementById('leiste'), u = new URLSearchParams(location.search);
  const z = {
    variante: REIHE.includes(u.get('variant')) ? u.get('variant') : 'bande', screen: SCREENS.includes(u.get('screen')) ? u.get('screen') : 'start',
    thema: u.get('theme') ?? 'auto', ruhig: matchMedia('(prefers-reduced-motion: reduce)').matches,
    personen: [['giang', 'Giang'], ['helena', 'Helena'], ['jonas', 'Jonas']].map(([id, name]) => ({ id, name, av: {} })),
    wer: null, name: '', entwurf: null, wurf: 0, aktiv: null, schau: 'giang',
  };
  for (const p of z.personen) for (const v of REIHE) p.av[v] = VARIANTEN[v].vorgabe[p.id] ?? VARIANTEN[v].neu([], p.name);
  const V = () => VARIANTEN[z.variante], fig = (p, st) => V().fig(p.av[z.variante], st);
  const sicher = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const plus = '<svg viewBox="0 0 220 236" aria-hidden="true"><circle cx="110" cy="122" r="84" fill="none" stroke="var(--tinte)" stroke-width="10" stroke-dasharray="4 22" stroke-linecap="round"/><path d="M110 88V156M76 122H144" stroke="var(--tinte)" stroke-width="16" stroke-linecap="round"/></svg>';
  const welle = `<svg class="welle" viewBox="0 0 1280 300" aria-hidden="true"><path d="M0 16${'q40 -18 80 0t80 0'.repeat(8)}V300H0Z"/></svg>`;

  const BAU = {
    start() {
      const p = z.personen.find((x) => x.id === z.aktiv);
      return `<h1>Wer hat Durst?</h1><div class="leute">${z.personen.map((x) => `<button data-person="${x.id}" aria-pressed="${x.id === z.aktiv}">${fig(x, 'wartet')}<span>${sicher(x.name)}</span></button>`).join('')}${z.personen.length < 6 ? `<button data-screen="gast">${plus}<span>Neuer Gast</span></button>` : ''}</div>
      <div class="getraenke"><b>Flat White</b><b>Cappuccino</b><b>Espresso</b></div>
      <div class="stand"><h2>${p ? `Und was gibt’s, ${sicher(p.name)}?` : 'Tipp deine Figur an'}</h2>${p ? '<button class="zwei" data-aendern>Figur ändern</button>' : ''}</div>`;
    },
    gast: () => V().gast(z),
    stimmung() {
      const p = z.personen.find((x) => x.id === z.schau) ?? z.personen[0];
      const text = { wartet: 'Wer hat Durst?', laeuft: '20,6 g', fragt: 'Besser als der letzte?', sieg: 'Neuer Bester!', pech: 'Nochmal versuchen', schlaeft: '' };
      return `<div class="szenen">${Object.entries(STIMMUNG).map(([st, n]) => `<figure class="szene z-${st}"><figcaption>${n}</figcaption><p>${text[st]}</p>${st === 'pech' ? '<i class="pfuetze"></i>' : ''}${fig(p, st)}${st === 'laeuft' ? welle : ''}${st === 'sieg' ? `<div class="konfetti">${Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 37) % 96}%;top:${(i * 53) % 70}%;--f:${['#ffd53d', '#fff6ea', '#7ed3f2', '#ff5230'][i % 4]};--r:${i * 47}deg;animation-delay:-${(i % 7) * 0.3}s"></i>`).join('')}</div>` : ''}${st === 'schlaeft' ? '<b class="zzz">z<b>z</b></b>' : ''}</figure>`).join('')}</div>
      <div class="stand schau"><div>${z.personen.map((x) => `<button data-schau="${x.id}" aria-pressed="${x === p}" aria-label="${sicher(x.name)}">${fig(x, 'wartet')}</button>`).join('')}</div><p>Klein: ${[64, 44, 28].map((g) => `<span class="klein" style="--g:${g}px">${fig(p, 'wartet')}</span>`).join('')}</p></div>`;
    },
  };
  function baue() {
    document.documentElement.toggleAttribute('data-ruhig', z.ruhig);
    if (z.thema === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = z.thema;
    buehne.className = `buehne ${z.variante} ${z.screen}`;
    buehne.innerHTML = BAU[z.screen]();
    document.getElementById('name').textContent = V().name; document.getElementById('name').title = V().kurz;
    for (const b of leiste.querySelectorAll('[data-screen]')) b.setAttribute('aria-pressed', b.dataset.screen === z.screen);
    leiste.querySelector('[data-tun=thema]').textContent = { auto: 'Wie System', light: 'Hell', dark: 'Dunkel' }[z.thema];
    leiste.querySelector('[data-tun=bewegung]').textContent = z.ruhig ? 'Animation aus' : 'Animation an';
    const n = new URLSearchParams({ variant: z.variante, screen: z.screen, theme: z.thema });
    try { history.replaceState(null, '', `?${n}`); } catch { /* file:// */ }
  }
  // Entwurf für einen neuen Gast (wer = null) oder zum Ändern einer Person
  function entwirf(wer) {
    const p = z.personen.find((x) => x.id === wer);
    Object.assign(z, { wer: p?.id ?? null, name: p?.name ?? '', wurf: 0, entwurf: p?.av[z.variante] ?? V().neu(z.personen.map((x) => x.av[z.variante])) });
  }
  function fertig() {
    const name = z.name.trim() || V().ersatz(z.entwurf);
    let p = z.personen.find((x) => x.id === z.wer);
    if (!p) { p = { id: `g${z.personen.length}`, name, av: {} }; for (const v of REIHE) p.av[v] = VARIANTEN[v].neu(z.personen.map((x) => x.av[v]), name); z.personen.push(p); }
    p.name = name; p.av[z.variante] = z.entwurf;
    Object.assign(z, { screen: 'start', aktiv: p.id, schau: p.id }); baue();
  }
  const gehe = (s) => { if (s === 'gast') entwirf(null); z.screen = s; baue(); };
  const drehe = (d) => { z.variante = REIHE[(REIHE.indexOf(z.variante) + d + 3) % 3]; if (z.screen === 'gast') { const n = z.name, w = z.wer; entwirf(w); z.name = n; if (V().tippt && !w) V().tippt(z); } baue(); };
  const TUN = { zurueck: () => drehe(-1), vor: () => drehe(1), thema: () => { z.thema = { auto: 'light', light: 'dark', dark: 'auto' }[z.thema]; baue(); }, bewegung: () => { z.ruhig = !z.ruhig; baue(); } };
  addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.tun) TUN[d.tun]();
    else if (d.screen) gehe(d.screen);
    else if (d.person) { z.aktiv = z.schau = d.person; baue(); }
    else if (d.schau) { z.schau = d.schau; baue(); }
    else if (d.aendern !== undefined) { entwirf(z.aktiv); z.screen = 'gast'; baue(); }
    else if (d.wahl) { V().wahl(z, d.wahl); baue(); }
    else if (d.fertig !== undefined) fertig();
  });
  addEventListener('input', (e) => {
    z.name = e.target.value;
    if (V().tippt) { V().tippt(z); document.getElementById('gross').innerHTML = V().fig(z.entwurf, 'wartet'); }
  });
  addEventListener('keydown', (e) => {
    if (e.target.matches('input')) { if (e.key === 'Enter') fertig(); return; }
    if (e.key === 'ArrowLeft') drehe(-1); if (e.key === 'ArrowRight') drehe(1);
    if (e.key === 'h') { leiste.hidden = !leiste.hidden; passe(); }
  });
  function passe() {
    const platz = leiste.hidden ? 0 : leiste.offsetHeight + 16, s = Math.min(innerWidth / 1280, (innerHeight - platz) / 800);
    buehne.style.transform = `translate(${(innerWidth - 1280 * s) / 2}px, ${Math.max(0, (innerHeight - platz - 800 * s) / 2)}px) scale(${s})`;
  }
  addEventListener('resize', passe);
  if (z.screen === 'gast') entwirf(null);
  baue(); passe();
}
