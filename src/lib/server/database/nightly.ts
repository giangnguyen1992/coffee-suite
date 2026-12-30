import { MINUTE, STUNDE } from '#lib/dauer.ts';
import { reportOnce } from '../reporting';
import { createBackup, listBackups } from './backup';

export function scheduleNightlyBackups(path: string): void {
	const check = () => void checkNightly(path, new Date());
	setTimeout(() => {
		check();
		setInterval(check, STUNDE).unref();
	}, 2 * MINUTE).unref();
}

export async function checkNightly(path: string, now: Date): Promise<void> {
	try {
		if (isDue(path, now)) await createBackup(path, 'naechtlich', { now });
	} catch (cause) {
		const error = new Error('The nightly backup failed', { cause });
		reportOnce(error, {}, now.getTime());
	}
}

function isDue(path: string, now: Date): boolean {
	const since = lastThreeOClock(now);
	return !listBackups(path).some(
		({ kind, timestamp }) => kind === 'naechtlich' && timestamp >= since && timestamp <= now
	);
}

function lastThreeOClock(now: Date): Date {
	const three = new Date(now);
	three.setHours(3, 0, 0, 0);
	if (three > now) three.setDate(three.getDate() - 1);
	return three;
}
