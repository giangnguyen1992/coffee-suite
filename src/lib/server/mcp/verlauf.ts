import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { kalendertagVon } from '#lib/datum.ts';
import { aeltereShots, verlauf } from '../rezeptbuch';
import { versionVerlangen } from '../verlaufsstand';
import { getraenkAngabe } from './getraenk';
import { bohneVerlangen, lesend } from './lesend';
import { personSchema } from './person';
import { rezeptangaben } from './rezeptangaben';
import { abSchema, ohneLeeres, seiteFuellen } from './seite';
import { shotzeile, vorNeunzigTagen } from './shotzeile';
import { tagesbeginn, zeitpunktAlsText } from './zeit';

export function verlaufAnbieten(server: McpServer): void {
	server.registerTool(
		'verlauf',
		{
			description:
				'Liest viele Shots einer Person mit ihren Duellen und Rezeptversionen, die neuesten ' +
				'zuerst, ohne Kurven. Ohne seit kommen die letzten 90 Tage. aeltere nennt dann, wie ' +
				'viele Shots davor liegen und den Tag des jüngsten davon, mit seit bekommst du sie. ' +
				'Steht bei weitere etwas, ruf das Tool mit denselben Angaben und diesem ab noch einmal ' +
				'auf. Jeder Shot nennt über rezeptversionId seine Rezeptversion, sie steht einmal in ' +
				'rezeptversionen. nummer zählt je Rezept, ist also nicht eindeutig. Am Shot und an ' +
				'seinem duell fehlt, was leer oder falsch ist: ohne verunglueckt ist er nicht ' +
				'verunglückt, ohne urteil fehlt das Urteil. staerke und geschmack gehen von -2 ' +
				'bis 2, 0 passt. Fehlen sie am Shot, hat sie niemand eingetragen. ' +
				'flat-white, cappuccino und latte an älteren Shots gehören zum heutigen milchgetraenk. ' +
				'Dosis und Ertrag in g, Temperatur in °C, ' +
				'Druck in bar, Zeiten in s. ertrag an der Rezeptversion ist das Ziel. laufzeit zählt ab ' +
				'dem ersten Tropfen, ein höherer Mahlgrad ist gröber. Ohne genannte Person ist Giang ' +
				'gemeint.',
			inputSchema: z.strictObject({
				person: personSchema(),
				bohneId: z.int().optional(),
				getraenk: getraenkAngabe.optional(),
				seit: z.iso.date().optional().describe('Ab diesem Tag, JJJJ-MM-TT, auch älter als 90 Tage'),
				ab: abSchema
			}),
			annotations: { readOnlyHint: true }
		},
		lesend(({ person, seit: tag, ab, ...auswahl }, jetzt) => {
			if (auswahl.bohneId !== undefined) bohneVerlangen(auswahl.bohneId);
			const seit = tag === undefined ? vorNeunzigTagen(jetzt) : tagesbeginn(tag);
			const filter = { ...auswahl, kuerzel: person.kuerzel, seit };
			const aeltere = aeltereShots(filter);
			return seiteFuellen(
				{
					eintraege: verlauf(filter),
					ab,
					lesen: (shot) => {
						const zeile = shotzeile(shot, jetzt);
						return ohneLeeres({ ...zeile, duell: zeile.duell && ohneLeeres(zeile.duell) });
					}
				},
				(shots, weitere, gezeigte) => ({
					person: person.name,
					seit: zeitpunktAlsText(seit),
					shots,
					weitere,
					aeltere: aeltere && { ...aeltere, juengster: kalendertagVon(aeltere.juengster) },
					rezeptversionen: [...new Set(gezeigte.map((shot) => shot.rezeptversionId))].map((id) =>
						rezeptangaben(versionVerlangen(id))
					)
				})
			);
		})
	);
}
