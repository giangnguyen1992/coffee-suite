import { execFileSync, spawnSync } from 'node:child_process';
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, test, vi } from 'vite-plus/test';

vi.setConfig({ testTimeout: 60_000 });

const ordner = realpathSync(mkdtempSync(join(tmpdir(), 'bohnzo-')));
const origin = join(ordner, 'origin');
const server = join(ordner, 'server');
const protokoll = join(ordner, 'protokoll.json');
const KOPIE = 'vor-migration-12-2026-12-24T03-00-00-000Z.sqlite';

let vorDemTicket: string;
let aelter: string;
let juengster: string;
let nurAufFeat: string;

beforeAll(() => {
	git(ordner, 'init', '--quiet', '--template=', '--initial-branch=main', origin);
	git(origin, 'config', 'user.name', 'Probe');
	git(origin, 'config', 'user.email', 'probe@example.invalid');
	mkdirSync(join(origin, 'betrieb'));
	vorDemTicket = committen('vor dem Ticket');
	copyFileSync(resolve('betrieb/auftrag.sh'), join(origin, 'betrieb', 'auftrag.sh'));
	aelter = committen('älter');
	git(origin, 'checkout', '--quiet', '-b', 'feat');
	nurAufFeat = committen('nur auf feat');
	git(origin, 'tag', 'origin/main');
	git(origin, 'checkout', '--quiet', 'main');
	git(ordner, 'clone', '--quiet', '--template=', origin, server);
	juengster = committen('jüngster');
});

afterAll(() => rmSync(ordner, { recursive: true }));

test('ein angenommener Auftrag startet genau das eine Skript, aus dem richtigen Commit und mit dessen Exit-Code', () => {
	for (const [auftrag, skript, stand, argumente] of [
		[`deploy ${juengster}`, 'deploy.sh', 'jüngster', [juengster]],
		[`deploy ${aelter}`, 'deploy.sh', 'älter', [aelter]],
		['zurueckspielen', 'zurueckspielen.sh', 'älter', []],
		[`zurueckspielen ${KOPIE}`, 'zurueckspielen.sh', 'älter', [KOPIE]]
	] as const) {
		for (const exit of [0, 7]) {
			const { code, ausgabe, gestartet } = beauftragen(auftrag, exit);
			expect(gestartet, auftrag).toEqual({
				skript: expect.stringMatching(new RegExp(`/${skript}$`)),
				stand,
				argumente,
				ordner: server,
				eingabe: ''
			});
			expect({ code, ausgabe }, auftrag).toEqual({ code: exit, ausgabe: '' });
			if (skript === 'deploy.sh') {
				expect(dirname(gestartet.skript)).not.toBe(join(server, 'betrieb'));
				expect(existsSync(dirname(dirname(gestartet.skript)))).toBe(false);
			}
		}
	}
});

test('jeder andere Auftrag wird abgelehnt, ohne etwas zu starten oder zu ändern', () => {
	const nichtGeholt = committen('noch nicht geholt');
	const vorher = zustand();
	for (const auftrag of [
		undefined,
		'',
		' ',
		'bash',
		'deploy',
		'deploy ',
		'deploy main',
		`deploy ${nichtGeholt.slice(0, 39)}`,
		`deploy ${nichtGeholt}0`,
		`deploy ${'ABCDEF0123'.repeat(4)}`,
		`deploy ${'é'.repeat(40)}`,
		`deploy ${nichtGeholt}; id`,
		`deploy ${nichtGeholt} $(id)`,
		`deploy ${nichtGeholt} ${nichtGeholt}`,
		`deploy  ${nichtGeholt}`,
		` deploy ${nichtGeholt}`,
		`deploy ${nichtGeholt} `,
		`deploy ${nichtGeholt}\n`,
		`deploy ${nichtGeholt}\nid`,
		`bash\ndeploy ${nichtGeholt}`,
		`betrieb/deploy.sh ${nichtGeholt}`,
		'zurueckspielen ',
		'zurueckspielen\n',
		'zurueckspielen; id',
		'zurueckspielen $(id)',
		'zurueckspielen --hilfe',
		'zurueckspielen bohnzo.sqlite',
		'zurueckspielen vor-deploy.sqlite',
		`zurueckspielen  ${KOPIE}`,
		`zurueckspielen ${KOPIE} ${KOPIE}`,
		`zurueckspielen ${KOPIE}\nid`,
		`zurueckspielen ../${KOPIE}`,
		`zurueckspielen /${KOPIE}`,
		`zurueckspielen -${KOPIE}`,
		`zurueckspielen 1${KOPIE}`,
		`zurueckspielen ä${KOPIE}`,
		`zurueckspielen ${KOPIE.toUpperCase()}`,
		`zurueckspielen ${KOPIE.replace('.sqlite', '-sqlite')}`,
		`zurueckspielen ${KOPIE.replace('-000Z', 'Z')}`
	]) {
		expect(beauftragen(auftrag), JSON.stringify(auftrag)).toEqual({
			code: 1,
			ausgabe: '',
			meldung: expect.stringMatching(/^Angenommen wird nur .*zurueckspielen/m),
			gestartet: false
		});
	}
	expect(zustand()).toEqual(vorher);
});

test('deployt wird nur ein Commit, der auf dem frisch geholten main liegt und auftrag.sh enthält', () => {
	git(origin, 'tag', '--annotate', '--message=v1', 'v1', aelter);
	git(server, 'fetch', '--quiet', 'origin');
	const ablehnen = (commit: string, grund: RegExp) => {
		expect(beauftragen(`deploy ${commit}`), String(grund)).toEqual({
			code: 1,
			ausgabe: '',
			meldung: expect.stringMatching(grund),
			gestartet: false
		});
		expect(git(server, 'rev-parse', 'HEAD')).toBe(aelter);
	};

	ablehnen(nurAufFeat, /gibt es auf main nicht/);
	ablehnen('f'.repeat(40), /gibt es auf main nicht/);
	ablehnen(git(origin, 'rev-parse', 'v1'), /gibt es auf main nicht/);
	ablehnen(vorDemTicket, /betrieb\/auftrag\.sh/);

	git(origin, 'branch', '--move', 'main', 'umbenannt');
	ablehnen(juengster, /main lässt sich nicht holen/);
});

function zustand() {
	return [
		git(server, 'symbolic-ref', 'HEAD'),
		git(server, 'for-each-ref'),
		git(server, 'status', '--porcelain', '--ignored')
	];
}

function beauftragen(auftrag: string | undefined, exit = 0) {
	rmSync(protokoll, { force: true });
	const { status, stdout, stderr } = spawnSync(
		join(server, 'betrieb', 'auftrag.sh'),
		['deploy', nurAufFeat],
		{
			cwd: tmpdir(),
			env: {
				...process.env,
				LC_ALL: 'en_US.UTF-8',
				SSH_ORIGINAL_COMMAND: auftrag,
				PROTOKOLL: protokoll,
				EXIT: String(exit)
			},
			input: 'von außen',
			encoding: 'utf8'
		}
	);
	return {
		code: status,
		ausgabe: stdout,
		meldung: stderr,
		gestartet: existsSync(protokoll) && JSON.parse(readFileSync(protokoll, 'utf8'))
	};
}

function committen(stand: string) {
	for (const skript of ['deploy.sh', 'zurueckspielen.sh']) {
		writeFileSync(
			join(origin, 'betrieb', skript),
			`#!/usr/bin/env node
const [, skript, ...argumente] = process.argv;
const eingabe = require('node:fs').readFileSync(0, 'utf8');
require('node:fs').writeFileSync(
	process.env.PROTOKOLL,
	JSON.stringify({ skript, stand: '${stand}', argumente, ordner: process.cwd(), eingabe })
);
process.exitCode = Number(process.env.EXIT);
`,
			{ mode: 0o755 }
		);
	}
	git(origin, 'add', '--all');
	git(origin, 'commit', '--quiet', '-m', stand);
	return git(origin, 'rev-parse', 'HEAD');
}

function git(wo: string, ...argumente: string[]) {
	return execFileSync('git', ['-C', wo, ...argumente], { encoding: 'utf8' }).trim();
}
