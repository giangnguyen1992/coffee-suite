import { z } from 'zod';
import { datenbank } from '../datenbank';
import { zeitpunktAusText } from '../datenbank/spalten';
import { zuletztAufgespielt } from '../maschine';
import { getraenkSchema, HEUTIGES_GETRAENK } from '../rezeptbuch';
import { istBestellungNieBestaetigt } from './uebertragung';

const abloesende = z.array(
	z.object({
		id: z.number(),
		kuerzel: z.string(),
		getraenk: getraenkSchema,
		rezeptversionId: z.number(),
		angetipptAm: zeitpunktAusText
	})
);

export function passtZurBestellung({
	bestellungId,
	rezeptversionId,
	packungId
}: {
	bestellungId: number;
	rezeptversionId: number;
	packungId: number;
}): boolean {
	const passende = datenbank()
		.prepare(
			`SELECT 1
			FROM bestellung
			JOIN rezeptversion AS bestellte ON bestellte.id = bestellung.rezeptversion_id
			JOIN rezeptversion AS gezogene ON gezogene.rezept_id = bestellte.rezept_id
			WHERE bestellung.id = ? AND bestellung.packung_id = ? AND gezogene.id = ?`
		)
		.get(bestellungId, packungId, rezeptversionId);
	return passende !== undefined;
}

export function wurdeAbgeloest(bestellungId: number, ersterTropfen: Date): boolean {
	const spaetere = datenbank()
		.prepare(
			`SELECT naechste.id, kuerzel, ${HEUTIGES_GETRAENK} AS getraenk, naechste.rezeptversion_id AS rezeptversionId,
				naechste.angetippt_am AS angetipptAm
			FROM bestellung
			JOIN bestellung AS naechste
				ON (naechste.angetippt_am, naechste.id) > (bestellung.angetippt_am, bestellung.id)
			JOIN rezeptversion ON rezeptversion.id = naechste.rezeptversion_id
			JOIN rezept ON rezept.id = rezept_id
			JOIN person ON person.id = naechste.person_id
			WHERE bestellung.id = ? AND bestellung.zustand <> 'gab-keinen' AND naechste.angetippt_am < ?`
		)
		.all(bestellungId, ersterTropfen.toISOString());
	return abloesende.parse(spaetere).some(lagVielleichtBereit);
}

function lagVielleichtBereit(bestellung: z.infer<typeof abloesende>[number]): boolean {
	const liegendes = zuletztAufgespielt(bestellung);
	return (
		!istBestellungNieBestaetigt(bestellung) ||
		liegendes?.rezeptversionId === bestellung.rezeptversionId ||
		liegendes?.schreibenIstOffen === true
	);
}
