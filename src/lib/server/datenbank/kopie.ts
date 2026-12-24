import Database from 'better-sqlite3';
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	readdirSync,
	renameSync,
	rmSync,
	statSync
} from 'node:fs';
import { basename, dirname, join } from 'node:path';

const KOPIENAME =
	/^(?<vorsatz>(?<art>naechtlich|vor-deploy|vor-zurueckspielen)|vor-migration-\d+)-(?<zeitpunkt>\d{4}(-\d\d){2}T(\d\d-){3}\d{3}Z)\.sqlite$/;
const KOPIEN_BEHALTEN = 5;
const NAECHTE_BEHALTEN = 14 * 24 * 60 * 60 * 1000;
const NEBENDATEIEN = ['-wal', '-shm', '-journal'];

type EinfacheArt = 'naechtlich' | 'vor-deploy' | 'vor-zurueckspielen';

export interface Kopie {
	name: string;
	art: EinfacheArt | 'vor-migration';
	vorsatz: string;
	zeitpunkt: Date;
	groesse: number;
}

export type Sicherung =
	| { status: 'angelegt' | 'beschaedigt'; name: string }
	| { status: 'keine-datenbank' };

export async function kopieAnlegen(
	pfad: string,
	vorsatz: EinfacheArt | `vor-migration-${number}`,
	{ jetzt = new Date(), gewaehlt }: { jetzt?: Date; gewaehlt?: string } = {}
): Promise<string> {
	const ordner = kopienordner(pfad);
	const name = `${vorsatz}-${zeitpunktSchreiben(jetzt)}.sqlite`;
	await abziehen(pfad, join(ordner, '.unfertig'), (fertig) =>
		renameSync(fertig, join(ordner, name))
	);

	const kopien = kopienAuflisten(pfad);
	const neue = kopien.find((kopie) => kopie.name === name);
	if (!neue) throw new Error(`Die neue Kopie ${name} fehlt`);
	const aeltere = kopien.filter(
		(kopie) => kopie.art === neue.art && kopie !== neue && kopie.name !== gewaehlt
	);
	for (const kopie of ueberzaehlige(neue, aeltere)) rmSync(join(ordner, kopie.name));
	return name;
}

function ueberzaehlige(neue: Kopie, aeltere: Kopie[]): Kopie[] {
	switch (neue.art) {
		case 'naechtlich':
			return aeltere.filter(
				({ zeitpunkt }) => neue.zeitpunkt.getTime() - zeitpunkt.getTime() > NAECHTE_BEHALTEN
			);
		case 'vor-deploy':
		case 'vor-zurueckspielen':
			return aeltere.slice(KOPIEN_BEHALTEN - 1);
		case 'vor-migration': {
			const andereStaende = aeltere.filter(({ vorsatz }) => vorsatz !== neue.vorsatz);
			const behalten = andereStaende.slice(0, KOPIEN_BEHALTEN - 1);
			return aeltere.filter((kopie) => !behalten.includes(kopie));
		}
		default:
			return neue.art satisfies never;
	}
}

export function kopienAuflisten(pfad: string): Kopie[] {
	const ordner = kopienordner(pfad);
	if (!existsSync(ordner)) return [];
	return readdirSync(ordner)
		.flatMap((name) => {
			const { art, vorsatz = '', zeitpunkt = '' } = KOPIENAME.exec(name)?.groups ?? {};
			const am = zeitpunktLesen(zeitpunkt);
			if (Number.isNaN(am.getTime())) return [];
			const groesse = statSync(join(ordner, name)).size;
			return [{ name, art: artLesen(art), vorsatz, zeitpunkt: am, groesse }];
		})
		.sort((a, b) => b.zeitpunkt.getTime() - a.zeitpunkt.getTime());
}

function artLesen(art: string | undefined): Kopie['art'] {
	return art === 'naechtlich' || art === 'vor-deploy' || art === 'vor-zurueckspielen'
		? art
		: 'vor-migration';
}

export async function vorZurueckspielenSichern(
	pfad: string,
	gewaehlt?: string
): Promise<Sicherung> {
	if (!existsSync(pfad)) return { status: 'keine-datenbank' };
	if (istLesbar(pfad)) {
		const name = await kopieAnlegen(pfad, 'vor-zurueckspielen', { gewaehlt });
		return { status: 'angelegt', name };
	}
	const name = `beschaedigt-${zeitpunktSchreiben(new Date())}.sqlite`;
	mkdirSync(kopienordner(pfad), { recursive: true });
	for (const endung of ['', ...NEBENDATEIEN]) {
		if (existsSync(pfad + endung)) {
			copyFileSync(pfad + endung, join(kopienordner(pfad), name + endung));
		}
	}
	return { status: 'beschaedigt', name };
}

export async function kopieEinspielen(pfad: string, name: string): Promise<void> {
	if (!kopienAuflisten(pfad).some((kopie) => kopie.name === name)) {
		throw new Error(`Die Kopie „${name}“ gibt es nicht`);
	}
	const kopie = join(kopienordner(pfad), name);
	try {
		if (!istLesbar(kopie)) throw new Error(`Die Kopie ${name} ist beschädigt oder leer`);
		await abziehen(kopie, `${pfad}.unfertig`, (fertig) => {
			nebendateienEntfernen(pfad);
			renameSync(fertig, pfad);
		});
	} finally {
		nebendateienEntfernen(kopie);
	}
}

async function abziehen(
	quelle: string,
	unfertig: string,
	uebernehmen: (fertig: string) => void
): Promise<void> {
	const fertig = join(unfertig, 'kopie.sqlite');
	rmSync(unfertig, { recursive: true, force: true });
	mkdirSync(unfertig, { recursive: true });
	try {
		const db = new Database(quelle, { readonly: true });
		try {
			await db.backup(fertig);
		} finally {
			db.close();
		}
		uebernehmen(fertig);
	} finally {
		rmSync(unfertig, { recursive: true, force: true });
	}
}

function istLesbar(pfad: string): boolean {
	const db = new Database(pfad, { readonly: true });
	try {
		return (
			db.pragma('integrity_check', { simple: true }) === 'ok' &&
			Number(db.pragma('user_version', { simple: true })) >= 1
		);
	} catch (fehler) {
		if (istBeschaedigung(fehler)) return false;
		throw fehler;
	} finally {
		db.close();
	}
}

function istBeschaedigung(fehler: unknown): boolean {
	return fehler instanceof Database.SqliteError && /^SQLITE_(NOTADB|CORRUPT)/.test(fehler.code);
}

function nebendateienEntfernen(pfad: string): void {
	for (const endung of NEBENDATEIEN) rmSync(pfad + endung, { force: true });
}

function kopienordner(pfad: string): string {
	return join(dirname(pfad), 'kopien', basename(pfad));
}

function zeitpunktSchreiben(zeitpunkt: Date): string {
	return zeitpunkt.toISOString().replace(/[:.]/g, '-');
}

function zeitpunktLesen(text: string): Date {
	return new Date(text.replace(/T(\d\d)-(\d\d)-(\d\d)-/, 'T$1:$2:$3.'));
}
