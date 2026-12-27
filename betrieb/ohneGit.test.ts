import { mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, onTestFinished, test, vi } from 'vite-plus/test';
import { git, umgebungOhneGit } from './ohneGit';

test('ein geerbtes GIT_DIR bleibt unberührt, git arbeitet im genannten Ordner', () => {
	const ordner = realpathSync(mkdtempSync(join(tmpdir(), 'bohnzo-')));
	onTestFinished(() => {
		vi.unstubAllEnvs();
		rmSync(ordner, { recursive: true });
	});
	const [fremdes, eigenes] = [join(ordner, 'fremdes'), join(ordner, 'eigenes')];
	mkdirSync(fremdes);
	vi.stubEnv('GIT_DIR', fremdes);
	vi.stubEnv('GIT_WORK_TREE', ordner);
	vi.stubEnv('GIT_INDEX_FILE', join(fremdes, 'index'));

	git(ordner, 'init', '--quiet', '--template=', eigenes);
	git(eigenes, 'config', 'user.name', 'Probe');
	expect(git(eigenes, 'rev-parse', '--show-toplevel')).toBe(eigenes);
	expect(readdirSync(fremdes)).toEqual([]);
	expect(Object.keys(umgebungOhneGit()).filter((name) => /^GIT_/i.test(name))).toEqual([]);
});
