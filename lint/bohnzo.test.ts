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
	const module = ['rezeptbuch', 'bohnenkatalog', 'geschmack', 'theke', 'maschine', 'datenbank'];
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
