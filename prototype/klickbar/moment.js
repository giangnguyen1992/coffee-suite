// PROTOTYP. Läuft in den Rahmen von momente.html (?moment=…): spielt einen Moment in der echten App ab. Der weiße Kreis zeigt, wo getippt wird.
{
  const name = new URLSearchParams(location.search).get('moment');
  if (name) {
    const { z } = APP, anfang = structuredClone({ SHOTS, REZEPTE, BOHNEN });
    const zuerst = () => { APP.still(); GESCHMACK.neu(); for (const d of document.querySelectorAll('.laden, .finger')) d.remove(); APP.dialog.close(); for (const [ziel, q] of [[SHOTS, anfang.SHOTS], [BOHNEN, anfang.BOHNEN]]) ziel.splice(0, ziel.length, ...structuredClone(q)); for (const k in REZEPTE) delete REZEPTE[k]; Object.assign(REZEPTE, structuredClone(anfang.REZEPTE)); Object.assign(z, { person: null, getraenk: null, status: null, pech: false, shot: null, karte: null, wahl: null, meldung: '', dran: null, stimmung: 'wartet', frisch: null, land: null, warLand: null, welt: 'reise', blickKey: null, warDran: null }); };
    const tippe = (s) => { const el = document.querySelector(s); if (!el) return; const r = el.getBoundingClientRect(), f = document.createElement('i'); f.className = 'finger'; f.style.left = `${r.left + r.width / 2}px`; f.style.top = `${r.top + r.height * 0.55}px`; document.body.append(f); f.animate([{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'scale(.8)', opacity: 1, offset: 0.4 }, { transform: 'scale(1.2)', opacity: 0 }], { duration: 420, fill: 'forwards' }); UHR.nach(170, () => el.click()); UHR.nach(430, () => f.remove()); };
    const folge = (schritte) => { let t = 0; for (const [ms, s] of schritte) { t += ms; UHR.nach(t, typeof s === 'string' ? () => tippe(s) : s); } return t; };
    // Tippt eine Stelle auf der Geschmackskarte an, x und y wie im Zeugnis von 0 bis 1
    const aufKarte = (x, y) => { const el = document.querySelector('.gkarte'), r = el.querySelector('.feld').getBoundingClientRect(), cx = r.left + r.width * x, cy = r.top + r.height * (1 - y), f = document.createElement('i'); f.className = 'finger'; f.style.left = `${cx}px`; f.style.top = `${cy}px`; document.body.append(f); f.animate([{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'scale(.8)', opacity: 1, offset: 0.4 }, { transform: 'scale(1.2)', opacity: 0 }], { duration: 420, fill: 'forwards' }); UHR.nach(170, () => { el.dispatchEvent(new PointerEvent('pointerdown', { clientX: cx, clientY: cy, bubbles: true })); el.click(); }); UHR.nach(430, () => f.remove()); };
    const MOMENTE = {
      zeugnis: () => { APP.SPRUNG.Zeugnis(); const u = (x) => `[data-tun="zurteil:${x}"]`, k = (t, w) => `[data-tun="zknoten:${t}:${w}"]`;
        return folge({ tisch: [[1500, () => aufKarte(0.28, 0.7)], [1500, u('immer')], [1500, () => aufKarte(0.5, 0.35)], [1500, u('immer')], [5000, () => {}]], buehne: [[1500, () => aufKarte(0.28, 0.7)], [1500, () => aufKarte(0.5, 0.35)], [2600, u('immer')], [1500, u('immer')], [5000, () => {}]], seil: [[1500, k('x', 0.3)], [1200, k('y', 0.7)], [1200, k('urteil', 'immer')], [1200, k('x', 0.5)], [1200, k('y', 0.3)], [1200, k('urteil', 'immer')], [5000, () => {}]] }[z.zform]); },
      traum: () => { APP.SPRUNG['Zeugnis: Traumbohne'](); return 4200; },
      ecke: () => { APP.SPRUNG['Neue Lieblingsecke'](); return 4200; },
      shot: () => { APP.starte(4); return 27000; },
      zehn: () => { APP.starte(26); return 14000; },
      person: () => { APP.TUN.geh('start'); return folge([[1300, '[data-tun="person:giang"]'], [2300, '.zurueck'], [1700, '[data-tun="person:helena"]'], [1800, () => {}]]); },
      stimmung: () => { APP.geh('stimmungen'); return folge([[900, '[data-tun="stimmung:laeuft"]'], ...['fragt', 'sieg', 'pech', 'wartet', 'schlaeft', 'wartet'].map((s, i) => [[1900, 1900, 2900, 1700, 1500, 3400][i], `[data-tun="stimmung:${s}"]`]), [1000, () => {}]]); },
      ruhe: () => { APP.TUN.geh('start'); return folge([[1400, () => APP.geh('ruhe', { person: null })], [5200, '.ruhe'], [1500, () => {}]]); },
      krone: () => { APP.frisch(); return folge([[1300, '.gegner.neu'], [3400, () => {}]]); },
      karte: () => { APP.TUN.geh('katalog'); buehne.innerHTML = ''; return folge([[500, APP.link], [4100, '.liegt .vorn'], [2300, '.liegt .umdrehen'], [1200, () => {}]]); },
      album: () => { APP.link(); return folge([[2700, '.neuland'], [4200, () => {}]]); },
      landung: () => { APP.link(); APP.TUN.reiterwelt('reise'); return 5200; },
      welt: () => { APP.TUN.geh('welt'); return folge([[6500, '[data-k="BR"]'], [6000, '.fundkopf button'], [2500, '[data-k="KE"]'], [6000, () => {}]]); },
      laden: () => { const f = new URLSearchParams(location.search).get('fehler'); if (f) { APP.geh('fehler', { fehler: f }); return 6000; } APP.kaltstart(6200); return 7600; },
      live: () => { APP.SPRUNG['Live-Daten'](); return 26000; },
    };
    let ende = 0; const spiel = () => { zuerst(); APP.leiste.hidden = true; APP.passe(); ende = UHR.jetzt + MOMENTE[name](); };
    addEventListener('message', ({ data: d }) => { if (!d || typeof d !== 'object') return; if ('tempo' in d) UHR.tempo = d.tempo; if ('halt' in d) UHR.halt = d.halt; if ('thema' in d) z.thema = d.thema; if ('ruhig' in d && !new URLSearchParams(location.search).has('fest')) z.ruhig = d.ruhig; APP.zeigeLeiste(); if (d.spiel) spiel(); });
    UHR.takt(() => { if (ende && UHR.jetzt > ende) { ende = 0; parent.postMessage({ fertig: name }, '*'); } });
    APP.leiste.hidden = true; APP.passe(); buehne.innerHTML = ''; document.fonts.ready.then(() => parent.postMessage({ bereit: name }, '*'));
  }
}
