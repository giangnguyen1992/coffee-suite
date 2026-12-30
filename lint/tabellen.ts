export const TABELLEN_JE_MODUL: Record<string, string[]> = {
	rezeptbuch: [
		'person',
		'packung',
		'rezept',
		'rezeptversion',
		// Best recipe version
		'beste_wechsel',
		'bestellung',
		'shot',
		'kurve',
		'duell',
		'mahlgrad_aenderung',
		'mahlgrad_vorschlag',
		'uebliche_laufzeit'
	],
	bohnenkatalog: ['bohne', 'bohne_land', 'bohne_bild', 'startvorschlag'],
	geschmack: [
		'zeugnis',
		// Taste portrait
		'steckbrief'
	],
	maschine: ['fellow_profil']
};
