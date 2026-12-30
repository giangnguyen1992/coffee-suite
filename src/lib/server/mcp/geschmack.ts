import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { liegenNahBeieinander, stelleInWorten } from '#lib/geschmackssaetze.ts';
import { landname } from '#lib/laender.ts';
import { search, type FoundBean } from '../beanCatalog';
import {
	drinkingSummary,
	readTastePortrait,
	reviewRows,
	type Position,
	type ReviewRow
} from '../taste';
import { bohneVerlangen, lesend } from './lesend';
import { personSchema, type Person } from './person';
import { abSchema, seiteFuellen } from './seite';
import { zeitpunktAlsText } from './zeit';

type Eingeordnete = ReviewRow & { karte: FoundBean };

export function geschmackAnbieten(server: McpServer): void {
	server.registerTool(
		'geschmack',
		{
			description:
				'Liest, was einer Person schmeckt: immer ihren Geschmackssteckbrief, dazu je Bohne eine ' +
				'Zeile aus ihren Zeugnissen, die jüngste Packung zuerst. Ohne alle kommen nur ähnliche ' +
				'Bohnen: gleicher Röstgrad oder nah auf der Geschmackskarte. Verglichen wird mit ' +
				'bohneId, sonst mit den offenen Bohnen, sonst mit der ersten im Katalog, auch wenn ihre ' +
				'Packung noch zu ist. verglichenMit nennt sie. Mit alle: true kommen alle Zeilen, und ' +
				'verglichenMit bleibt leer. Steht bei weitere etwas, ruf das Tool mit denselben ' +
				'Angaben und diesem ab noch einmal auf. stelle geht je von 0 bis 1: fruchtig von ' +
				'schokoladig, nussig bis fruchtig, blumig, kraeftig von mild bis kräftig. shots zählt ' +
				'alle gültigen Shots der Person mit der Bohne, auch ältere als 90 Tage. getraenk ist ' +
				'das meistgetrunkene, rezeptversion dessen beste, mit Dosis und Ziel-Ertrag in g und ' +
				'Temperatur in °C. Was null ist, fehlt. Ohne genannte Person ist Giang gemeint.',
			inputSchema: z.strictObject({
				person: personSchema(),
				bohneId: z.int().optional(),
				alle: z.boolean().default(false),
				ab: abSchema
			}),
			annotations: { readOnlyHint: true }
		},
		lesend(({ person, bohneId, alle, ab }) => {
			if (bohneId !== undefined) bohneVerlangen(bohneId);
			const katalog = search();
			const karten = new Map(katalog.map((karte) => [karte.id, karte]));
			const zeilen = reviewRows({ initial: person.kuerzel }).flatMap((zeile): Eingeordnete[] => {
				const karte = karten.get(zeile.beanId);
				return karte ? [{ ...zeile, karte }] : [];
			});
			const verglichene = alle ? [] : vergleichsbohnenWaehlen(katalog, bohneId);
			const steckbrief = readTastePortrait(person.kuerzel);
			return seiteFuellen(
				{
					eintraege: alle ? zeilen : aehnlicheFinden(zeilen, verglichene),
					ab,
					lesen: (zeile) => zeileLesen(zeile, person)
				},
				(zeugnisse, weitere) => ({
					person: person.name,
					steckbrief: steckbrief && {
						ueberschrift: steckbrief.headline,
						saetze: steckbrief.sentences,
						zahlDerBohnen: steckbrief.beanCount,
						geschriebenAm: zeitpunktAlsText(steckbrief.writtenAt),
						neuereZeugnisse: steckbrief.newerReviews
					},
					verglichenMit: verglichene.map(({ id, name }) => ({ bohneId: id, bohne: name })),
					zeugnisse,
					weitere
				})
			);
		})
	);
}

function vergleichsbohnenWaehlen(katalog: FoundBean[], bohneId: number | undefined): FoundBean[] {
	if (bohneId !== undefined) return katalog.filter(({ id }) => id === bohneId);
	const offene = katalog.filter(({ state: zustand }) => zustand === 'open');
	return offene.length > 0 ? offene : katalog.slice(0, 1);
}

function aehnlicheFinden(zeilen: Eingeordnete[], verglichene: FoundBean[]): Eingeordnete[] {
	const stellen = new Map(zeilen.map(({ beanId: bohneId, position: stelle }) => [bohneId, stelle]));
	return zeilen.filter(({ position: stelle, karte }) =>
		verglichene.some(({ id, roastLevel: roestgrad }) => {
			const andere = stellen.get(id);
			const istNah = stelle && andere && liegenNahBeieinander(stelle, andere);
			return roestgrad === karte.roastLevel || istNah;
		})
	);
}

function zeileLesen(
	{ beanId: bohneId, position: stelle, rebuyVerdict: kaufurteil, karte }: Eingeordnete,
	{ kuerzel }: Person
) {
	const { shots, drink, best } = drinkingSummary({ initial: kuerzel, beanId: bohneId });
	return {
		bohneId,
		bohne: karte.name,
		roesterei: karte.roaster,
		roestgrad: karte.roastLevel,
		herkunft: karte.origin.map(landname),
		aufbereitung: karte.processing,
		geschmackswoerter: karte.tastingNotes,
		stelle: stelle && positionInGerman(stelle),
		kaufurteil,
		shots,
		getraenk: drink,
		rezeptversion: best && {
			dosis: best.dosis,
			ertrag: best.ertrag,
			temperatur: best.temperatur
		}
	};
}

export function positionInGerman(position: Position) {
	const { fruity, bold } = position;
	return { fruchtig: fruity, kraeftig: bold, worte: stelleInWorten(position) };
}
