import { execFileSync, spawnSync } from 'node:child_process';

interface Lauf {
	status: string;
	conclusion: string | null;
	gestartet: string;
}

try {
	console.log(commitPruefen(process.argv[2] ?? ''));
} catch (fehler) {
	console.error(fehler instanceof Error ? fehler.message : fehler);
	process.exitCode = 1;
}

function commitPruefen(gewuenscht: string): string {
	const commit = commitFinden(gewuenscht);
	if (!gelingt('git', 'merge-base', '--is-ancestor', commit, 'origin/main')) {
		throw new Error(`${commit} liegt nicht auf main`);
	}
	if (!gelingt('git', 'cat-file', '-e', `${commit}:betrieb/auftrag.sh`)) {
		throw new Error(`${commit} ist zu alt zum Deployen, betrieb/auftrag.sh gab es da noch nicht`);
	}
	const juengster = laeufeLesen(commit).sort((a, b) => b.gestartet.localeCompare(a.gestartet))[0];
	if (!juengster) throw new Error(`Für ${commit} gibt es noch keinen Lauf der CI`);
	if (juengster.status !== 'completed') throw new Error(`Die CI für ${commit} läuft noch`);
	if (juengster.conclusion !== 'success') {
		throw new Error(`Die CI für ${commit} ist nicht grün, sondern ${juengster.conclusion}`);
	}
	return commit;
}

function commitFinden(gewuenscht: string): string {
	if (gewuenscht && !/^[0-9a-f]{7,40}$/.test(gewuenscht)) {
		throw new Error('Ein Commit besteht aus 7 bis 40 Zeichen von 0 bis 9 und a bis f');
	}
	const { status, stdout } = spawnSync(
		'git',
		['rev-parse', '--verify', '--quiet', `${gewuenscht || 'origin/main'}^{commit}`],
		{ encoding: 'utf8' }
	);
	if (status !== 0) throw new Error(`Den Commit ${gewuenscht} gibt es nicht`);
	return stdout.trim();
}

function laeufeLesen(commit: string): Lauf[] {
	const pfad = `repos/{owner}/{repo}/actions/workflows/ci.yml/runs?head_sha=${commit}`;
	const antwort: unknown = JSON.parse(execFileSync('gh', ['api', pfad], { encoding: 'utf8' }));
	if (!istObjekt(antwort) || !Array.isArray(antwort.workflow_runs)) {
		throw new Error('GitHub hat keine Liste von Läufen geschickt');
	}
	return antwort.workflow_runs
		.filter((lauf) => istObjekt(lauf) && lauf.head_sha === commit)
		.map(laufLesen);
}

function laufLesen(lauf: unknown): Lauf {
	if (istObjekt(lauf)) {
		const { status, conclusion } = lauf;
		const gestartet = lauf.run_started_at ?? lauf.created_at;
		if (
			typeof status === 'string' &&
			(typeof conclusion === 'string' || conclusion === null) &&
			typeof gestartet === 'string'
		) {
			return { status, conclusion, gestartet };
		}
	}
	throw new Error('GitHub hat einen Lauf ohne Status, Ergebnis oder Zeitpunkt geschickt');
}

function istObjekt(wert: unknown): wert is Record<string, unknown> {
	return typeof wert === 'object' && wert !== null;
}

function gelingt(programm: string, ...argumente: string[]): boolean {
	return spawnSync(programm, argumente).status === 0;
}
