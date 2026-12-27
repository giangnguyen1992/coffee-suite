import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { STUNDE } from '#lib/dauer.ts';
import { bohneAnlegen } from '../bohnenkatalog/vorbereitung';
import { datenbank, datenbankStarten } from '../datenbank';
import { mahlgradverlauf, packungOeffnen, packungSpeichern } from './index';
import { nach, offeneBohne, rezeptAn } from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

const amTag = (tag: number, stunden = 0) => nach((tag * 24 + stunden) * STUNDE);

test('der Mahlgradverlauf zeigt das Mitrücken beider Packungen mit dem Abstand der gefragten Version, je Tag einen Wert', () => {
	const { bohneId, packungId: alte } = offeneBohne();
	const giang = rezeptAn('G', bohneId, { abstand: 4 });
	const erste = giang.stand().beste.id;
	expect(mahlgradverlauf(erste, amTag(0))).toBeNull();

	giang.stellen(24, { jetzt: amTag(0) });
	giang.stellen(23.5, { jetzt: amTag(2) });
	giang.stellen(23, { jetzt: amTag(2, 1) });
	giang.stellen(22, { jetzt: amTag(5) });
	giang.stellen(20, { jetzt: amTag(7) });
	giang.stellen(22, { jetzt: amTag(7, 1) });
	const imSchrank = packungSpeichern({ bohneId, jetzt: amTag(8) });
	packungOeffnen({
		packungId: imSchrank,
		andere: [{ packungId: alte, istLeer: true }],
		jetzt: amTag(9)
	});
	giang.stellen(21.5, { jetzt: amTag(11) });

	expect(giang.mahlgrad()).toBe(21.5);
	const vorher = {
		ab: 'oeffnen',
		diese: {
			stufen: [
				{ tag: 0, mahlgrad: 22 },
				{ tag: 2, mahlgrad: 21.5 }
			],
			bis: 5
		},
		vorige: {
			stufen: [
				{ tag: 0, mahlgrad: 24 },
				{ tag: 2, mahlgrad: 23 },
				{ tag: 5, mahlgrad: 22 }
			],
			bis: 9
		}
	};
	expect(mahlgradverlauf(erste, amTag(14))).toEqual(vorher);

	giang.passtSo();
	const eigene = giang.eintragen(20, { jetzt: amTag(13) });
	if (eigene.ergebnis !== 'nur-dieses-rezept') throw new Error(`Es kam ${eigene.ergebnis}`);
	expect(mahlgradverlauf(eigene.rezeptversionId, amTag(14))).toEqual({
		ab: 'oeffnen',
		diese: {
			stufen: [
				{ tag: 0, mahlgrad: 20.5 },
				{ tag: 2, mahlgrad: 20 }
			],
			bis: 5
		},
		vorige: {
			stufen: [
				{ tag: 0, mahlgrad: 22.5 },
				{ tag: 2, mahlgrad: 21.5 },
				{ tag: 5, mahlgrad: 20.5 }
			],
			bis: 9
		}
	});
	expect(mahlgradverlauf(erste, amTag(14))).toEqual(vorher);
});

const AB_ROESTUNG = {
	ab: 'roestung',
	vorige: { tage: [5, 7, 8], bis: 16 },
	diese: { tage: [6], bis: 8 }
};
const AB_OEFFNEN = {
	ab: 'oeffnen',
	vorige: { tage: [0, 2, 3], bis: 11 },
	diese: { tage: [0], bis: 2 }
};
const ROESTDATEN: [string, (string | undefined)[], object][] = [
	['beide bekannt', ['2026-12-20', '2026-12-30'], AB_ROESTUNG],
	['bei der vorigen fehlt es', [undefined, '2026-12-30'], AB_OEFFNEN],
	['bei dieser fehlt es', ['2026-12-20', undefined], AB_OEFFNEN],
	['bei dieser nach dem Öffnen', ['2026-12-20', '2027-01-06'], AB_OEFFNEN],
	['bei der vorigen nach dem Öffnen', ['2026-12-26', '2026-12-30'], AB_OEFFNEN],
	['am Tag des Öffnens geröstet', ['2026-12-25', '2027-01-05'], { ...AB_OEFFNEN, ab: 'roestung' }]
];

test.each(ROESTDATEN)(
	'gezählt wird in Kalendertagen in Berlin ab Röstdatum oder für beide ab dem Öffnen: %s',
	(_, [roestdatumVorige, roestdatumDieser], erwartet) => {
		const { bohneId } = bohneAnlegen();
		const kaufen = (roestdatum: string | undefined, geoeffnet: Date, leere: number[]) => {
			const packungId = packungSpeichern({ bohneId, roestdatum, jetzt: geoeffnet });
			const andere = leere.map((eine) => ({ packungId: eine, istLeer: true }));
			packungOeffnen({ packungId, andere, jetzt: geoeffnet });
			return packungId;
		};
		const vorige = kaufen(roestdatumVorige, new Date('2026-12-24T23:30:00Z'), []);
		const giang = rezeptAn('G', bohneId);
		giang.stellen(23, { jetzt: new Date('2026-12-24T23:40:00Z') });
		giang.stellen(22, { jetzt: new Date('2026-12-27T22:59:00Z') });
		giang.stellen(21, { jetzt: new Date('2026-12-27T23:01:00Z') });
		kaufen(roestdatumDieser, new Date('2027-01-04T23:30:00Z'), [vorige]);

		const tageVon = ({ stufen, bis }: { stufen: { tag: number }[]; bis: number }) => ({
			tage: stufen.map(({ tag }) => tag),
			bis
		});
		const gelesener = mahlgradverlauf(giang.stand().beste.id, new Date('2027-01-06T23:01:00Z'));
		expect(gelesener).not.toBeNull();
		expect(
			gelesener && {
				ab: gelesener.ab,
				vorige: gelesener.vorige && tageVon(gelesener.vorige),
				diese: tageVon(gelesener.diese)
			}
		).toEqual(erwartet);
	}
);
