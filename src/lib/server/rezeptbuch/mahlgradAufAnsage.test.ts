import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import {
	besteAufAnsage,
	mahlgradAufAnsage,
	mitrueckenVorschlagen,
	naechsteVersion,
	rezeptversionen,
	ueberblick
} from './index';
import {
	bestellt,
	mitTipps,
	nichtEingemahlen,
	rezeptAn,
	spaeter,
	urteil,
	verunglueckt
} from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

type Lage = Pick<ReturnType<typeof mitTipps>, 'bohneId' | 'wahl' | 'vonClaude'>;

const gespeichertes = () => datenbank().serialize().toString('base64');

const eintragen = ({ wahl }: Pick<Lage, 'wahl'>, mahlgrad: number) =>
	mahlgradAufAnsage({ ...wahl, mahlgrad, jetzt: spaeter() });

function abgelehnt(versuchen: () => { ergebnis: string }) {
	const vorher = gespeichertes();
	const absage = versuchen();
	expect(gespeichertes() === vorher).toBe(true);
	return absage;
}

function idVon(abgelegter: ReturnType<Lage['vonClaude']>): number {
	if (abgelegter.ergebnis !== 'gespeichert') throw new Error(`Es kam ${abgelegter.ergebnis}`);
	return abgelegter.rezeptversionId;
}

function aktivieren({ bohneId }: Pick<Lage, 'bohneId'>) {
	const jetzt = spaeter();
	const aktive = ueberblick(jetzt)
		.flatMap(({ bestellungen }) => bestellungen)
		.find(({ zustand }) => zustand === 'aktiv');
	bestellt('G', bohneId, 'milchgetraenk', { uebernehmen: aktive?.id, jetzt });
}

test('ein angesagter Mahlgrad gilt nach dem Einmahlen nur für dieses Rezept, davor und bei offenem Vorschlag für alle', () => {
	const giang = mitTipps();
	const { wahl, bohneId, alte } = giang;
	const tipp = giang.vonClaude({ mahlgrad: 18 });
	expect(abgelehnt(() => eintragen(giang, 18))).toEqual({ ergebnis: 'wartender-versuch' });
	expect(eintragen(giang, 19)).toMatchObject({
		ergebnis: 'gespeichert',
		betroffene: [{ kuerzel: 'G', getraenk: 'milchgetraenk', von: 20, auf: 19 }]
	});
	const [eigene] = rezeptversionen(wahl);
	expect(eigene).toMatchObject({ mahlgrad: 19, herkunft: 'von-hand-claude', istBeste: false });
	expect(naechsteVersion(wahl, spaeter())).toMatchObject({
		grund: 'von-hand',
		rezeptversion: { id: eigene?.id }
	});
	expect(giang.helena.mahlgrad()).toBe(20);
	expect(abgelehnt(() => eintragen(giang, 20))).toEqual({
		ergebnis: 'gab-es-schon',
		rezeptversionId: alte,
		nummer: 3,
		istBeste: true
	});

	aktivieren(giang);
	expect(abgelehnt(() => eintragen(giang, 21))).toEqual({ ergebnis: 'gerade-aktiv' });

	mitrueckenVorschlagen({ bohneId, striche: -1, begruendung: 'Gealtert', jetzt: spaeter() });
	expect(eintragen(giang, 17.5)).toMatchObject({
		betroffene: [
			{ kuerzel: 'G', von: 19, auf: 17.5 },
			{ kuerzel: 'H', von: 20, auf: 18.5 }
		]
	});
	expect(giang.packung()).toMatchObject({
		vorschlag: null,
		letzteAenderung: { quelle: 'claude', grund: 'vorschlag' }
	});
	expect(rezeptversionen(wahl)[0]?.id).toBe(eigene?.id);

	const frisch = nichtEingemahlen();
	const espresso = rezeptAn('G', frisch.bohneId, { getraenk: 'espresso', abstand: 2 });
	const milch = { kuerzel: 'G', bohneId: frisch.bohneId, getraenk: 'milchgetraenk' } as const;
	expect(eintragen({ wahl: milch }, 16).ergebnis).toBe('gespeichert');
	expect([frisch.giang.mahlgrad(), espresso.mahlgrad()]).toEqual([16, 18]);

	const ohneDuell = mitTipps();
	const wartender = ohneDuell.vonClaude({ mahlgrad: 18 });
	verunglueckt(ohneDuell.erster);
	expect(abgelehnt(() => eintragen(ohneDuell, 18))).toEqual({ ergebnis: 'wartender-versuch' });
	expect(eintragen(ohneDuell, 22).ergebnis).toBe('gespeichert');
	expect(ohneDuell.stand().beste).toMatchObject({ mahlgrad: 22, herkunft: 'von-hand-claude' });
	aktivieren(ohneDuell);
	expect(abgelehnt(() => eintragen(ohneDuell, 23))).toEqual({ ergebnis: 'gerade-aktiv' });
	expect([tipp.ergebnis, wartender.ergebnis]).toEqual(['gespeichert', 'gespeichert']);

	const ohneTipp = mitTipps();
	const abgelehnter = idVon(ohneTipp.vonClaude({ mahlgrad: 18 }));
	expect(ohneTipp.ablehnen()).toBe('abgelehnt');
	expect(eintragen(ohneTipp, 18).ergebnis).toBe('gespeichert');
	const [neue, davor] = rezeptversionen(ohneTipp.wahl);
	expect(neue).toMatchObject({ mahlgrad: 18, herkunft: 'von-hand-claude' });
	expect(davor?.id).toBe(abgelehnter);
	expect(naechsteVersion(ohneTipp.wahl, spaeter())?.rezeptversion.id).toBe(neue?.id);
	expect(ohneTipp.tipp()).not.toMatchObject({ von: 'claude' });
});

test('zur besten wird auf Ansage nur eine Version, die schon einmal gültig getrunken ist', () => {
	const giang = mitTipps();
	const { alte, wahl } = giang;
	const neue = giang.versuch(17);
	urteil(giang.trinken(neue), 'besser');
	const nieGetrunkene = giang.versuch(16.5);
	const tipp = giang.vonClaude({ temperatur: 90 });
	const waehlen = (rezeptversionId: number) =>
		besteAufAnsage({ rezeptversionId, jetzt: spaeter() });

	for (const id of [nieGetrunkene, idVon(tipp)]) {
		expect(abgelehnt(() => waehlen(id))).toEqual({ ergebnis: 'nie-getrunken' });
	}
	expect(abgelehnt(() => waehlen(999))).toEqual({ ergebnis: 'unbekannte-version' });
	expect(waehlen(alte)).toEqual({ ergebnis: 'gespeichert' });
	expect(giang.besteId()).toBe(alte);
	const wartender = giang.vonClaude({ temperatur: 90 });
	const naechsteId = () => naechsteVersion(wahl, spaeter())?.rezeptversion.id;
	expect(naechsteId()).toBe(alte);
	const vorher = gespeichertes();
	expect(waehlen(alte)).toEqual({ ergebnis: 'gespeichert' });
	expect(gespeichertes() === vorher).toBe(true);

	expect(eintragen(giang, 17).ergebnis).toBe('gespeichert');
	expect(giang.besteId()).toBe(alte);
	expect(naechsteId()).not.toBe(alte);
	expect(waehlen(alte)).toEqual({ ergebnis: 'gespeichert' });
	expect([giang.besteId(), naechsteId()]).toEqual([alte, alte]);
	expect(giang.tipp()).toMatchObject({ von: 'claude', rezeptversionId: idVon(wartender) });
});
