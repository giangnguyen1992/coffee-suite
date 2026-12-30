import { MINUTE, TAG } from '#lib/dauer.ts';
import { reportOnce } from '../reporting';
import { readHouseholdPassword } from '../environment';
import { isEqual } from './compare';

const ATTEMPTS = 5;
const PAUSES = [1 * MINUTE, 2 * MINUTE, 4 * MINUTE, 8 * MINUTE];
const LONGEST_PAUSE = 15 * MINUTE;

type Result = { result: 'correct' } | { result: 'wrong' } | { result: 'locked'; minutes: number };

let attempts = 0;
let lockouts = 0;
let lockedUntil = 0;

export function checkPassword(input: string, now: number): Result {
	if (now < lockedUntil) return locked(now);
	if (now - lockedUntil >= TAG) lockouts = 0;

	attempts += 1;
	if (isEqual(input, readHouseholdPassword())) {
		attempts = 0;
		lockouts = 0;
		return { result: 'correct' };
	}
	if (attempts < ATTEMPTS) return { result: 'wrong' };

	if (lockouts === 0) {
		const error = new Error('Five wrong attempts, the password page takes a break');
		reportOnce(error, { location: '/passwort' }, now);
	}
	attempts = 0;
	lockedUntil = now + (PAUSES[lockouts] ?? LONGEST_PAUSE);
	lockouts += 1;
	return locked(now);
}

function locked(now: number): Result {
	return { result: 'locked', minutes: Math.ceil((lockedUntil - now) / MINUTE) };
}
