import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { liegenNahBeieinander, stelleInWorten } from '#lib/geschmackssaetze.ts';
import { landname } from '#lib/laender.ts';
import { search, type FoundBean } from '../beanCatalog';
import { getrunkenes, steckbriefLesen, zeugniszeilen, type Zeugniszeile } from '../geschmack';
import { bohneVerlangen, lesend } from './lesend';
import { personSchema, type Person } from './person';
import { abSchema, seiteFuellen } from './seite';
import { zeitpunktAlsText } from './zeit';

type Eingeordnete = Zeugniszeile & { karte: FoundBean };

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
			const zeilen = zeugniszeilen(person).flatMap((zeile): Eingeordnete[] => {
				const karte = karten.get(zeile.bohneId);
				return karte ? [{ ...zeile, karte }] : [];
			});
			const verglichene = alle ? [] : vergleichsbohnenWaehlen(katalog, bohneId);
			const steckbrief = steckbriefLesen(person.kuerzel);
			return seiteFuellen(
				{
					eintraege: alle ? zeilen : aehnlicheFinden(zeilen, verglichene),
					ab,
					lesen: (zeile) => zeileLesen(zeile, person)
				},
				(zeugnisse, weitere) => ({
					person: person.name,
					steckbrief: steckbrief && {
						...steckbrief,
						geschriebenAm: zeitpunktAlsText(steckbrief.geschriebenAm)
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
	const stellen = new Map(zeilen.map(({ bohneId, stelle }) => [bohneId, stelle]));
	return zeilen.filter(({ stelle, karte }) =>
		verglichene.some(({ id, roastLevel: roestgrad }) => {
			const andere = stellen.get(id);
			const istNah = stelle && andere && liegenNahBeieinander(stelle, andere);
			return roestgrad === karte.roastLevel || istNah;
		})
	);
}

function zeileLesen({ bohneId, stelle, kaufurteil, karte }: Eingeordnete, { kuerzel }: Person) {
	const { shots, getraenk, beste } = getrunkenes({ kuerzel, bohneId });
	return {
		bohneId,
		bohne: karte.name,
		roesterei: karte.roaster,
		roestgrad: karte.roastLevel,
		herkunft: karte.origin.map(landname),
		aufbereitung: karte.processing,
		geschmackswoerter: karte.tastingNotes,
		stelle: stelle && { ...stelle, worte: stelleInWorten(stelle) },
		kaufurteil,
		shots,
		getraenk,
		rezeptversion: beste && {
			dosis: beste.dosis,
			ertrag: beste.ertrag,
			temperatur: beste.temperatur
		}
	};
}
