const PRUEFUNGEN = {
	anmelden: 'Anmelden, Token erneuern, das neue gilt',
	lesen: 'Gerät und Profilliste haben die erwartete Form',
	version: 'Anlegen mit zu kleiner settingsVersion ergibt 400',
	grenzen: 'Anlegen mit Dosis 31 und Verhältnis 0,9 ergibt 400 und nennt beide Felder',
	anlegen: 'Anlegen, nach höchstens 10 s synced, mit genau den geschickten Werten',
	aendern: 'Ändern ebenso, unter derselben ID',
	umschalten: 'Umschalten ist nach höchstens 10 s zu sehen',
	aufraeumen: 'Zurückschalten und Löschen, alle anderen Profile sind unverändert'
};

type Pruefung = keyof typeof PRUEFUNGEN;
type Arbeit<Ergebnis> = (abweichung: (text: string) => void) => Promise<Ergebnis>;

export function protokollFuehren(zeigen: (zeile: string) => void, abbruch: AbortSignal) {
	const offene = Object.entries(PRUEFUNGEN).map(([pruefung, titel], index) => ({
		pruefung,
		titel: `${index + 1}. ${titel}`
	}));
	let istBestanden = true;

	function eintragen(ausgang: string, gruende: string[] = []): void {
		const titel = offene.shift()?.titel ?? '';
		const zeile = `${ausgang.padEnd(14)}${titel}`;
		zeigen(gruende.length > 0 ? `${zeile}: ${gruende.join('; ')}` : zeile);
		if (ausgang !== 'bestanden') istBestanden = false;
	}

	function auslassenBis(pruefung?: Pruefung): void {
		while (offene[0] && offene[0].pruefung !== pruefung) eintragen('nicht geprüft');
	}

	async function ausfuehren<Ergebnis>(
		pruefung: Pruefung,
		arbeit: Arbeit<Ergebnis>
	): Promise<Ergebnis> {
		auslassenBis(pruefung);
		const abweichungen: string[] = [];
		try {
			const ergebnis = await arbeit((text) => abweichungen.push(text));
			eintragen(abweichungen.length > 0 ? 'ABGEWICHEN' : 'bestanden', abweichungen);
			return ergebnis;
		} catch (fehler) {
			const grund = fehler instanceof Error ? fehler.message : String(fehler);
			const istAbgebrochen = abbruch.aborted && fehler === abbruch.reason;
			eintragen('GESCHEITERT', [...abweichungen, istAbgebrochen ? 'abgebrochen' : grund]);
			throw fehler;
		}
	}

	return {
		pruefen<Ergebnis>(
			pruefung: Exclude<Pruefung, 'aufraeumen'>,
			arbeit: Arbeit<Ergebnis>
		): Promise<Ergebnis> {
			return ausfuehren(pruefung, async (abweichung) => {
				abbruch.throwIfAborted();
				return arbeit(abweichung);
			});
		},
		aufraeumen: (arbeit: Arbeit<void>) => ausfuehren('aufraeumen', arbeit),
		abschliessen(): boolean {
			auslassenBis();
			zeigen(istBestanden ? 'Der Abgleich ist bestanden.' : 'Der Abgleich ist nicht bestanden.');
			return istBestanden;
		}
	};
}
