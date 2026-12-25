import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { expect, test, vi } from 'vite-plus/test';

vi.setConfig({ testTimeout: 30_000 });

const ordner = mkdtempSync(join(tmpdir(), 'bohnzo-'));
const repo = join(ordner, 'repo');
const programme = join(ordner, 'programme');

test('deployt wird nur ein Commit von main, dessen jüngster CI-Lauf grün ist', () => {
	mkdirSync(programme);
	git('init', '--quiet', '--initial-branch=main', repo);
	mkdirSync(join(repo, 'betrieb'));
	writeFileSync(join(repo, 'betrieb', 'deploy.sh'), '');
	const vorDemTicket = committen('Deploy');
	writeFileSync(join(repo, 'betrieb', 'auftrag.sh'), '');
	const aelter = committen('Auftrag');
	const juengster = committen('Shot');
	git('-C', repo, 'update-ref', 'refs/remotes/origin/main', juengster);
	git('-C', repo, 'checkout', '--quiet', '-b', 'feat');
	const nurAufFeat = committen('Nur auf feat');

	const gruen = lauf('completed', 'success', 9);
	expect(pruefen(juengster, [gruen])).toEqual({ code: 0, ausgabe: juengster });
	expect(pruefen('', [gruen])).toEqual({ code: 0, ausgabe: juengster });
	expect(pruefen(aelter.slice(0, 7), [gruen])).toEqual({ code: 0, ausgabe: aelter });
	const rot = lauf('completed', 'failure', 8);
	expect(pruefen(juengster, [rot, gruen])).toEqual({ code: 0, ausgabe: juengster });

	const abgelehnt: [string, string, object[], RegExp][] = [
		['nur auf einem anderen Branch', nurAufFeat, [gruen], /main/],
		['kein Lauf', juengster, [], /keinen Lauf/],
		['laufender Lauf', juengster, [lauf('in_progress', null, 10), gruen], /läuft noch/],
		[
			'roter Lauf nach einem grünen',
			juengster,
			[gruen, lauf('completed', 'failure', 10)],
			/failure/
		],
		['Lauf eines anderen Commits', juengster, [{ ...gruen, head_sha: aelter }], /keinen Lauf/],
		['unbekannter Commit', 'f'.repeat(40), [gruen], /gibt es nicht/],
		['Name statt Commit', 'main', [gruen], /Commit/],
		['älter als auftrag.sh', vorDemTicket, [gruen], /auftrag\.sh/]
	];
	for (const [name, commit, laeufe, grund] of abgelehnt) {
		expect(pruefen(commit, laeufe), name).toEqual({
			code: 1,
			ausgabe: '',
			grund: expect.stringMatching(grund)
		});
	}
	rmSync(ordner, { recursive: true });
});

function lauf(status: string, conclusion: string | null, stunde: number) {
	const um = `2026-12-24T${String(stunde).padStart(2, '0')}:00:00Z`;
	return { status, conclusion, event: 'push', created_at: um, run_started_at: um };
}

function pruefen(commit: string, laeufe: object[]) {
	const volle = /^[0-9a-f]{40}$/.test(commit)
		? commit
		: git('-C', repo, 'rev-parse', commit || 'main');
	const workflow_runs = laeufe.map((lauf) => ({ head_sha: volle, ...lauf }));
	writeFileSync(join(programme, 'laeufe.json'), JSON.stringify({ workflow_runs }));
	const pfad = `repos/{owner}/{repo}/actions/workflows/ci.yml/runs?head_sha=${volle}`;
	writeFileSync(
		join(programme, 'gh'),
		`#!/bin/sh\n[ "$*" = 'api ${pfad}' ] && cat '${join(programme, 'laeufe.json')}'`
	);
	chmodSync(join(programme, 'gh'), 0o755);
	const skript = resolve('betrieb/commit-pruefen.ts');
	const { status, stdout, stderr } = spawnSync(process.execPath, [skript, commit], {
		cwd: repo,
		env: { ...process.env, PATH: programme + delimiter + process.env.PATH },
		encoding: 'utf8'
	});
	const ergebnis = { code: status, ausgabe: stdout.trim() };
	return status === 0 ? ergebnis : { ...ergebnis, grund: stderr.trim() };
}

function committen(betreff: string) {
	const person = [
		'-c',
		'core.hooksPath=/dev/null',
		'-c',
		'user.name=Probe',
		'-c',
		'user.email=probe@example.invalid'
	];
	git('-C', repo, 'add', '--all');
	git('-C', repo, ...person, 'commit', '--quiet', '--allow-empty', '--no-verify', '-m', betreff);
	return git('-C', repo, 'rev-parse', 'HEAD');
}

function git(...argumente: string[]) {
	return execFileSync('git', argumente, { encoding: 'utf8' }).trim();
}
