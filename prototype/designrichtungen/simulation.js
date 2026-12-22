// PROTOTYP. Erfundene Daten: tut so, als käme alle 100 ms ein Messwert von der Waage.
// Kennt keine Darstellung. Die Varianten lesen nur { t, g, fluss }.
const PERSONEN = [
  { id: 'giang', name: 'Giang' },
  { id: 'helena', name: 'Helena' },
  { id: 'jonas', name: 'Jonas' },
];
const GETRAENKE = [
  { id: 'flat', name: 'Flat White' },
  { id: 'capp', name: 'Cappuccino' },
  { id: 'esp', name: 'Espresso' },
];
const BOHNE = { name: 'Nordlicht', mahlgrad: 14.5 };
const REZEPTE = {
  giang: { flat: [18, 36, 93], capp: [18, 34, 93], esp: [18, 38, 92] },
  helena: { flat: [18, 32, 91], capp: [18, 30, 91], esp: [18, 36, 90] },
  jonas: { flat: [18, 36, 92], capp: [18, 36, 92], esp: [18, 40, 92] },
};
const rezept = (p, g) => {
  const [dosis, ziel, temp] = REZEPTE[p][g];
  return { dosis, ziel, temp };
};
// Geplanter Druck aus dem Fellow-Profil: [Sekunde, bar]
const DRUCK_SOLL = [[0, 0], [1, 3], [7, 3], [10, 9], [20, 9], [30, 6]];
const druckSoll = (t) => {
  for (let i = 1; i < DRUCK_SOLL.length; i++) {
    const [a, pa] = DRUCK_SOLL[i - 1], [b, pb] = DRUCK_SOLL[i];
    if (t <= b) return pa + ((pb - pa) * (t - a)) / (b - a);
  }
  return DRUCK_SOLL.at(-1)[1];
};
function simuliereShot(ziel) {
  const dt = 0.1, werte = [];
  let g = 0, f = 0, stopp = null;
  for (let i = 0; stopp === null || i * dt < stopp + 3; i++) {
    const t = i * dt;
    if (stopp === null && g >= ziel - 0.9) stopp = t;
    if (stopp !== null) f *= 0.86;
    else if (t > 6) f = 2 * (1 - Math.exp(-(t - 6) / 2.2)) + 0.09 * Math.sin(t * 1.3) + 0.05 * Math.sin(t * 4.1) + 0.012 * (t - 6);
    g += Math.max(0, f) * dt;
    werte.push({ t, g, fluss: Math.max(0, f) });
  }
  return { werte, stopp, ende: werte.at(-1).t };
}
