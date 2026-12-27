import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { FIGUREN } from '#lib/figuren.ts';
import { istErlaubterWert } from '#lib/shotwerte.ts';
import { suchen, type Gefundene } from '../bohnenkatalog';
import {
	getraenkSchema,
	naechsteVersion,
	packungenVon,
	rezept,
	ueberblick,
	type Getraenk
} from '../rezeptbuch';
import { bohnenname } from '../verlaufsstand';
import { lesend } from './lesend';
import { personSchema, type Person } from './person';
import { eingetragenerMahlgrad, rezeptMitMahlgrad } from './rezeptangaben';
import { letzterShot, shotzeile } from './shotzeile';
import { zeitpunktAlsText } from './zeit';

type Packung = NonNullable<NonNullable<ReturnType<typeof rezept>>['packung']>;

export function ueberblickAnbieten(server: McpServer): void {
	server.registerTool(
		'ueberblick',
		{
			description:
				'Liest, was bei einer Person gerade ansteht: offene Bohnen mit ihren besten ' +
				'Rezeptversionen, die nächste Rezeptversion samt Grund, Tipp, wartender Vorschlag im ' +
				'Entdecker-Modus als entdecker, offener Vorschlag zum Mitrücken, offene Bestellungen, ' +
				'offene Duelle und der letzte Shot aus den letzten 90 Tagen. wartet an entdecker nennt, ' +
				'was vor „Probieren“ noch fehlt, null heißt nichts. Eine offene Bestellung ist ein angetipptes Getränk, zu dem noch kein Shot ' +
				'feststeht, angetipptAm ist beim Nachtragen der zeitpunkt. Ohne Rezept ist ' +
				'die Liste leer, denn eins entsteht erst beim Antippen in der App. ersterMahlgrad ' +
				'schlägt die App vor, solange die Packung noch keinen Mahlgrad hat. Dosis und Ertrag ' +
				'in g, Temperatur in °C, Druck in bar, Zeiten in s. ertrag an der Rezeptversion ist das ' +
				'Ziel. laufzeit zählt ab dem ersten Tropfen, ein höherer Mahlgrad ist gröber. ' +
				'staerke und geschmack am letzten Shot gehen von -2 bis 2, 0 passt. Tipp ' +
				'und Vorschlag von Claude tragen ihre Begründung. Was null ist, fehlt. Ohne genannte ' +
				'Person ist Giang gemeint.',
			inputSchema: z.strictObject({ person: personSchema() }),
			annotations: { readOnlyHint: true }
		},
		lesend(({ person }, jetzt) => {
			const letzter = letzterShot(person, jetzt);
			return {
				person: person.name,
				figur: FIGUREN.find(({ figur }) => figur === person.figur)?.name ?? null,
				offeneBohnen: suchen()
					.filter(({ zustand }) => zustand === 'offen')
					.map((bohne) => offeneBohneLesen(bohne, person, jetzt)),
				offeneBestellungen: offeneBestellungenLesen(person, jetzt),
				offeneDuelle: offeneDuelleLesen(person, jetzt),
				letzterShot: letzter && shotzeile(letzter, jetzt)
			};
		})
	);
}

function offeneBestellungenLesen({ kuerzel }: Person, jetzt: Date) {
	const offene = ueberblick(jetzt).find((person) => person.kuerzel === kuerzel)?.bestellungen ?? [];
	return offene.map(({ bohneId, getraenk, angetipptAm }) => ({
		bohneId,
		bohne: bohnenname(bohneId),
		getraenk,
		angetipptAm: zeitpunktAlsText(angetipptAm)
	}));
}

function offeneDuelleLesen({ kuerzel }: Person, jetzt: Date) {
	const offene = ueberblick(jetzt).find((person) => person.kuerzel === kuerzel)?.duelle ?? [];
	return offene.map(({ shotId, bohneId, getraenk, zeitpunkt }) => ({
		shotId,
		bohneId,
		bohne: bohnenname(bohneId),
		getraenk,
		zeitpunkt: zeitpunktAlsText(zeitpunkt)
	}));
}

function offeneBohneLesen(bohne: Gefundene, { kuerzel }: Person, jetzt: Date) {
	const { id, name, roestgrad, roestdatum, geoeffnetAm, offenePackungId } = bohne;
	return {
		id,
		name,
		roestgrad,
		roestdatum,
		geoeffnetAm: geoeffnetAm && zeitpunktAlsText(geoeffnetAm),
		eingemahlen: packungenVon(id).some((eine) => eine.id === offenePackungId && eine.eingemahlen),
		rezepte: getraenkSchema.options.flatMap(
			(getraenk) => rezeptstandLesen({ kuerzel, bohneId: id, getraenk }, jetzt) ?? []
		)
	};
}

function rezeptstandLesen(
	wahl: { kuerzel: string; bohneId: number; getraenk: Getraenk },
	jetzt: Date
) {
	const gelesenes = rezept(wahl, jetzt);
	const naechste = naechsteVersion(wahl, jetzt);
	if (!gelesenes || !naechste) return null;
	const { beste, tipp, entdecker, packung } = gelesenes;
	return {
		getraenk: wahl.getraenk,
		beste: rezeptMitMahlgrad(beste),
		naechste: { grund: naechste.grund, rezeptversion: rezeptMitMahlgrad(naechste.rezeptversion) },
		tipp,
		entdecker,
		vorschlag: eingetragenerMahlgrad(beste) === null ? null : vorschlagLesen(packung),
		ersterMahlgrad: ersterMahlgradLesen(packung)
	};
}

function vorschlagLesen(packung: Packung | null) {
	const vorschlag = packung?.vorschlag;
	return vorschlag && istErlaubterWert('mahlgrad', vorschlag.auf) ? vorschlag : null;
}

function ersterMahlgradLesen(packung: Packung | null) {
	const erster = packung?.ersterMahlgrad;
	if (!erster || !istErlaubterWert('mahlgrad', erster.mahlgrad)) return null;
	const { mahlgrad, bohneId } = erster;
	return { mahlgrad, bohneId, bohne: bohnenname(bohneId) };
}
