import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { rezepteadresse } from '#lib/rezepteadresse.ts';
import {
	druckverlaufAngabeSchema,
	getraenkSchema,
	rezept,
	tippAblegen,
	type Getraenk
} from '../rezeptbuch';
import { bohnenname } from '../verlaufsstand';
import { Abgelehnt, bohneVerlangen } from './lesend';
import { personSchema } from './person';
import { rezeptMitMahlgrad, versionVerlangen } from './rezeptangaben';
import { schreibend, SCHREIBEND } from './schreibend';

type Wahl = { kuerzel: string; bohneId: number; getraenk: Getraenk };

export function rezeptVorschlagenAnbieten(server: McpServer, adresse: string): void {
	server.registerTool(
		'rezeptVorschlagen',
		{
			description:
				'Legt einen Tipp mit Begründung zu einem Rezept ab, aber erst nach einem Ja im Chat. ' +
				'Nenn nur, was sich ändert, mindestens einen Wert, der Rest kommt von der besten ' +
				'Rezeptversion. Änderst du mehrere Werte, sag das dazu. Auf die Maschine kommt der Tipp ' +
				'erst, wenn jemand in der App „Probieren“ tippt. Ein neuer Tipp ersetzt den alten. ' +
				'mahlgrad ist die Zahl an der Mühle, höher ist gröber. Er gilt nur für dieses Rezept, ' +
				'die anderen Rezepte der Bohne rücken nicht mit. dosis in g, ins Sieb passen höchstens ' +
				'rund 19 g. temperatur in °C, druckverlauf in bar und s. Erfinde nichts über einen Shot, ' +
				'und sag dazu, wenn ein Wert geschätzt ist. Die Antwort nennt die fertigen Werte: ' +
				'Weichen sie vom Besprochenen ab, sag das. wartet ist null, wenn der Tipp jetzt in der ' +
				'App steht. Sonst nennt es den Grund, und dann schick den link noch nicht: ' +
				'keine-offene-packung, nicht-eingemahlen, neue-packung, mitgerueckt, kein-vergleich, ' +
				'vergleich-alt oder nochmal, dann kommt erst ein Shot mit der besten. Ohne genannte ' +
				'Person ist Giang gemeint.',
			inputSchema: z.strictObject({
				person: personSchema(),
				bohneId: z.int(),
				getraenk: getraenkSchema,
				begruendung: z.string().trim().min(1).describe('Steht am Tipp, höchstens 300 Zeichen'),
				dosis: z.number().optional(),
				verhaeltnis: z.number().optional().describe('Ertrag geteilt durch Dosis, 2 heißt 1:2'),
				temperatur: z.number().optional(),
				druckverlauf: druckverlaufAngabeSchema.optional(),
				mahlgrad: z.number().optional().describe('In halben Strichen')
			}),
			annotations: SCHREIBEND
		},
		schreibend(
			({ person: { kuerzel }, ...eingabe }, jetzt) => {
				bohneVerlangen(eingabe.bohneId);
				if (!rezept({ kuerzel, ...eingabe }, jetzt)) {
					throw new Abgelehnt(
						'Dieses Rezept gibt es noch nicht. Es entsteht erst beim Antippen in der App.'
					);
				}
				return tippAblegen({ kuerzel, ...eingabe, jetzt });
			},
			({ rezeptversionId }, { person, bohneId, getraenk }, jetzt) => {
				const wahl = { kuerzel: person.kuerzel, bohneId, getraenk };
				const abgelegte = rezeptMitMahlgrad(versionVerlangen(rezeptversionId));
				const { dosis, verhaeltnis, ertrag, temperatur, druckverlauf, mahlgrad } = abgelegte;
				return {
					person: person.name,
					bohne: { id: bohneId, name: bohnenname(bohneId) },
					getraenk,
					werte: { dosis, verhaeltnis, ertrag, temperatur, druckverlauf, mahlgrad },
					link: new URL(rezepteadresse(wahl), adresse).href,
					wartet: worauf(wahl, rezeptversionId, jetzt)
				};
			}
		)
	);
}

function worauf(wahl: Wahl, rezeptversionId: number, jetzt: Date) {
	const { packung, tipp, alsNaechstes } = rezept(wahl, jetzt) ?? {};
	if (!packung) return 'keine-offene-packung';
	const steht =
		tipp?.art === 'tipp' && tipp.von === 'claude' && tipp.rezeptversionId === rezeptversionId;
	if (steht) return null;
	if (!alsNaechstes) throw new Error(`Der Tipp ${rezeptversionId} steht nicht da, ohne Grund`);
	return alsNaechstes.grund;
}
