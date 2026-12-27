import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import {
	bestellen,
	naechsteVersion,
	rezeptversion,
	rezeptversionen,
	tippAblegen,
	ueberblick
} from './index';
import { bestellt, mitTipps, nichtEingemahlen, rezeptAn, spaeter, urteil } from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

type MitTipps = ReturnType<typeof mitTipps>;

function abgelegt(giang: MitTipps, werte: Parameters<MitTipps['vonClaude']>[0]): number {
	const ergebnis = giang.vonClaude(werte);
	if (ergebnis.ergebnis !== 'gespeichert') throw new Error(`Es kam ${ergebnis.ergebnis}`);
	return ergebnis.rezeptversionId;
}

test('Claudes Tipp steht statt des Tipps nach Regeln da, bis er erledigt ist', () => {
	const giang = mitTipps();
	const { alte } = giang;
	giang.regeln(-1, 0);
	const nachRegeln = giang.tipp();
	const kennung = giang.angebot().kennung;
	const werte = { verhaeltnis: 1.6, temperatur: 90 };
	const erster = abgelegt(giang, werte);
	const vonClaude = (rezeptversionId: number) => ({ art: 'tipp', von: 'claude', rezeptversionId });
	expect(giang.tipp()).toMatchObject({
		...vonClaude(erster),
		...werte,
		dosis: 18,
		ertrag: 28.8,
		druckverlauf: giang.stand().beste.druckverlauf,
		begruendung: 'Mehr Süße'
	});
	expect(giang.probieren(kennung)).toEqual({ ergebnis: 'ueberholt' });

	const ueberholte = giang.angebot().kennung;
	const druckverlauf = { vorbruehen: null, stufen: [{ druck: 6, dauer: 30 }], abfall: null };
	const zweiter = abgelegt(giang, { ...werte, druckverlauf });
	expect(giang.tipp()).toMatchObject({ ...vonClaude(zweiter), druckverlauf });
	expect(giang.ablehnen(ueberholte)).toBe('ueberholt');
	expect(giang.probieren()).toEqual({ ergebnis: 'angenommen', rezeptversionId: zweiter });
	expect(giang.besteId()).toBe(alte);

	const offener = giang.trinken(zweiter);
	expect(giang.tipp()).toMatchObject(vonClaude(zweiter));
	urteil(offener, 'weiss-nicht-mehr');
	expect(giang.stand()).toMatchObject({ alsNaechstes: null, tipp: vonClaude(zweiter) });
	giang.trinken(zweiter);
	giang.trinken();
	expect(giang.stand()).toMatchObject({ alsNaechstes: null, tipp: vonClaude(zweiter) });
	urteil(giang.trinken(zweiter, { ertrag: 20 }), 'besser');
	expect(giang.stand()).toMatchObject({
		alsNaechstes: null,
		mengenhinweis: { menge: 'zu-wenig' },
		tipp: vonClaude(zweiter)
	});
	expect(giang.ablehnen()).toBe('abgelehnt');
	expect(giang.stand()).toMatchObject({ alsNaechstes: null, tipp: null });
	giang.trinken();
	expect(giang.stand()).toMatchObject({ alsNaechstes: null, tipp: nachRegeln });

	const dritter = abgelegt(giang, werte);
	const entschieden = giang.trinken(dritter);
	urteil(entschieden, 'gleich');
	expect(giang.tipp()).toEqual(nachRegeln);
	urteil(entschieden, 'weiss-nicht-mehr');
	expect(giang.tipp()).toMatchObject(vonClaude(dritter));

	const andere = giang.versuch(17);
	const sieg = giang.trinken(andere);
	urteil(sieg, 'weiss-nicht-mehr');
	expect(giang.stand()).toMatchObject({
		alsNaechstes: { rezeptversionId: andere, grund: 'nochmal' },
		tipp: vonClaude(dritter)
	});
	urteil(sieg, 'besser');
	expect(giang.tipp()).toEqual({ art: 'regler-fehlen', shotId: sieg });
	urteil(sieg, 'schlechter');
	expect(giang.tipp()).toMatchObject(vonClaude(dritter));
	giang.waehlen(andere);
	expect(giang.tipp()).toMatchObject(vonClaude(dritter));
	giang.waehlen(dritter);
	expect(giang.tipp()).toEqual({ art: 'regler-fehlen', shotId: null });

	const steht = mitTipps();
	steht.regeln(0, 0);
	const gleicheWerte = abgelegt(steht, { verhaeltnis: 28.4 / 18 });
	expect(steht.tipp()).toMatchObject(vonClaude(gleicheWerte));
	steht.ablehnen();
	expect(steht.probieren()).not.toMatchObject({ rezeptversionId: gleicheWerte });

	const { giang: wartender, bohneId } = nichtEingemahlen();
	const inPackung = { kuerzel: 'G', bohneId, getraenk: 'milchgetraenk' } as const;
	const ablegen = (weiteres: Partial<Parameters<typeof tippAblegen>[0]>) =>
		tippAblegen({ ...inPackung, begruendung: 'Kühler', jetzt: spaeter(), ...weiteres });
	expect(ablegen({ temperatur: 90 })).toMatchObject({ ergebnis: 'gespeichert' });
	expect(wartender.stand().tipp).toBeNull();
	wartender.passtSo();
	wartender.trinken();
	expect(wartender.stand().tipp).toMatchObject({ von: 'claude', temperatur: 90 });

	expect(ablegen({ temperatur: 95, verhaeltnis: 6 })).toEqual({
		ergebnis: 'ausserhalb-der-grenzen',
		verstoesse: [
			{ feld: 'verhaeltnis', wert: 6, von: 1, bis: 5 },
			{ feld: 'temperatur', wert: 95, von: 50, bis: 94 }
		]
	});
	expect(ablegen({ temperatur: 92 })).toEqual({ ergebnis: 'wie-die-beste' });
	expect(() => ablegen({ temperatur: 91, begruendung: ' ' })).toThrow();
	expect(() => ablegen({ temperatur: 91, getraenk: 'espresso' })).toThrow('espresso');
	expect(wartender.stand().tipp).toMatchObject({ temperatur: 90 });
});

test.each([{ mahlgrad: 18.5 }, { mahlgrad: 18.5, temperatur: 90 }])(
	'ein Tipp mit %o nennt die Zahl für die Mühle, und die anderen Rezepte der Bohne bleiben stehen',
	(werte) => {
		const giang = mitTipps();
		const espresso = rezeptAn('G', giang.bohneId, { getraenk: 'espresso', abstand: 1 });
		const andere = () => [giang.helena.mahlgrad(), espresso.mahlgrad()];
		const vorher = andere();
		const id = abgelegt(giang, werte);
		expect(giang.tipp()).toMatchObject({ ...werte, rezeptversionId: id });
		expect(giang.mahlgrad()).toBe(20);

		expect(giang.probieren()).toEqual({ ergebnis: 'angenommen', rezeptversionId: id });
		expect(andere()).toEqual(vorher);
		urteil(giang.trinken(id, { mahlgrad: 18.5 }), 'besser');
		expect(giang.stand().beste).toMatchObject({ ...werte, id });
		expect(andere()).toEqual(vorher);
	}
);

const PROBIERT: Record<string, (giang: MitTipps, id: number) => void> = {
	bestellt: ({ wahl }, rezeptversionId) => {
		const bestellung = bestellen({ ...wahl, rezeptversionId, jetzt: spaeter() });
		expect(bestellung.ergebnis).toBe('bestellt');
	},
	getrunken: (giang, id) => void giang.trinken(id),
	'als Fellow-Profil auf der Maschine': (_, id) => {
		datenbank()
			.prepare(
				`INSERT INTO fellow_profil (person_id, getraenk, fellow_id, rezeptversion_id, angetippt_am)
				SELECT id, 'milchgetraenk', 'erfunden', ?, ? FROM person WHERE kuerzel = 'G'`
			)
			.run(id, spaeter().toISOString());
	}
};

test('ein neuer Tipp ersetzt den alten, und nur ein nie probierter wird gelöscht', () => {
	const giang = mitTipps();
	const alter = abgelegt(giang, { temperatur: 90 });
	const neuer = abgelegt(giang, { temperatur: 91 });
	expect(rezeptversion(alter)).toBeNull();
	expect(giang.tipp()).toMatchObject({ rezeptversionId: neuer, temperatur: 91 });
	urteil(giang.trinken(giang.versuch(17)), 'besser');
	expect(giang.tipp()).not.toMatchObject({ von: 'claude' });

	for (const [art, probieren] of Object.entries(PROBIERT)) {
		const andere = mitTipps();
		const probierter = abgelegt(andere, { temperatur: 90 });
		probieren(andere, probierter);
		const danach = abgelegt(andere, { temperatur: 91 });
		expect(rezeptversion(probierter)?.temperatur, art).toBe(90);
		expect(andere.tipp(), art).toMatchObject({ rezeptversionId: danach });
	}

	const { giang: wartender, bohneId } = nichtEingemahlen();
	const wahl = { kuerzel: 'G', bohneId, getraenk: 'milchgetraenk' } as const;
	tippAblegen({ ...wahl, temperatur: 90, begruendung: 'Kühler', jetzt: spaeter() });
	expect(wartender.stand().tipp).toBeNull();
	wartender.trinken(undefined, { laufzeit: 12 });
	expect(wartender.stand()).toMatchObject({
		packung: { eingemahlen: true },
		tipp: { von: 'claude', temperatur: 90 }
	});
});

test('ein angenommener Tipp bleibt dran, wenn Claude danach einen neuen ablegt', () => {
	const giang = mitTipps();
	giang.regeln(-1, null);
	const nachRegeln = giang.probieren();
	const vonClaude = abgelegt(giang, { temperatur: 90 });
	const naechste = naechsteVersion(giang.wahl, spaeter());
	expect(nachRegeln).toEqual({
		ergebnis: 'angenommen',
		rezeptversionId: naechste?.rezeptversion.id
	});
	expect(naechste?.grund).toBe('tipp');

	const angenommene = bestellt('G', giang.bohneId, 'milchgetraenk', {
		rezeptversionId: vonClaude,
		jetzt: spaeter()
	});
	expect(angenommene).toMatchObject({ zustand: 'aktiv', rezeptversionId: vonClaude });
	abgelegt(giang, { temperatur: 91 });
	expect(ueberblick(spaeter())[0]?.bestellungen).toContainEqual(angenommene);
	expect(giang.tipp()).toMatchObject({ temperatur: 91 });
});

test('von einem nie probierten Tipp aus ändern Mahlgrad und Dosis nichts, von einem bestellten schon', () => {
	const giang = mitTipps();
	const { wahl, dosieren, eintragen } = giang;
	const tipp = abgelegt(giang, { temperatur: 90 });
	const vorher = rezeptversionen(wahl);
	expect(eintragen(18, { rezeptversionId: tipp })).toEqual({ ergebnis: 'ueberholt' });
	expect(dosieren(17, tipp)).toEqual({ ergebnis: 'ueberholt' });
	expect(rezeptversionen(wahl)).toEqual(vorher);

	bestellt('G', giang.bohneId, 'milchgetraenk', { rezeptversionId: tipp, jetzt: spaeter() });
	expect(eintragen(18, { rezeptversionId: tipp }).ergebnis).toBe('nur-dieses-rezept');
	expect(dosieren(17, tipp).ergebnis).toBe('gespeichert');
	expect(rezeptversionen(wahl)).toMatchObject([
		{ dosis: 17, temperatur: 90, herkunft: 'von-hand' },
		{ mahlgrad: 18, temperatur: 90, herkunft: 'von-hand' },
		...vorher.map(({ id }) => ({ id }))
	]);
});
