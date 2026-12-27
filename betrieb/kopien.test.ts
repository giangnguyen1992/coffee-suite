import Database from 'better-sqlite3';
import { spawnSync } from 'node:child_process';
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	truncateSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, vi } from 'vite-plus/test';
import { umgebungOhneGit } from './ohneGit';

vi.setConfig({ testTimeout: 30_000 });

const ordner = mkdtempSync(join(tmpdir(), 'bohnzo-'));
const pfad = join(ordner, 'bohnzo.sqlite');
const kopien = join(ordner, 'kopien', 'bohnzo.sqlite');

test('Einspielen bringt genau die gewählte Kopie zurück und ändert sonst nichts', () => {
	mitVollemWal('eins');
	const eins = kopieren('anlegen', 'vor-deploy').ausgabe;
	expect(eins).toMatch(/^vor-deploy-[\dTZ-]+\.sqlite$/);

	mitVollemWal('zwei');
	const zwei = kopieren('anlegen', 'vor-zurueckspielen', eins).ausgabe;
	expect(kopieren('auflisten').ausgabe).toMatch(new RegExp(`^${zwei} .*\n${eins} `));

	expect(kopieren('einspielen', eins).code).toBe(0);
	expect(readdirSync(ordner).sort()).toEqual(['bohnzo.sqlite', 'kopien']);
	expect(notizen()).toEqual(['eins']);
	expect(readdirSync(kopien).sort()).toEqual([eins, zwei]);
	kopieren('einspielen', zwei);
	expect(notizen()).toEqual(['zwei']);

	const beschaedigt = 'naechtlich-2026-12-01T02-00-00-000Z.sqlite';
	copyFileSync(join(kopien, eins), join(kopien, beschaedigt));
	truncateSync(join(kopien, beschaedigt), 5000);
	const leer = 'naechtlich-2026-12-02T02-00-00-000Z.sqlite';
	writeFileSync(join(kopien, leer), '');
	mitVollemWal('drei');
	const vorher = dateien();
	const unbekannt = 'vor-deploy-2020-01-01T00-00-00-000Z.sqlite';
	for (const falsch of [beschaedigt, leer, unbekannt, `../bohnzo.sqlite/${eins}`, '']) {
		expect(kopieren('einspielen', falsch).code, falsch).toBe(1);
		expect(dateien(), falsch).toEqual(vorher);
	}
	expect(notizen()).toEqual(['drei']);

	const alte = [1, 2, 3, 4, 5].map(
		(tag) => `vor-zurueckspielen-2026-12-0${tag}T09-00-00-000Z.sqlite`
	);
	for (const name of alte) copyFileSync(join(kopien, eins), join(kopien, name));
	rmSync(join(kopien, zwei));
	const [aelteste = ''] = alte;
	const sicherung = kopieren('anlegen', 'vor-zurueckspielen', aelteste).ausgabe;
	expect(liegenDa('vor-zurueckspielen')).toEqual([...alte, sicherung]);
	expect(kopieren('einspielen', aelteste).code).toBe(0);
	expect(notizen()).toEqual(['eins']);
	const naechste = kopieren('anlegen', 'vor-zurueckspielen').ausgabe;
	expect(liegenDa('vor-zurueckspielen')).toEqual([...alte.slice(2), sicherung, naechste]);

	rmSync(pfad);
	expect(kopieren('anlegen', 'vor-zurueckspielen', eins)).toEqual({ code: 0, ausgabe: '' });
	expect(kopieren('einspielen', sicherung).code).toBe(0);
	expect(notizen()).toEqual(['drei']);

	const [kaputt, kaputtesWal] = ['Kaffee über die Datenbank gekippt'.repeat(300), 'und ins WAL'];
	writeFileSync(pfad, kaputt);
	writeFileSync(`${pfad}-wal`, kaputtesWal);
	expect(kopieren('anlegen', 'vor-zurueckspielen', eins)).toEqual({ code: 0, ausgabe: '' });
	expect(kopieren('einspielen', eins).code).toBe(0);
	expect(notizen()).toEqual(['eins']);
	const daneben = liegenDa('beschaedigt').map((name) => readFileSync(join(kopien, name), 'utf8'));
	expect(daneben).toEqual(expect.arrayContaining([kaputt, kaputtesWal]));
	expect(kopieren('auflisten').ausgabe).not.toContain('beschaedigt');
});

function kopieren(...argumente: string[]) {
	const { status, stdout } = spawnSync(process.execPath, ['betrieb/kopien.ts', ...argumente], {
		env: { ...umgebungOhneGit(), DATENBANK_PFAD: pfad },
		encoding: 'utf8'
	});
	return { code: status, ausgabe: stdout.trimEnd() };
}

function mitVollemWal(notiz: string) {
	const werkstatt = mkdtempSync(join(tmpdir(), 'bohnzo-'));
	const db = new Database(join(werkstatt, 'db'));
	db.pragma('journal_mode = WAL');
	db.pragma('user_version = 1');
	db.exec(`CREATE TABLE notiz (text TEXT); INSERT INTO notiz VALUES ('${notiz}')`);
	mkdirSync(ordner, { recursive: true });
	for (const endung of ['', '-wal', '-shm']) {
		copyFileSync(join(werkstatt, `db${endung}`), pfad + endung);
	}
	db.close();
}

function notizen() {
	const db = new Database(pfad);
	try {
		return db.prepare('SELECT text FROM notiz').pluck().all();
	} finally {
		db.close();
	}
}

function dateien() {
	const inhalt = (von: string) =>
		readdirSync(von, { recursive: true, encoding: 'utf8' })
			.filter(
				(name) =>
					existsSync(join(von, name)) && name.includes('.sqlite') && name !== 'kopien/bohnzo.sqlite'
			)
			.map((name) => [name, readFileSync(join(von, name), 'base64')]);
	return Object.fromEntries(inhalt(ordner));
}

function liegenDa(art: string) {
	return readdirSync(kopien)
		.filter((name) => name.startsWith(art))
		.sort();
}
