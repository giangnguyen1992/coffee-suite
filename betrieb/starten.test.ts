import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, test, vi } from 'vite-plus/test';

vi.setConfig({ testTimeout: 30_000 });

const DOCKER = `#!/usr/bin/env bash
cd "$(dirname "$0")"
krank() { [[ $(cat container) == *"$KRANK"* ]]; }
case "$*" in
	*' anlegen '*) echo sicherung.sqlite ;;
	*' auflisten') echo 'gewaehlt.sqlite  vor-deploy' ;;
	*' einspielen '*) echo "\${!#}" >daten ;;
	*' up '*)
		echo "$BOHNZO_COMMIT mit $(cat daten)" >container
		! krank || exit "$UP_CODE"
		;;
	'inspect --format '*' bohnzo-app')
		zustand=(running healthy)
		! krank || zustand=($ZUSTAND)
		sed "s/{{.State.Status}}/\${zustand[0]}/; s/{{.State.Health.Status}}/\${zustand[1]}/" <<<"$3"
		;;
esac
`;

const ordner = mkdtempSync(join(tmpdir(), 'bohnzo-'));
const repo = join(ordner, 'repo');
const programme = join(ordner, 'programme');
let alt: string;
let neu: string;

beforeAll(() => {
	mkdirSync(programme);
	writeFileSync(join(programme, 'docker'), DOCKER, { mode: 0o755 });
	execFileSync('git', ['init', '--quiet', '--template=', repo]);
	git('remote', 'add', 'origin', repo);
	mkdirSync(join(repo, 'betrieb'));
	writeFileSync(join(repo, 'betrieb', 'compose.yaml'), '');
	alt = committen('Alt');
	neu = committen('Neu');
});

afterAll(() => rmSync(ordner, { recursive: true }));

test('ein Deploy gelingt nur, wenn der Container läuft und gesund ist, sonst startet der alte Commit', () => {
	for (const [status, gesundheit, UP_CODE] of [
		['running', 'starting', '0'],
		['exited', 'healthy', '0'],
		['running', 'starting', '1'],
		['running', 'healthy', '1']
	]) {
		const { code, ausgabe, container, laeuft } = ausfuehren('deploy.sh', neu, {
			KRANK: neu,
			ZUSTAND: `${status} ${gesundheit}`,
			UP_CODE
		});
		expect(code).toBe(1);
		expect(ausgabe).not.toContain(`${neu.slice(0, 7)} läuft`);
		expect(ausgabe).toMatch(new RegExp(`${status}.*${gesundheit}`));
		expect(container).toBe(`${alt} mit sicherung.sqlite`);
		expect(laeuft).toBe(alt);
	}

	const { code, ausgabe, container, laeuft } = ausfuehren('deploy.sh', neu, {
		KRANK: neu,
		ZUSTAND: 'running healthy',
		UP_CODE: '0'
	});
	expect(code).toBe(0);
	expect(ausgabe).toContain(`${neu.slice(0, 7)} läuft.`);
	expect(container).toBe(`${neu} mit jetzt.sqlite`);
	expect(laeuft).toBe(neu);
});

test('eine Kopie gilt nur als eingespielt, wenn der Container damit gesund ist, sonst kommt die Sicherung zurück', () => {
	const krank = { KRANK: 'gewaehlt.sqlite', ZUSTAND: 'running starting', UP_CODE: '0' };
	const zurueck = ausfuehren('zurueckspielen.sh', 'gewaehlt.sqlite', krank);
	expect(zurueck.code).toBe(1);
	expect(zurueck.ausgabe).not.toContain('ist eingespielt');
	expect(zurueck.ausgabe).toContain('Der Stand von eben läuft wieder');
	expect(zurueck.container).toBe(`${alt} mit sicherung.sqlite`);

	const immerKrank = { KRANK: alt, ZUSTAND: 'running starting', UP_CODE: '0' };
	const gescheitert = ausfuehren('zurueckspielen.sh', 'gewaehlt.sqlite', immerKrank);
	expect(gescheitert.code).toBe(1);
	expect(gescheitert.ausgabe).not.toContain('läuft wieder');
	expect(gescheitert.container).toBe(`${alt} mit sicherung.sqlite`);
});

function ausfuehren(
	skript: string,
	argument: string,
	docker: { KRANK: string; ZUSTAND: string; UP_CODE: string }
) {
	git('checkout', '--quiet', '--detach', alt);
	git('update-ref', 'refs/bohnzo/laeuft', alt);
	writeFileSync(join(programme, 'daten'), 'jetzt.sqlite');
	writeFileSync(join(programme, 'container'), '');
	const { status, stdout, stderr } = spawnSync(resolve('betrieb', skript), [argument], {
		cwd: repo,
		env: {
			...process.env,
			...docker,
			BOHNZO_ABGELOEST: 'ja',
			PATH: programme + delimiter + process.env.PATH
		},
		encoding: 'utf8'
	});
	return {
		code: status,
		ausgabe: stdout + stderr,
		container: readFileSync(join(programme, 'container'), 'utf8').trim(),
		laeuft: git('rev-parse', 'refs/bohnzo/laeuft')
	};
}

function committen(betreff: string) {
	const person = ['-c', 'user.name=Probe', '-c', 'user.email=probe@example.invalid'];
	git('add', '--all');
	git(...person, 'commit', '--quiet', '--allow-empty', '-m', betreff);
	return git('rev-parse', 'HEAD');
}

function git(...argumente: string[]) {
	return execFileSync('git', ['-C', repo, ...argumente], { encoding: 'utf8' }).trim();
}
