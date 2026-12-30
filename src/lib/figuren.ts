export const FIGUREN = [
	{ figur: 'bohne', name: 'Bohne' },
	{ figur: 'tasse', name: 'Tasse' },
	{ figur: 'mokka', name: 'Mokkakanne' },
	{ figur: 'croissant', name: 'Croissant' },
	{ figur: 'tropfen', name: 'Milchtropfen' }
] as const;

export type Figur = (typeof FIGUREN)[number]['figur'];

export const STIMMUNGEN = ['wartet', 'laeuft', 'fragt', 'sieg', 'pech', 'schlaeft'] as const;

export type Stimmung = (typeof STIMMUNGEN)[number];

// Jede Macke mit ihrer Dauer in Millisekunden. Wie sie aussieht, steht im Stil der Figur.
export const MACKEN: Record<Figur, Record<string, number>> = {
	bohne: {
		umschauen: 1800,
		zucken: 900,
		tippeln: 2100,
		winken: 2300,
		augenzucken: 1000,
		huepfer: 650
	},
	tasse: { gaehnen: 2700, einnicken: 2600, schaumrichten: 2000, kratzen: 1800 },
	mokka: { uhr: 2200, dampfablassen: 1500, stampfen: 1700, augenrollen: 1400, grummeln: 1500 },
	croissant: { kusshand: 2200, wimpern: 1300, abklopfen: 1900, pose: 2200 },
	tropfen: { erschrecken: 1400, umschauen: 1900, wabbeln: 1500, blubbern: 1900, winken: 1900 }
};
