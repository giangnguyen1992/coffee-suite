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

const BACKUP_NAME =
	/^(?<prefix>(?<kind>naechtlich|vor-deploy|vor-zurueckspielen)|vor-migration-\d+)-(?<timestamp>\d{4}(-\d\d){2}T(\d\d-){3}\d{3}Z)\.sqlite$/;
const BACKUPS_TO_KEEP = 5;
const NIGHTS_TO_KEEP = 14 * 24 * 60 * 60 * 1000;
const SIDE_FILES = ['-wal', '-shm', '-journal'];

type SimpleKind = 'naechtlich' | 'vor-deploy' | 'vor-zurueckspielen';

export interface Backup {
	name: string;
	kind: SimpleKind | 'vor-migration';
	prefix: string;
	timestamp: Date;
	size: number;
}

export type SafetyBackup =
	| { status: 'created' | 'damaged'; name: string }
	| { status: 'no-database' };

export async function createBackup(
	path: string,
	prefix: SimpleKind | `vor-migration-${number}`,
	{ now = new Date(), selected }: { now?: Date; selected?: string } = {}
): Promise<string> {
	const folder = backupFolder(path);
	const name = `${prefix}-${formatTimestamp(now)}.sqlite`;
	await copyDatabase(path, join(folder, '.unfertig'), (finished) =>
		renameSync(finished, join(folder, name))
	);

	const backups = listBackups(path);
	const created = backups.find((backup) => backup.name === name);
	if (!created) throw new Error(`Die neue Kopie ${name} fehlt`);
	const older = backups.filter(
		(backup) => backup.kind === created.kind && backup !== created && backup.name !== selected
	);
	for (const backup of surplus(created, older)) rmSync(join(folder, backup.name));
	return name;
}

function surplus(created: Backup, older: Backup[]): Backup[] {
	switch (created.kind) {
		case 'naechtlich':
			return older.filter(
				({ timestamp }) => created.timestamp.getTime() - timestamp.getTime() > NIGHTS_TO_KEEP
			);
		case 'vor-deploy':
		case 'vor-zurueckspielen':
			return older.slice(BACKUPS_TO_KEEP - 1);
		case 'vor-migration': {
			const otherVersions = older.filter(({ prefix }) => prefix !== created.prefix);
			const kept = otherVersions.slice(0, BACKUPS_TO_KEEP - 1);
			return older.filter((backup) => !kept.includes(backup));
		}
		default:
			return created.kind satisfies never;
	}
}

export function listBackups(path: string): Backup[] {
	const folder = backupFolder(path);
	if (!existsSync(folder)) return [];
	return readdirSync(folder)
		.flatMap((name) => {
			const { kind, prefix = '', timestamp = '' } = BACKUP_NAME.exec(name)?.groups ?? {};
			const at = parseTimestamp(timestamp);
			if (Number.isNaN(at.getTime())) return [];
			const size = statSync(join(folder, name)).size;
			return [{ name, kind: readKind(kind), prefix, timestamp: at, size }];
		})
		.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
}

function readKind(kind: string | undefined): Backup['kind'] {
	return kind === 'naechtlich' || kind === 'vor-deploy' || kind === 'vor-zurueckspielen'
		? kind
		: 'vor-migration';
}

export async function backUpBeforeRestore(path: string, selected?: string): Promise<SafetyBackup> {
	if (!existsSync(path)) return { status: 'no-database' };
	if (isReadable(path)) {
		const name = await createBackup(path, 'vor-zurueckspielen', { selected });
		return { status: 'created', name };
	}
	const name = `beschaedigt-${formatTimestamp(new Date())}.sqlite`;
	mkdirSync(backupFolder(path), { recursive: true });
	for (const suffix of ['', ...SIDE_FILES]) {
		if (existsSync(path + suffix)) {
			copyFileSync(path + suffix, join(backupFolder(path), name + suffix));
		}
	}
	return { status: 'damaged', name };
}

export async function restoreBackup(path: string, name: string): Promise<void> {
	if (!listBackups(path).some((backup) => backup.name === name)) {
		throw new Error(`Die Kopie „${name}“ gibt es nicht`);
	}
	const backup = join(backupFolder(path), name);
	try {
		if (!isReadable(backup)) throw new Error(`Die Kopie ${name} ist beschädigt oder leer`);
		await copyDatabase(backup, `${path}.unfertig`, (finished) => {
			removeSideFiles(path);
			renameSync(finished, path);
		});
	} finally {
		removeSideFiles(backup);
	}
}

async function copyDatabase(
	source: string,
	unfinished: string,
	adopt: (finished: string) => void
): Promise<void> {
	const finished = join(unfinished, 'kopie.sqlite');
	rmSync(unfinished, { recursive: true, force: true });
	mkdirSync(unfinished, { recursive: true });
	try {
		const db = new Database(source, { readonly: true });
		try {
			await db.backup(finished);
		} finally {
			db.close();
		}
		adopt(finished);
	} finally {
		rmSync(unfinished, { recursive: true, force: true });
	}
}

function isReadable(path: string): boolean {
	const db = new Database(path, { readonly: true });
	try {
		return (
			db.pragma('integrity_check', { simple: true }) === 'ok' &&
			Number(db.pragma('user_version', { simple: true })) >= 1
		);
	} catch (error) {
		if (isDamage(error)) return false;
		throw error;
	} finally {
		db.close();
	}
}

function isDamage(error: unknown): boolean {
	return error instanceof Database.SqliteError && /^SQLITE_(NOTADB|CORRUPT)/.test(error.code);
}

function removeSideFiles(path: string): void {
	for (const suffix of SIDE_FILES) rmSync(path + suffix, { force: true });
}

function backupFolder(path: string): string {
	return join(dirname(path), 'kopien', basename(path));
}

function formatTimestamp(timestamp: Date): string {
	return timestamp.toISOString().replace(/[:.]/g, '-');
}

function parseTimestamp(text: string): Date {
	return new Date(text.replace(/T(\d\d)-(\d\d)-(\d\d)-/, 'T$1:$2:$3.'));
}
