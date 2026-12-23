// PROTOTYP. Baut welt.js: node welt-bau.mjs <Ordner mit node_modules: world-atlas topojson-client topojson-simplify d3-geo esbuild>
// Umrisse: Natural Earth 1:110 Mio., gemeinfrei. Paket world-atlas und d3-geo: ISC.
import { createRequire } from 'node:module';
import { writeFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const req = createRequire(pathToFileURL(process.argv[2] + '/x.js')), hol = (n) => import(pathToFileURL(req.resolve(n)));
const { feature, merge } = await hol('topojson-client'), { presimplify, simplify, quantile } = await hol('topojson-simplify');
const { geoNaturalEarth1, geoPath, geoCentroid, geoArea, geoMercator } = await hol('d3-geo');

// Kaffeeländer: Kürzel, Nummer in Natural Earth, Name, Erdteil. Nur sie bekommen eine eigene Fläche.
const LISTE = `MX 484 Mexiko a|GT 320 Guatemala a|HN 340 Honduras a|SV 222 El_Salvador a|NI 558 Nicaragua a|CR 188 Costa_Rica a|PA 591 Panama a|JM 388 Jamaika a|CO 170 Kolumbien a|EC 218 Ecuador a|PE 604 Peru a|BO 068 Bolivien a|BR 076 Brasilien a
|ET 231 Äthiopien f|KE 404 Kenia f|UG 800 Uganda f|RW 646 Ruanda f|BI 108 Burundi f|TZ 834 Tansania f|CD 180 Kongo f|YE 887 Jemen s|IN 356 Indien s|CN 156 China s|VN 704 Vietnam s|ID 360 Indonesien s|PG 598 Papua-Neuguinea s`.replace(/\n/g, '').split('|').map((z) => z.split(' '));

const roh = JSON.parse(readFileSync(process.argv[2] + '/node_modules/world-atlas/countries-110m.json'));
const vor = presimplify(roh), topo = simplify(vor, quantile(vor, 0.42));
const alle = topo.objects.countries.geometries.filter((g) => g.id !== '010');
const teile = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
// Kleine Inseln weg, sonst sieht es nach Atlas aus und nicht nach Zeichnung
const ohneKruemel = (g, min) => { const t = teile(g).map((c) => [c[0]]).filter((c) => c[0].length > 3), a = t.map((c) => geoArea({ type: 'Polygon', coordinates: c })), m = Math.max(...a); return { type: 'MultiPolygon', coordinates: t.filter((_, i) => a[i] >= min || a[i] === m) }; };
const land = ohneKruemel(merge(topo, alle), 0.00012);
const LAND = Object.fromEntries(LISTE.map(([k, nr, name, teil]) => { const g = topo.objects.countries.geometries.find((x) => x.id === nr); if (!g) throw new Error(name); return [k, { name: name.replace('_', ' '), teil, geo: ohneKruemel(feature(topo, g).geometry, 0.0002) }]; }));

// Sticker im Album: feinere Vorlage (1:50 Mio.), sonst sind kleine Länder nur Kleckse. Auf 120 Einheiten verkleinert, Punkte näher als 2 fallen weg.
const fein = JSON.parse(readFileSync(process.argv[2] + '/node_modules/world-atlas/countries-50m.json'));
const sticker = (nr) => { const g = teile(feature(fein, fein.objects.countries.geometries.find((x) => x.id === nr)).geometry).map((c) => [c[0]]), a = g.map((c) => geoArea({ type: 'Polygon', coordinates: c })), m = Math.max(...a); const geo = { type: 'MultiPolygon', coordinates: g.filter((_, i) => a[i] > m * 0.025) }, mitte = geoCentroid(geo); return rund(geo, geoMercator().rotate([-mitte[0], 0]).precision(0).fitExtent([[8, 8], [112, 112]], geo), 2); };

// Weiche Kanten: jede Ecke wird zur Kurve zwischen den Seitenmitten
const n1 = (x) => +x.toFixed(1);
function rund(geo, proj, abstand = 0.3) {
  const ringe = []; let r;
  geoPath(proj, { moveTo: (x, y) => ringe.push((r = [[x, y]])), lineTo: (x, y) => { const v = r.at(-1); if (Math.hypot(x - v[0], y - v[1]) > abstand) r.push([x, y]); }, closePath() {}, arc() {} })(geo);
  return ringe.map((p) => { if (Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 0.3) p.pop(); if (p.length < 3) return ''; const m = (a, b) => `${n1((a[0] + b[0]) / 2)} ${n1((a[1] + b[1]) / 2)}`; return `M${m(p.at(-1), p[0])}${p.map((q, i) => `Q${n1(q[0])} ${n1(q[1])} ${m(q, p[(i + 1) % p.length])}`).join('')}Z`; }).join('');
}
const groesstes = (g) => ({ type: 'Polygon', coordinates: [...g.coordinates].sort((a, b) => geoArea({ type: 'Polygon', coordinates: b }) - geoArea({ type: 'Polygon', coordinates: a }))[0] });
const flach = geoNaturalEarth1().rotate([-11, 0]).precision(0).fitWidth(1000, { type: 'Sphere' }); flach.translate([500, 262]);
const ecke = (g) => ({ type: 'MultiPolygon', coordinates: g.coordinates.map((c) => [c[0].map(([a, b]) => [+a.toFixed(1), +b.toFixed(1)])]) });
const aus = { land: rund(land, flach), geo: ecke(land), laender: {} };
for (const [k, l] of Object.entries(LAND)) {
  const mitte = geoCentroid(groesstes(l.geo)), [x, y] = flach(mitte);
  aus.laender[k] = { name: l.name, teil: l.teil, d: rund(l.geo, flach), x: n1(x), y: n1(y), mitte: mitte.map(n1), geo: ecke(l.geo), umriss: sticker(LISTE.find((z) => z[0] === k)[1]) };
}
aus.see = (([x, y]) => ({ x: n1(x), y: n1(y), mitte: [-22, -30] }))(flach([-22, -30]));
const { buildSync } = await hol('esbuild');
const d3 = buildSync({ stdin: { contents: "export { geoOrthographic, geoPath, geoDistance, geoInterpolate } from 'd3-geo'", resolveDir: process.argv[2] }, bundle: true, minify: true, format: 'iife', globalName: 'D3', write: false }).outputFiles[0].text;
writeFileSync(new URL('welt.js', import.meta.url), `// ERZEUGT von welt-bau.mjs. Umrisse: Natural Earth, gemeinfrei. d3-geo: ISC, Copyright 2010-2026 Mike Bostock.\n${d3}const WELT = ${JSON.stringify(aus)};\n`);
console.log('Länder', LISTE.length, 'welt.js', Math.round(readFileSync(new URL('welt.js', import.meta.url)).length / 1024), 'KB, davon d3', Math.round(d3.length / 1024), 'flache Karte', Math.round((aus.land.length + Object.values(aus.laender).reduce((s, l) => s + l.d.length, 0)) / 1024));
