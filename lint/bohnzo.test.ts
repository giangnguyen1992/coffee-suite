import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

const REPO = join(import.meta.dirname, '..');
const FUER_LINT = [
	'lint',
	'src',
	'package.json',
	'pnpm-workspace.yaml',
	'tsconfig.json',
	'vite.config.ts'
];
let kopie: string;

beforeEach(() => {
	kopie = mkdtempSync(join(tmpdir(), 'bohnzo-lint-'));
	for (const eintrag of FUER_LINT) {
		cpSync(join(REPO, eintrag), join(kopie, eintrag), { recursive: true });
	}
	symlinkSync(join(REPO, 'node_modules'), join(kopie, 'node_modules'));
});

afterEach(() => rmSync(kopie, { recursive: true }));

interface Meldung {
	code: string;
	severity: string;
	filename: string;
	labels: { span: { line: number } }[];
}

async function fehlerzeilen(regeln: string[], proben: Record<string, string>) {
	for (const [datei, inhalt] of Object.entries(proben)) {
		mkdirSync(dirname(join(kopie, datei)), { recursive: true });
		writeFileSync(join(kopie, datei), inhalt);
	}
	const vp = join(kopie, 'node_modules/.bin/vp');
	const ausgabe = await new Promise<string>((fertig) => {
		const aufruf = ['lint', '--format', 'json', ...Object.keys(proben)];
		execFile(vp, aufruf, { cwd: kopie }, (_, stdout) => fertig(stdout));
	});
	const { diagnostics } = JSON.parse(ausgabe) as { diagnostics: Meldung[] };
	return Object.fromEntries(
		Object.keys(proben).map((datei) => {
			const zeilen = diagnostics
				.filter((m) => m.filename === datei && regeln.includes(m.code) && m.severity === 'error')
				.map((m) => m.labels[0]?.span.line);
			return [datei, [...new Set(zeilen)].sort((a, b) => Number(a) - Number(b))];
		})
	);
}

const alleZeilen = (text: string) => text.split('\n').map((_, index) => index + 1);
const alsVariablen = (texte: string) =>
	texte
		.trim()
		.split('\n')
		.map((text, index) => `export const probe${index} = ${text.trim()};`)
		.join('\n');

const SQL = alsVariablen(`
	'SELECT * FROM person'
	'select id, name from person'
	'Select name from person where id = ?'
	'select name from person'
	'SELECT count(*) FROM shot'
	'SELECT last_insert_rowid()'
	'SELECT 1'
	'-- alle\\nSELECT p.name FROM person p'
	'INSERT OR REPLACE INTO kurve VALUES (?, ?)'
	'insert into person (name) values (?)'
	'Update person set name = ?'
	'delete from person'
	'Delete FROM person'
	'Select distinct name from person'
	'Insert INTO person (name) values (?)'
	'Create TABLE notiz (text TEXT)'
	'Alter TABLE person RENAME TO leute'
	'Drop TABLE person'
	'With junge AS (VALUES (1)) select * from junge'
	'Pragma user_version'
	'PRAGMA "user_version"'
	'select a from t'
	'select a as x from t'
	'DELETE FROM person WHERE id = ?'
	'create table if not exists notiz (text TEXT)'
	'CREATE UNIQUE INDEX eins ON person (name)'
	'ALTER TABLE person ADD COLUMN alter INTEGER'
	'drop table person'
	'WITH junge AS (VALUES (1)) SELECT * FROM junge'
	'pragma user_version'
	'PRAGMA foreign_keys = ON'
	'SELECT id ' + 'FROM person'
	\`SELECT \${'id'} FROM \${'person'}\`
	\`UPDATE \${'person'} SET name = ?\`
	'DELETE FROM"person"'
	'INSERT INTO"person" VALUES (1)'
	'UPDATE"person" SET name = ?'
	'SELECT id FROM"person"'
	'DROP TABLE"person"'
	'CREATE TABLE[notiz] (text TEXT)'
	'PRAGMA"user_version"'
`);

const HARMLOS = alsVariablen(`
	'Update verfügbar'
	'Update installieren und neu starten'
	'Select a bean'
	'Select a bean from the list'
	'Select bean(s)'
	\`Select \${'Sidamo'}\`
	'Insert the portafilter'
	'Create a table of all beans'
	'Drop the beans into the grinder'
	'Alter Kaffee schmeckt flach'
	'With milk as a base'
	'Pragmatisch'
	'selected'
`);

test('SQL wird außerhalb der Module gemeldet, in ihnen nicht und in Sätzen nie', async () => {
	const seite = `<script lang="ts">\n${SQL}\n</script>`;
	const module = ['rezeptbuch', 'beanCatalog', 'geschmack', 'theke', 'maschine', 'database'];
	const imModul = module.map((modul) => `src/lib/server/${modul}/probe.ts`);

	const gemeldet = await fehlerzeilen(['bohnzo(sql-nur-in-modulen)'], {
		'src/routes/probe/+page.svelte': seite,
		'src/routes/probe/probe.remote.ts': SQL,
		'src/lib/server/mcp/probe.ts': SQL,
		'src/routes/mcp/+server.ts': SQL,
		'src/routes/probe/harmlos.ts': HARMLOS,
		...Object.fromEntries(imModul.map((datei) => [datei, SQL]))
	});

	expect(gemeldet).toEqual({
		'src/routes/probe/+page.svelte': alleZeilen(SQL).map((zeile) => zeile + 1),
		'src/routes/probe/probe.remote.ts': alleZeilen(SQL),
		'src/lib/server/mcp/probe.ts': alleZeilen(SQL),
		'src/routes/mcp/+server.ts': alleZeilen(SQL),
		'src/routes/probe/harmlos.ts': [],
		...Object.fromEntries(imModul.map((datei) => [datei, []]))
	});
}, 60_000);

test('MCP-Code darf theke und maschine in keiner Schreibweise importieren', async () => {
	const importe = (modul: string) =>
		[
			`import '#lib/server/${modul}/index.ts';`,
			`import { a } from '../${modul}';`,
			`import { b } from '../../lib/server/${modul}/index.js';`,
			`import type { C } from '../${modul}';`,
			`import { type D } from '../${modul}.ts';`,
			`export * from '../${modul}';`,
			`export { e } from '../${modul}';`,
			`export const f = await import('../${modul}');`,
			`export const g = await import(\`../${modul}\`);`,
			`export type H = import('../${modul}').H;`,
			`export type I = typeof import('../${modul}');`
		].join('\n');
	const inBeidenOrdnern = (modul: string) => ({
		[`src/lib/server/mcp/${modul}-probe.ts`]: importe(modul),
		[`src/routes/mcp/${modul}-probe.ts`]: importe(modul)
	});
	const verboten = { ...inBeidenOrdnern('theke'), ...inBeidenOrdnern('maschine') };
	const erlaubt = {
		...inBeidenOrdnern('rezeptbuch'),
		'src/routes/probe/+page.svelte': `<script lang="ts">\n${importe('theke')}\n</script>`
	};

	const gemeldet = await fehlerzeilen(
		['eslint(no-restricted-imports)', 'bohnzo(mcp-ohne-maschine)'],
		{ ...verboten, ...erlaubt }
	);

	expect(gemeldet).toEqual({
		...Object.fromEntries(Object.keys(verboten).map((datei) => [datei, alleZeilen(importe('x'))])),
		...Object.fromEntries(Object.keys(erlaubt).map((datei) => [datei, []]))
	});
}, 60_000);

test('in fremde Tabellen schreibt kein Modul, in eigene und beim Lesen meldet der Lint nichts', async () => {
	const schreiben = (tabelle: string) =>
		alsVariablen(`
			'INSERT INTO ${tabelle} (id) VALUES (1)'
			'insert or ignore into ${tabelle} values (1)'
			'REPLACE INTO ${tabelle} VALUES (1)'
			'UPDATE ${tabelle} SET id = 1'
			'update or ignore ${tabelle.toUpperCase()} set id = 1'
			'DELETE FROM ${tabelle}'
			'DELETE\\n\\tFROM -- alle\\n main."${tabelle}"'
			'DELETE FROM /* alle */ [${tabelle}]'
			'DELETE FROM"${tabelle}"'
			'INSERT INTO"main"."${tabelle}" VALUES (1)'
			'UPDATE[${tabelle}] SET id = 1'
			'DELETE FROM ' + '${tabelle} WHERE id = 1'
			\`UPDATE ${tabelle} SET id = \${1}\`
			'WITH alte AS (VALUES (1)) DELETE FROM ${tabelle}'
			'-- insert into eine_andere\\nDELETE FROM ${tabelle}'
		`);
	const lesen = alsVariablen(`
		'SELECT * FROM bohne JOIN fellow_profil ON true'
		'INSERT INTO eine_andere SELECT * FROM bohne'
		'INSERT INTO bohne_x VALUES (1) ON CONFLICT DO UPDATE SET bohne = 1'
	`);
	const eigene = {
		rezeptbuch: 'shot',
		beanCatalog: 'bohne',
		geschmack: 'zeugnis',
		maschine: 'fellow_profil'
	};
	const datei = (modul: string, name: string) => `src/lib/server/${modul}/${name}.ts`;
	const module = Object.keys(eigene);
	const verboten = Object.entries(eigene).map(([modul, tabelle], stelle) => [
		datei(module[(stelle + 1) % module.length] ?? '', `${modul}-probe`),
		schreiben(tabelle)
	]);
	verboten.push([datei('theke', 'probe'), schreiben('person')]);
	const erlaubt = Object.entries(eigene).flatMap(([modul, tabelle]) => [
		[datei(modul, 'eigene-probe'), schreiben(tabelle)],
		[datei(modul, 'lesen-probe'), lesen]
	]);

	const gemeldet = await fehlerzeilen(
		['bohnzo(nur-eigene-tabellen)'],
		Object.fromEntries([...verboten, ...erlaubt])
	);

	expect(gemeldet).toEqual({
		...Object.fromEntries(verboten.map(([name, text = '']) => [name, alleZeilen(text)])),
		...Object.fromEntries(erlaubt.map(([name]) => [name, []]))
	});
}, 60_000);

test('außerhalb der Module importiert niemand better-sqlite3 oder database(), die erlaubten Namen schon', async () => {
	const DATENBANK = '#lib/server/database/index.ts';
	const verbotene = `
import Database from 'better-sqlite3';
import type { Database as Typ } from 'better-sqlite3';
export type A = import('better-sqlite3').Database;
export const b = await import('better-sqlite3');
export * from 'better-sqlite3';
import { database } from '${DATENBANK}';
import { startDatabase, database as c } from '${DATENBANK}';
import type { database as D } from '${DATENBANK}';
import { 'database' as e } from '${DATENBANK}';
import * as f from '#lib/server/database';
import g from '#lib/server/database/index.ts';
export const h = await import('../../lib/server/' + 'database');
export type I = typeof import('../../lib/server/database');
export { database as j } from '../../lib/server/database/index.js';
export * from '../../lib/server/database';
export * as k from '../../lib/server/database';
import { openDatabase } from '#lib/server/database/open.ts';
import { createBackup } from '../../lib/server/database/backup';
import { startMigrated } from '#lib/server/database/testSetup.ts';
import { insertFourDrinks } from '#lib/server/database/testSetup.ts';`.trim();
	const erlaubte = `
import { startDatabase, checkDatabase as pruefen } from '${DATENBANK}';
import { scheduleNightlyBackups, inTransaction } from '../../lib/server/database';
import { closeDatabase, contentAsBase64, setReadOnly } from '#lib/server/database/testSetup.ts';
import { startWithFourDrinks } from '#lib/server/database/testSetup.ts';
export { startDatabase } from '#lib/server/database';
import { pressureCurveFromStored } from '../../lib/server/database/pressureCurve';
import { save } from '#lib/server/beanCatalog/index.ts';`.trim();
	const imModul = 'src/lib/server/theke/probe.ts';

	const gemeldet = await fehlerzeilen(['bohnzo(datenbank-nur-in-modulen)'], {
		'src/routes/probe/probe.ts': verbotene,
		'src/routes/probe/+page.svelte': `<script lang="ts">\n${verbotene}\n</script>`,
		'src/lib/server/mcp/probe.ts': verbotene,
		'betrieb/probe.ts': verbotene,
		'src/routes/probe/erlaubt.ts': erlaubte,
		[imModul]: verbotene
	});

	expect(gemeldet).toEqual({
		'src/routes/probe/probe.ts': alleZeilen(verbotene),
		'src/routes/probe/+page.svelte': alleZeilen(verbotene).map((zeile) => zeile + 1),
		'src/lib/server/mcp/probe.ts': alleZeilen(verbotene),
		'betrieb/probe.ts': alleZeilen(verbotene),
		'src/routes/probe/erlaubt.ts': [],
		[imModul]: []
	});
}, 60_000);
