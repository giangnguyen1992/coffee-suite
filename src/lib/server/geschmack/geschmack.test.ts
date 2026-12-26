import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import {
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	shotAendern,
	zaehlenLassen
} from '../rezeptbuch';
import { eingemahlen, mitTipps, spaeter, verunglueckt } from '../rezeptbuch/vorbereitung';
import {
	geschmackskarte,
	kaufurteile,
	offeneZeugnisse,
	spaeter as spaeterSagen,
	traumbohnen,
	zeugnisSpeichern,
	zeugnisseVon
} from './index';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

const HIER = { fruchtig: 0.2, kraeftig: 0.7 };
const DORT = { fruchtig: 0.9, kraeftig: 0.1 };

type Antwort = Partial<
	Pick<Parameters<typeof zeugnisSpeichern>[0], 'stelle' | 'kaufurteil' | 'quelle'>
>;

const antworten = (packungId: number, antwort: Antwort, kuerzel = 'G') =>
	zeugnisSpeichern({ kuerzel, packungId, quelle: 'app', jetzt: spaeter(), ...antwort });
const gefragt = (kuerzel = 'G') =>
	offeneZeugnisse({ kuerzel }).map(({ packungId, istVollstaendig }) => ({
		packungId,
		istVollstaendig
	}));
const vonGiang = (packungId: number) =>
	zeugnisseVon(packungId)?.personen.find(({ kuerzel }) => kuerzel === 'G');

const leerWerden = {
	'über packungLeer': ({ packungId }: Lage) => packungLeer({ packungId, jetzt: spaeter() }),
	'beim Öffnen der nächsten': ({ bohneId, packungId }: Lage) => {
		const naechste = packungSpeichern({ bohneId, jetzt: spaeter() });
		const andere = [{ packungId, istLeer: true }];
		packungOeffnen({ packungId: naechste, andere, jetzt: spaeter() });
	}
};
type Lage = Pick<ReturnType<typeof mitTipps>, 'bohneId' | 'packungId'>;

test.each(Object.entries(leerWerden))(
	'gefragt wird, wer mit der leeren Packung einen gültigen Shot hatte, %s',
	(_, leeren) => {
		const lage = mitTipps();
		const { packungId, erster } = lage;
		const beide = { G: [{ packungId, istVollstaendig: false }], H: [] };
		const alle = () => ({ G: gefragt('G'), H: gefragt('H') });

		expect(alle()).toEqual({ G: [], H: [] });
		lage.regeln(0, -1);
		const heisser = lage.probieren();
		if (heisser.ergebnis !== 'angenommen') throw new Error('Der Tipp war überholt');
		const auffaelliger = lage.trinken(heisser.rezeptversionId, { laufzeit: 15 });
		leeren(lage);
		expect(alle()).toEqual(beide);

		verunglueckt(erster);
		expect(alle()).toEqual({ G: [], H: [] });
		expect(antworten(packungId, { stelle: HIER })).toBe('geschlossen');
		expect(zaehlenLassen({ shotId: auffaelliger, jetzt: spaeter() }).ergebnis).toBe('gespeichert');
		expect(alle()).toEqual(beide);
		shotAendern({ id: auffaelliger, keinShot: true, jetzt: spaeter() });
		expect(alle()).toEqual({ G: [], H: [] });
	}
);

test('„Später“ hält die Frage einmal, erst „Weiß nicht mehr“ oder ein vollständiges Zeugnis beendet sie', () => {
	const { packungId, helena } = eingemahlen();
	helena.trinken();
	const sagen = (kuerzel: string, weissNichtMehr: boolean) =>
		spaeterSagen({ kuerzel, packungId, weissNichtMehr, jetzt: spaeter() });
	expect(sagen('G', false)).toBe('geschlossen');
	packungLeer({ packungId, jetzt: spaeter() });
	const offen = [{ packungId, istVollstaendig: false }];

	expect(sagen('G', true)).toBe('fragt-nochmal');
	expect(sagen('G', false)).toBe('fragt-nochmal');
	expect(sagen('G', false)).toBe('fragt-nochmal');
	expect(gefragt('G')).toEqual(offen);
	antworten(packungId, { stelle: HIER });
	expect(sagen('G', true)).toBe('beendet');
	expect(gefragt('G')).toEqual([]);
	expect(sagen('G', false)).toBe('geschlossen');
	expect(vonGiang(packungId)).toMatchObject({ stelle: HIER, kaufurteil: null });

	expect(gefragt('H')).toEqual(offen);
	antworten(packungId, { stelle: HIER }, 'H');
	expect(gefragt('H')).toEqual(offen);
	antworten(packungId, { kaufurteil: 'gern-mal' }, 'H');
	expect(gefragt('H')).toEqual([]);
});

test('vor dem Leerwerden geht das Zeugnis ab fünf gültigen Shots, danach wird es einmal bestätigt', () => {
	const { packungId, giang } = eingemahlen();
	const weitere = [giang.trinken(), giang.trinken(), giang.trinken()];
	verunglueckt(giang.trinken());
	expect(antworten(packungId, { stelle: HIER })).toBe('geschlossen');
	expect(zeugnisseVon(packungId)?.personen).toEqual([]);
	giang.trinken();
	expect(antworten(packungId, { stelle: HIER })).toBe('gespeichert');
	expect(antworten(packungId, {})).toBe('geschlossen');
	expect(antworten(packungId, { kaufurteil: 'immer-wieder' })).toBe('gespeichert');
	weitere.forEach(verunglueckt);
	expect(antworten(packungId, { stelle: DORT })).toBe('gespeichert');
	expect(gefragt()).toEqual([]);

	packungLeer({ packungId, jetzt: spaeter() });
	expect(gefragt()).toEqual([{ packungId, istVollstaendig: true }]);
	expect(antworten(packungId, {})).toBe('gespeichert');
	expect(gefragt()).toEqual([]);
	expect(vonGiang(packungId)).toMatchObject({ stelle: DORT, kaufurteil: 'immer-wieder' });
});

test('je Person und Packung gibt es ein Zeugnis, auf der Karte zählt die jüngste mit vollständigem', () => {
	const { bohneId, packungId, giang, helena } = eingemahlen();
	helena.trinken();
	const naechste = packungSpeichern({ bohneId, jetzt: spaeter() });
	packungLeer({ packungId, jetzt: spaeter() });
	antworten(packungId, { kaufurteil: 'gern-mal' });
	antworten(packungId, { stelle: HIER });
	antworten(packungId, { stelle: DORT });
	antworten(packungId, { stelle: HIER, kaufurteil: 'nicht-nochmal' }, 'H');
	expect(zeugnisseVon(packungId)?.personen).toMatchObject([
		{ kuerzel: 'G', stelle: DORT, kaufurteil: 'gern-mal' },
		{ kuerzel: 'H', stelle: HIER, kaufurteil: 'nicht-nochmal' }
	]);

	packungOeffnen({ packungId: naechste, jetzt: spaeter() });
	giang.trinken();
	packungLeer({ packungId: naechste, jetzt: spaeter() });
	const karte = (ohnePackungId?: number) => geschmackskarte({ kuerzel: 'G', ohnePackungId });
	antworten(naechste, { stelle: HIER });
	expect(karte()).toMatchObject([{ packungId, stelle: DORT, kaufurteil: 'gern-mal' }]);
	antworten(naechste, { kaufurteil: 'immer-wieder' });
	antworten(packungId, { stelle: DORT });
	const juengstes = { packungId: naechste, bohneId, stelle: HIER, kaufurteil: 'immer-wieder' };
	expect(karte()).toEqual([expect.objectContaining(juengstes)]);
	expect(karte(naechste)).toMatchObject([{ packungId, stelle: DORT }]);
});

test('die Herkunft wechselt nur mit der Stelle', () => {
	const { packungId } = eingemahlen();
	packungLeer({ packungId, jetzt: spaeter() });
	const herkunftNach = (antwort: Antwort) => {
		expect(antworten(packungId, antwort)).toBe('gespeichert');
		return vonGiang(packungId)?.quelle;
	};
	expect(herkunftNach({ stelle: HIER, quelle: 'claude' })).toBe('claude');
	expect(herkunftNach({ kaufurteil: 'gern-mal' })).toBe('claude');
	expect(herkunftNach({})).toBe('claude');
	expect(herkunftNach({ stelle: HIER })).toBe('app');
	expect(herkunftNach({ kaufurteil: 'immer-wieder', quelle: 'claude' })).toBe('app');
	expect(herkunftNach({ stelle: DORT, quelle: 'claude' })).toBe('claude');
});

test('Traumbohne ist, was bei den zwei jüngsten beurteilten Packungen einer Person „Immer wieder“ bekam', () => {
	const { bohneId, packungId: erste, giang, helena } = eingemahlen();
	helena.trinken();
	const [dritte, zweite, vierte] = [1, 2, 3].map(() =>
		packungSpeichern({ bohneId, jetzt: spaeter() })
	) as [number, number, number];
	const austrinken = (packungId: number) => {
		packungOeffnen({ packungId, jetzt: spaeter() });
		giang.trinken();
		helena.trinken();
		packungLeer({ packungId, jetzt: spaeter() });
	};
	const alle = () => ({ G: traumbohnen({ kuerzel: 'G' }), H: traumbohnen({ kuerzel: 'H' }) });

	packungLeer({ packungId: erste, jetzt: spaeter() });
	antworten(erste, { kaufurteil: 'immer-wieder' });
	austrinken(zweite);
	antworten(zweite, { kaufurteil: 'immer-wieder' }, 'H');
	expect(alle()).toEqual({ G: [], H: [] });
	antworten(zweite, { kaufurteil: 'immer-wieder' });
	expect(alle()).toEqual({ G: [bohneId], H: [] });

	austrinken(dritte);
	antworten(dritte, { stelle: HIER });
	expect(alle()).toEqual({ G: [bohneId], H: [] });
	antworten(dritte, { kaufurteil: 'gern-mal' });
	expect(alle()).toEqual({ G: [], H: [] });
	austrinken(vierte);
	antworten(vierte, { kaufurteil: 'immer-wieder' });
	expect(alle()).toEqual({ G: [], H: [] });
	antworten(dritte, { kaufurteil: 'immer-wieder' });
	expect(alle()).toEqual({ G: [bohneId], H: [] });
});

test('ein Kaufurteil führt zur jüngsten Packung, zu der die Person antworten darf', () => {
	const { bohneId, packungId: erste, giang } = eingemahlen();
	const [zweite, dritte] = [1, 2].map(() => packungSpeichern({ bohneId, jetzt: spaeter() })) as [
		number,
		number
	];
	const oeffnen = (packungId: number) => packungOeffnen({ packungId, jetzt: spaeter() });
	const trinken = (anzahl: number) => Array.from({ length: anzahl }, () => giang.trinken());
	const nurGiang = (zeile: object) => [
		{
			bohneId,
			personen: [{ kuerzel: 'G', kaufurteil: null, zuletzt: null, istTraumbohne: false, ...zeile }]
		}
	];
	const weissNichtMehr = () =>
		spaeterSagen({ kuerzel: 'G', packungId: erste, weissNichtMehr: true, jetzt: spaeter() });

	expect(kaufurteile()).toEqual([]);
	packungLeer({ packungId: erste, jetzt: spaeter() });
	expect(kaufurteile()).toEqual(nurGiang({ packungId: erste }));
	expect([weissNichtMehr(), weissNichtMehr()]).toEqual(['fragt-nochmal', 'beendet']);
	oeffnen(zweite);
	trinken(4);
	expect(kaufurteile()).toEqual(nurGiang({ packungId: erste }));
	antworten(erste, { kaufurteil: 'immer-wieder' });
	expect(kaufurteile()).toEqual(nurGiang({ packungId: erste, kaufurteil: 'immer-wieder' }));

	trinken(1);
	expect(kaufurteile()).toEqual(nurGiang({ packungId: zweite, zuletzt: 'immer-wieder' }));
	antworten(zweite, { kaufurteil: 'immer-wieder' });
	const traum = { kaufurteil: 'immer-wieder', istTraumbohne: true };
	expect(kaufurteile()).toEqual(nurGiang({ packungId: zweite, ...traum }));
	packungLeer({ packungId: zweite, jetzt: spaeter() });
	oeffnen(dritte);
	expect(kaufurteile(bohneId)).toEqual(nurGiang({ packungId: zweite, ...traum }));
	expect(kaufurteile(bohneId + 1)).toEqual([]);
});
