const RUHE_MS = 10 * 60_000;
const BETRIEB_AB_ZEHNTEL = 11;

export function ruheErzeugen() {
	let bezug: number | undefined;
	let gebrauchtUm = 0;
	return {
		gebraucht(jetzt: number) {
			gebrauchtUm = jetzt;
		},
		sollAusschalten(gramm: number, jetzt: number): boolean {
			const zehntel = Math.round(gramm * 10);
			if (bezug === undefined || Math.abs(zehntel - bezug) >= BETRIEB_AB_ZEHNTEL) {
				bezug = zehntel;
				gebrauchtUm = jetzt;
			}
			if (jetzt - gebrauchtUm < RUHE_MS) return false;
			gebrauchtUm = jetzt;
			return true;
		}
	};
}
