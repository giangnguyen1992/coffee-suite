import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { STUNDE } from '#lib/dauer.ts';
import { datenbank, datenbankStarten } from '../datenbank';
import { duell, neuesZielUebernehmen, shot } from './index';
import { mitTipps, nichtEingemahlen, spaeter, urteil } from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

const verfehlt = (ertrag: number, laufzeit: number | null) => ({ ertrag, laufzeit });
const uebernehmen = (shotId: string, jetzt = spaeter()) => neuesZielUebernehmen({ shotId, jetzt });

test('bei verfehlter Menge steht statt des Tipps, was an Mühle oder Maschine zu tun ist', () => {
	for (const [ertrag, laufzeit, menge, grund] of [
		[26, 40, 'zu-wenig', 'groeber-mahlen'],
		[26, 24, 'zu-wenig', 'maschine-pruefen'],
		[26, 15, 'zu-wenig', 'maschine-pruefen'],
		[40, 25, 'zu-viel', 'feiner-mahlen'],
		[40, 37, 'zu-viel', 'maschine-pruefen'],
		[40, 50, 'zu-viel', 'maschine-pruefen'],
		[26, null, 'zu-wenig', 'menge-passt-nicht'],
		[40, null, 'zu-viel', 'menge-passt-nicht'],
		[27.53, 24, 'zu-wenig', 'maschine-pruefen'],
		[37.27, 37, 'zu-viel', 'maschine-pruefen']
	] as const) {
		const giang = mitTipps();
		giang.regeln(-1, 0);
		expect(giang.stand()).toMatchObject({ mengenhinweis: null, tipp: { art: 'tipp' } });
		const shotId = giang.trinken(giang.alte, verfehlt(ertrag, laufzeit));
		expect(giang.stand(), `${ertrag} g in ${laufzeit} s`).toMatchObject({
			mengenhinweis: { shotId, menge, grund },
			tipp: null
		});
		giang.regeln(1, 0, shotId);
		giang.trinken();
		expect(giang.stand()).toMatchObject({ mengenhinweis: null, tipp: { grund: 'zu-schwach' } });
	}
	for (const [verhaeltnis, ertrag] of [
		[1.8, 27.54],
		[1.8, 37.26],
		[1.5, 31.05]
	] as const) {
		const genau = mitTipps({ verhaeltnis });
		genau.regeln(-1, 0);
		genau.trinken(genau.alte, verfehlt(ertrag, 30));
		expect(genau.stand()).toMatchObject({ mengenhinweis: null, tipp: { art: 'tipp' } });
	}

	for (const mahltEin of [true, false]) {
		const { giang } = nichtEingemahlen();
		if (mahltEin) giang.passtSo();
		giang.trinken(giang.besteId(), verfehlt(26, 40));
		expect(giang.stand().mengenhinweis).toMatchObject({ grund: 'menge-passt-nicht' });
	}

	const verstellt = mitTipps();
	for (const _ of ['einmal', 'zweimal']) verstellt.trinken(verstellt.alte, verfehlt(26, 40));
	expect(verstellt.stand().mengenhinweis).toMatchObject({ grund: 'groeber-mahlen' });
	expect(verstellt.annehmen()).toBe('beantwortet');
	expect(verstellt.stand().mengenhinweis).toBeNull();
	const nachMitruecken = verstellt.trinken(verstellt.versuch(17), verfehlt(20, null));
	expect(duell(nachMitruecken, spaeter())?.zaehltGrund).toBe('mitgerueckt');

	for (const [ertrag, laufzeit, grund, andere] of [
		[26, 40, 'groeber-mahlen', 20],
		[40, 25, 'feiner-mahlen', 45]
	] as const) {
		const { helena, ...giang } = mitTipps();
		helena.trinken();
		giang.trinken(giang.alte, verfehlt(ertrag, laufzeit));
		helena.trinken(helena.besteId(), { laufzeit: andere });
		expect(giang.stand().mengenhinweis).toMatchObject({ grund });
		helena.trinken(helena.besteId(), { laufzeit: andere });
		expect(giang.packung().vorschlag).not.toBeNull();
		expect(giang.stand().mengenhinweis).toMatchObject({ grund: 'menge-passt-nicht' });
	}
});

test('verfehlte Menge entscheidet kein Duell, bei „besser“ kann sie das neue Ziel werden', () => {
	const giang = mitTipps();
	giang.regeln(-1, 0);
	const angenommen = giang.probieren();
	if (angenommen.ergebnis !== 'angenommen') throw new Error('Der Tipp war überholt');
	const { rezeptversionId: neue } = angenommen;
	const shotId = giang.trinken(neue, verfehlt(23, 22));
	expect(() => uebernehmen(shotId)).toThrow(shotId);
	expect(urteil(shotId, 'besser').duell).toMatchObject({
		zaehlt: false,
		zaehltGrund: 'menge-verfehlt',
		folge: 'nochmal'
	});
	expect(giang.stand()).toMatchObject({
		beste: { id: giang.alte },
		alsNaechstes: { rezeptversionId: neue, grund: 'nochmal' },
		mengenhinweis: { shotId },
		tipp: null
	});

	const ziel = uebernehmen(shotId);
	if (ziel.ergebnis !== 'gespeichert') throw new Error(`Es kam ${ziel.ergebnis}`);
	const { rezeptversionId } = ziel;
	expect(giang.stand()).toMatchObject({
		beste: {
			id: rezeptversionId,
			vorgaengerId: neue,
			ertrag: 23,
			temperatur: 92,
			herkunft: 'neues-ziel',
			zurBesten: { grund: 'neues-ziel' }
		},
		alsNaechstes: { rezeptversionId, grund: 'kein-vergleich' },
		mengenhinweis: null,
		tipp: null
	});
	const danach = giang.stand();
	expect(uebernehmen(shotId)).toEqual({ ergebnis: 'unveraendert', rezeptversionId });
	expect(giang.stand()).toEqual(danach);
	expect(duell(shotId, spaeter())?.folge).toBe('neues-ziel');

	urteil(shotId, 'schlechter');
	expect(giang.besteId()).toBe(giang.alte);
	expect(() => uebernehmen(shotId)).toThrow(shotId);
	urteil(shotId, 'besser');
	const am = shot(shotId)?.zeitpunkt.getTime() ?? 0;
	expect(uebernehmen(shotId, new Date(am + 48 * STUNDE + 1))).toEqual({ ergebnis: 'geschlossen' });
	expect(giang.besteId()).toBe(giang.alte);

	giang.regeln(1, 0, shotId);
	expect(uebernehmen(shotId)).toEqual({ ergebnis: 'gespeichert', rezeptversionId });
	giang.trinken(rezeptversionId, { laufzeit: 22 });
	expect(giang.tipp()).toMatchObject({ ertrag: 25, um: 2, grund: 'zu-kraeftig' });

	const zuDuenn = mitTipps({ verhaeltnis: 4.5 });
	const andere = zuDuenn.trinken(zuDuenn.versuch(17), { ertrag: 95 });
	urteil(andere, 'besser');
	expect(uebernehmen(andere)).toMatchObject({
		ergebnis: 'ausserhalb-der-grenzen',
		verstoesse: [{ feld: 'verhaeltnis', von: 1, bis: 5 }]
	});
	expect(zuDuenn.besteId()).toBe(zuDuenn.alte);

	const getroffen = mitTipps();
	const gezaehlt = getroffen.trinken(getroffen.versuch(17));
	urteil(gezaehlt, 'besser');
	expect(() => uebernehmen(gezaehlt)).toThrow(gezaehlt);
	expect(() => uebernehmen(getroffen.erster)).toThrow(getroffen.erster);
});
