import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { WORTE } from '#lib/reglerworte.ts';
import { endeVon, vergleichsreihe, wertBei } from '#lib/shot/messreihe.ts';
import { istPur } from '#lib/tippsaetze.ts';
import { duell, gezeigterVergleich, shot, type Shot } from '../rezeptbuch';
import { lesend, Unbekannt } from './lesend';
import { personenname, personSchema } from './person';
import { rezeptangaben, versionVerlangen } from './rezeptangaben';
import { letzterShot, shotzeile } from './shotzeile';

const SCHRITT_MS = 500;
const HOECHSTENS_MS = 240_000;

export function shotAnsehenAnbieten(server: McpServer): void {
	server.registerTool(
		'shotAnsehen',
		{
			description:
				'Liest einen einzelnen Shot genau: Messwerte, Regler, Duell, seine Rezeptversion, den ' +
				'Vergleichs-Shot aus dem Duell und als einziges Tool die Kurven. Ohne shotId ist der ' +
				'letzte Shot der Person aus den letzten 90 Tagen gemeint, ohne genannte Person der von ' +
				'Giang. Mit shotId zählt die Person des Shots, auch bei einem älteren. Dosis und Ertrag ' +
				'in g, Temperatur in °C, Druck in bar, Zeiten in s. ertrag an der Rezeptversion ist das ' +
				'Ziel. laufzeit zählt ab dem ersten Tropfen, sekundenDisplay ab dem Knopf. Ein höherer ' +
				'Mahlgrad ist gröber. staerke und geschmack gehen von -2 bis 2, 0 passt. kurve sind ' +
				'Paare [Sekunde ab dem ersten Tropfen, Gramm in der Tasse] in Schritten von 0,5 s, ' +
				'höchstens 240 s. Sie ist die ursprüngliche Aufzeichnung, von Hand korrigierte Werte ' +
				'können davon abweichen. Fehlt sie, nennt kurveFehlt den Grund.',
			inputSchema: z.strictObject({
				person: personSchema(),
				shotId: z.string().optional().describe('Kennung aus ueberblick oder verlauf')
			}),
			annotations: { readOnlyHint: true }
		},
		lesend(({ person, shotId }, jetzt) => {
			const id = shotId ?? letzterShot(person, jetzt)?.id;
			if (id === undefined) return { person: person.name, shot: null, vergleichsShot: null };
			const gesuchter = shot(id);
			if (!gesuchter || gesuchter.keinShot) throw new Unbekannt('Diesen Shot gibt es nicht.');
			const seinDuell = duell(id, jetzt);
			const vergleichsShotId = seinDuell && gezeigterVergleich(seinDuell);
			const vergleichsShot = vergleichsShotId === null ? null : shot(vergleichsShotId);
			return {
				person: personenname(gesuchter.kuerzel),
				shot: shotLesen(gesuchter, jetzt),
				vergleichsShot: vergleichsShot && shotLesen(vergleichsShot, jetzt)
			};
		})
	);
}

function shotLesen(gelesener: Shot, jetzt: Date) {
	const { dosis, sekundenDisplay, staerke, geschmack, werteVon, quelle } = gelesener;
	const version = versionVerlangen(gelesener.rezeptversionId);
	return {
		...shotzeile(gelesener, jetzt),
		dosis,
		sekundenDisplay,
		staerke: reglerLesen('staerke', staerke, gelesener),
		geschmack: reglerLesen('geschmack', geschmack, gelesener),
		werteVon,
		quelle,
		rezeptversion: rezeptangaben(version),
		...kurveLesen(gelesener, version.ertrag)
	};
}

function reglerLesen(
	regler: keyof typeof WORTE,
	stufe: number | null,
	{ getraenk }: Pick<Shot, 'getraenk'>
) {
	if (stufe === null) return null;
	const { stufen } = WORTE[regler][istPur(getraenk) ? 'pur' : 'milch'];
	return { stufe, worte: stufen[stufe + 2] ?? null };
}

function kurveLesen({ kurve }: Shot, zielmenge: number) {
	if (!kurve) return { kurve: null, kurveFehlt: 'Zu diesem Shot gibt es keine Aufzeichnung.' };
	const reihe = vergleichsreihe(kurve, zielmenge);
	if (!reihe) {
		return { kurve: null, kurveFehlt: 'In der Aufzeichnung ist kein Shot zu erkennen.' };
	}
	const ende = Math.min(endeVon(reihe).ms, HOECHSTENS_MS);
	const punkte = Array.from({ length: Math.floor(ende / SCHRITT_MS) + 1 }, (_, stelle) => {
		const { gramm } = wertBei(reihe, stelle * SCHRITT_MS);
		return [(stelle * SCHRITT_MS) / 1000, Math.round(gramm * 10) / 10];
	});
	return { kurve: punkte, kurveFehlt: null };
}
