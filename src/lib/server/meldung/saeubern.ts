const MARKE = '█';
const SICHTBAR = 8_000;

const ZUGAENGE = new RegExp(
	[
		String.raw`(?<=bearer(?:\s|%20|\+)+)[\w\-.~+/=%█]+`,
		String.raw`eyJ[\w\-█]*(?:\.[\w\-█]*){0,2}`,
		String.raw`(?<=bohnzo_zugang[\\"'\s]*(?:[=:]|%3a|%3d)[\\"'\s]*)[^\s;,"'&\\]+`,
		String.raw`\d{13}(?:\.|%2e)[\w\-█]{10,}`
	].join('|'),
	'gi'
);

export function saeubern(text: string): string {
	return geheimnisseErsetzen(text).replace(ZUGAENGE, MARKE);
}

function geheimnisseErsetzen(text: string): string {
	const geheimnisse = geheimnisseLesen().map((wert) => Array.from(wert, schreibweisen));
	let sauber = '';
	let ab = 0;
	for (let start = 0; start < Math.min(text.length, SICHTBAR); start++) {
		const ende = Math.max(start, ...geheimnisse.map((wert) => endeFinden(text, start, wert)));
		if (ende === start) continue;
		if (start >= ab) sauber += text.slice(ab, start) + MARKE;
		ab = Math.max(ab, ende);
	}
	return sauber + text.slice(ab, Math.max(ab, SICHTBAR));
}

function geheimnisseLesen(): string[] {
	return Object.entries(process.env).flatMap(([name, wert]) =>
		wert && istGeheim(name) ? [wert] : []
	);
}

function istGeheim(name: string): boolean {
	return (
		['HAUSHALTSPASSWORT', 'COOKIE_SCHLUESSEL', 'MCP_SCHLUESSEL'].includes(name) ||
		name.startsWith('FELLOW_')
	);
}

function endeFinden(text: string, start: number, geheimnis: string[][]): number {
	let enden = new Set([start]);
	for (const formen of geheimnis) {
		const naechste = new Set<number>();
		for (const ende of enden) {
			for (const form of formen) {
				if (text.startsWith(form, ende)) naechste.add(ende + form.length);
			}
		}
		if (naechste.size === 0) return start;
		enden = naechste;
	}
	return Math.max(...enden);
}

function schreibweisen(zeichen: string): string[] {
	const json = inJson(zeichen);
	const nurAscii = Array.from(
		{ length: zeichen.length },
		(_, stelle) => String.raw`\u${hex(zeichen.charCodeAt(stelle), 4)}`
	).join('');
	const formen = [zeichen, json, inJson(json), nurAscii, inJson(nurAscii)];
	if (zeichen === '/') formen.push('\\/', '\\\\/');

	const jedesByte = [...Buffer.from(zeichen)].map((byte) => `%${hex(byte, 2)}`).join('');
	const inUrl = [...formen.map(encodeURIComponent), jedesByte.toUpperCase()];
	const alle = [...formen, ...inUrl, ...inUrl.map(encodeURIComponent)];
	if (zeichen === ' ') alle.push('+');
	if (zeichen === '\\') alle.push('/');
	if ('\t\n\r'.includes(zeichen)) alle.push('');

	const klein = alle.map((form) =>
		form.replace(/%(?:25)*[0-9A-F]{2}/g, (byte) => byte.toLowerCase())
	);
	const gross = alle.map((form) =>
		form.replace(/(?<=\\u)[0-9a-f]{4}/g, (ziffern) => ziffern.toUpperCase())
	);
	return [...new Set([...alle, ...klein, ...gross])];
}

function inJson(text: string): string {
	return JSON.stringify(text).slice(1, -1);
}

function hex(zahl: number, stellen: number): string {
	return zahl.toString(16).padStart(stellen, '0');
}
