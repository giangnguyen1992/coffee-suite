// PROTOTYP. Live-Daten. Diese Datei kennt keine Darstellung: kein DOM, keine Farben, keine Animation, kein prefers-reduced-motion.
// Waage → messreihe.melde() → Messreihe → nachlauf() → irgendeine Anzeige. In die andere Richtung führt kein Weg.

// Sammelt Messwerte. Der Fluss kommt aus dem Gewicht der letzten 0,6 s, die Waage liefert nur Gramm.
function messreihe() {
  const w = []; let fertig = false;
  const reihe = {
    werte: w, get ende() { return w.at(-1)?.t ?? 0; }, get letzter() { return w.at(-1); }, get fertig() { return fertig; },
    melde(t, g) { if (fertig || (w.length && t <= w.at(-1).t)) return; const a = reihe.stand(t - 0.6); w.push({ t, g, f: w.length ? Math.max(0, (g - a.g) / Math.max(0.1, t - a.t)) : 0 }); },
    schliesse() { fertig = true; },
    // Wert zwischen zwei Messungen, nie über die letzte Messung hinaus geraten
    stand(t) {
      if (!w.length) return { t: 0, g: 0, f: 0 };
      if (t <= w[0].t) return w[0]; if (t >= w.at(-1).t) return w.at(-1);
      let a = 0, b = w.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (w[m].t <= t) a = m; else b = m; }
      const q = (t - w[a].t) / (w[b].t - w[a].t), z = (k) => w[a][k] + (w[b][k] - w[a][k]) * q; return { t, g: z('g'), f: z('f') };
    },
  };
  return reihe;
}
// Der Zeiger einer Anzeige. Läuft 0,25 s hinter der Waage, damit immer ein nächster Wert da ist. Stockt die Waage, wartet er und holt sanft auf.
function nachlauf(reihe, t = 0) {
  return { get t() { return t; }, get wert() { return reihe.stand(t); }, stand: reihe.stand, tick(dt, jetzt) { const v = 1 + Math.max(-0.5, Math.min(2, (jetzt - 0.25 - t) * 1.2)); t = Math.max(t, Math.min(reihe.ende, t + dt * v)); return reihe.stand(t); } };
}
// Ersatz für die echte Waage: spielt eine erfundene Kurve ab. Stottert sie, kommen die Werte in Schüben wie bei schlechtem Bluetooth.
function waage(vorrat, t = 0) {
  let i = 0, stumm = 0; const r = wuerfel(17);
  return { stottert: false, get t() { return t; }, get leer() { return i >= vorrat.length; },
    tick(dt, melde) { t += dt; if (this.stottert) { if (t < stumm) return; stumm = t + 0.3 + r() * 1.3; } while (i < vorrat.length && vorrat[i].t <= t) { melde(vorrat[i].t, vorrat[i].g); i++; } } };
}
