import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import { tippAblegen } from './index';
import { mitTipps, nichtEingemahlen, spaeter, urteil } from './vorbereitung';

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
	const inPackung = { kuerzel: 'G', bohneId, getraenk: 'latte' } as const;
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
