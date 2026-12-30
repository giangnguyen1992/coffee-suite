const MARK = '█';
const VISIBLE = 8_000;

const CREDENTIALS = new RegExp(
	[
		String.raw`(?<=bearer(?:\s|%20|\+)+)[\w\-.~+/=%█]+`,
		String.raw`eyJ[\w\-█]*(?:\.[\w\-█]*){0,2}`,
		String.raw`(?<=bohnzo_zugang[\\"'\s]*(?:[=:]|%3a|%3d)[\\"'\s]*)[^\s;,"'&\\]+`,
		String.raw`\d{13}(?:\.|%2e)[\w\-█]{10,}`
	].join('|'),
	'gi'
);

export function sanitize(text: string): string {
	return replaceSecrets(text).replace(CREDENTIALS, MARK);
}

function replaceSecrets(text: string): string {
	const secrets = readSecrets().map((value) => Array.from(value, spellings));
	let clean = '';
	let from = 0;
	for (let start = 0; start < Math.min(text.length, VISIBLE); start++) {
		const end = Math.max(start, ...secrets.map((value) => findEnd(text, start, value)));
		if (end === start) continue;
		if (start >= from) clean += text.slice(from, start) + MARK;
		from = Math.max(from, end);
	}
	return clean + text.slice(from, Math.max(from, VISIBLE));
}

function readSecrets(): string[] {
	return Object.entries(process.env).flatMap(([name, value]) =>
		value && isSecret(name) ? [value] : []
	);
}

function isSecret(name: string): boolean {
	return (
		['HAUSHALTSPASSWORT', 'COOKIE_SCHLUESSEL', 'MCP_SCHLUESSEL'].includes(name) ||
		name.startsWith('FELLOW_')
	);
}

function findEnd(text: string, start: number, secret: string[][]): number {
	let ends = new Set([start]);
	for (const forms of secret) {
		const next = new Set<number>();
		for (const end of ends) {
			for (const form of forms) {
				if (text.startsWith(form, end)) next.add(end + form.length);
			}
		}
		if (next.size === 0) return start;
		ends = next;
	}
	return Math.max(...ends);
}

function spellings(char: string): string[] {
	const json = inJson(char);
	const asciiOnly = Array.from(
		{ length: char.length },
		(_, index) => String.raw`\u${hex(char.charCodeAt(index), 4)}`
	).join('');
	const forms = [char, json, inJson(json), asciiOnly, inJson(asciiOnly)];
	if (char === '/') forms.push('\\/', '\\\\/');

	const everyByte = [...Buffer.from(char)].map((byte) => `%${hex(byte, 2)}`).join('');
	const inUrl = [...forms.map(encodeURIComponent), everyByte.toUpperCase()];
	const all = [...forms, ...inUrl, ...inUrl.map(encodeURIComponent)];
	if (char === ' ') all.push('+');
	if (char === '\\') all.push('/');
	if ('\t\n\r'.includes(char)) all.push('');

	const lower = all.map((form) =>
		form.replace(/%(?:25)*[0-9A-F]{2}/g, (byte) => byte.toLowerCase())
	);
	const upper = all.map((form) =>
		form.replace(/(?<=\\u)[0-9a-f]{4}/g, (digits) => digits.toUpperCase())
	);
	return [...new Set([...all, ...lower, ...upper])];
}

function inJson(text: string): string {
	return JSON.stringify(text).slice(1, -1);
}

function hex(number: number, length: number): string {
	return number.toString(16).padStart(length, '0');
}
