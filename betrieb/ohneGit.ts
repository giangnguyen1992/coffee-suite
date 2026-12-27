import { execFileSync } from 'node:child_process';

export function umgebungOhneGit(): NodeJS.ProcessEnv {
	return Object.fromEntries(
		Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))
	);
}

export function git(ordner: string, ...argumente: string[]): string {
	return execFileSync('git', ['-C', ordner, ...argumente], {
		env: umgebungOhneGit(),
		encoding: 'utf8'
	}).trim();
}
