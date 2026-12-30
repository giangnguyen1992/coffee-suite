import { TAG } from '#lib/dauer.ts';
import type { Cookies } from '@sveltejs/kit';
import { createHmac } from 'node:crypto';
import { readCookieKey, readHouseholdPassword } from '../environment';
import { isEqual } from './compare';

const NAME = 'bohnzo_zugang';
const VALIDITY = 365 * TAG;

export function unlock(cookies: Pick<Cookies, 'set'>, now: number): void {
	cookies.set(NAME, signed(String(now)), {
		httpOnly: true,
		secure: true,
		sameSite: 'lax',
		path: '/',
		maxAge: VALIDITY / 1000
	});
}

export function isUnlocked(cookies: Pick<Cookies, 'get' | 'set'>, now: number): boolean {
	const cookie = cookies.get(NAME) ?? '';
	const [timestamp = ''] = cookie.split('.');
	if (!isEqual(cookie, signed(timestamp))) return false;

	const age = now - Number(timestamp);
	if (age > VALIDITY) return false;
	if (age > TAG) unlock(cookies, now);
	return true;
}

function signed(timestamp: string): string {
	const signature = createHmac('sha256', readCookieKey())
		.update(`${timestamp}.${readHouseholdPassword()}`)
		.digest('base64url');
	return `${timestamp}.${signature}`;
}
