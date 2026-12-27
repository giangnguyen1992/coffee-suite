import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { rezepteadresse } from '#lib/rezepteadresse.ts';
import { druckverlaufAngabeSchema, rezept, tippAblegen, type Getraenk } from '../rezeptbuch';
import { bohnenname, versionVerlangen } from '../verlaufsstand';
import { getraenkAngabe } from './getraenk';
import { Abgelehnt, bohneVerlangen } from './lesend';
import { personSchema } from './person';
import { rezeptMitMahlgrad } from './rezeptangaben';
import { OHNE_REZEPT, schreibend, SCHREIBEND } from './schreibend';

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
				'vergleich-alt oder nochmal, dann kommt erst ein Shot mit der besten. Mit entdecker wird ' +
				'daraus ein Vorschlag im Entdecker-Modus, aber nur, wenn jemand ausdrücklich etwas ganz ' +
				'anderes will, alles andere ist ein Tipp. Er steht in der App als „Mutig heute?“ unter ' +
				'dem normalen Rezept. Dran kommt er erst mit „Probieren“, auch sein Mahlgrad: Trag den ' +
				'vorher nicht mit mahlgradEintragen ein. Pro Rezept wartet nur ein Vorschlag von dir, ' +
				'Tipp oder Entdecker, ein neuer ersetzt den anderen. Nennt wartet mit entdecker ' +
				'nicht-eingemahlen, neue-packung, mitgerueckt oder kein-vergleich, steht er trotzdem ' +
				'schon in der App, und nur „Probieren“ geht noch nicht: Schick den link und sag das ' +
				'dazu. Nur bei keine-offene-packung steht er noch nicht da. Ohne genannte Person ist ' +
				'Giang gemeint.',
			inputSchema: z.strictObject({
				person: personSchema(),
				bohneId: z.int(),
				getraenk: getraenkAngabe,
				begruendung: z.string().trim().min(1).describe('Steht am Tipp, höchstens 300 Zeichen'),
				dosis: z.number().optional(),
				verhaeltnis: z.number().optional().describe('Ertrag geteilt durch Dosis, 2 heißt 1:2'),
				temperatur: z.number().optional(),
				druckverlauf: druckverlaufAngabeSchema.optional(),
				mahlgrad: z.number().optional().describe('In halben Strichen'),
				entdecker: z
					.strictObject({
						erwarteteLaufzeit: z.number().describe('In s ab dem ersten Tropfen')
					})
					.optional()
					.describe('Nur für etwas ganz anderes')
			}),
			annotations: SCHREIBEND
		},
		schreibend(
			({ person: { kuerzel }, ...eingabe }, jetzt) => {
				bohneVerlangen(eingabe.bohneId);
				if (!rezept({ kuerzel, ...eingabe }, jetzt)) {
					throw new Abgelehnt(OHNE_REZEPT);
				}
				return tippAblegen({ kuerzel, ...eingabe, jetzt });
			},
			({ rezeptversionId }, { person, bohneId, getraenk, entdecker }, jetzt) => {
				const wahl = { kuerzel: person.kuerzel, bohneId, getraenk };
				const abgelegte = rezeptMitMahlgrad(versionVerlangen(rezeptversionId));
				const { dosis, verhaeltnis, ertrag, temperatur, druckverlauf, mahlgrad } = abgelegte;
				return {
					person: person.name,
					bohne: { id: bohneId, name: bohnenname(bohneId) },
					getraenk,
					werte: { dosis, verhaeltnis, ertrag, temperatur, druckverlauf, mahlgrad },
					link: new URL(rezepteadresse(wahl), adresse).href,
					...(entdecker && { erwarteteLaufzeit: abgelegte.erwarteteLaufzeit }),
					wartet: entdecker
						? rezept(wahl, jetzt)?.versuchWartetAuf
						: worauf(wahl, rezeptversionId, jetzt)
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
