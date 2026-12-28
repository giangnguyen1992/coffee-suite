import { isDeepStrictEqual } from 'node:util';

const HOECHSTLAENGE = 60;
const VORLAUF = 30;

export function werteZeigen(pfad: string, davor: unknown, danach: unknown): string[] {
	if (isDeepStrictEqual(davor, danach)) return [];
	const sindListen = Array.isArray(davor) && Array.isArray(danach);
	if (sindListen || (istObjekt(davor) && istObjekt(danach))) {
		const alte = new Map<string, unknown>(Object.entries(davor));
		const neue = new Map<string, unknown>(Object.entries(danach));
		return [...new Set([...alte.keys(), ...neue.keys()])].flatMap((teil) =>
			werteZeigen(
				sindListen ? `${pfad}[${teil}]` : `${pfad}.${teil}`,
				alte.get(teil),
				neue.get(teil)
			)
		);
	}
	const alter = alsZeichen(davor, 'fehlte');
	const neuer = alsZeichen(danach, 'fehlt jetzt');
	const stelle = alter.findIndex((zeichen, index) => zeichen !== neuer[index]);
	return [
		`  ${pfad}`,
		`    davor: ${ausschneiden(alter, stelle)}`,
		`    danach: ${ausschneiden(neuer, stelle)}`
	];
}

function istObjekt(wert: unknown): wert is object {
	return typeof wert === 'object' && wert !== null && !Array.isArray(wert);
}

function alsZeichen(wert: unknown, fehlend: string): string[] {
	return Array.from(wert === undefined ? fehlend : JSON.stringify(wert));
}

function ausschneiden(zeichen: string[], stelle: number): string {
	if (zeichen.length <= HOECHSTLAENGE) return zeichen.join('');
	const beginn = Math.max(0, stelle - VORLAUF);
	const rest = beginn > 0 ? ['…', ...zeichen.slice(beginn)] : zeichen;
	if (rest.length <= HOECHSTLAENGE) return rest.join('');
	return `${rest.slice(0, HOECHSTLAENGE - 1).join('')}…`;
}
