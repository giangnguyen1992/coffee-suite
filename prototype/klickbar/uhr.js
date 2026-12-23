// PROTOTYP. Eine Uhr für alles, damit der Regler Zeitgeber und Animationen gemeinsam bremst. In der App gibt es sie nicht, dort reichen setTimeout und requestAnimationFrame.
const UHR = (() => {
  let davor = performance.now(), t = 0, nr = 0, gebremst = false; const liste = new Map(), jedes = new Set();
  const u = {
    tempo: 1, halt: false, get jetzt() { return t; },
    nach(ms, fn) { liste.set(++nr, { um: t + ms, fn }); return nr; }, weg(n) { liste.delete(n); }, leer() { liste.clear(); },
    takt(fn) { jedes.add(fn); },
  };
  requestAnimationFrame(function schritt(echt) {
    requestAnimationFrame(schritt);
    const v = u.halt ? 0 : u.tempo, dt = Math.min(100, Math.max(0, echt - davor)) * v; davor = echt; t += dt;
    for (const [n, x] of [...liste].sort((a, b) => a[1].um - b[1].um)) if (x.um <= t && liste.delete(n)) x.fn();
    for (const fn of jedes) fn(dt / 1000);
    if (v !== 1 || gebremst) { for (const a of document.getAnimations()) if (a.playbackRate !== v) a.playbackRate = v; gebremst = v !== 1; }
  });
  return u;
})();
