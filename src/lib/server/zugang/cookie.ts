import { TAG } from '#lib/dauer.ts';
import type { Cookies } from '@sveltejs/kit';
import { createHmac } from 'node:crypto';
import { cookieSchluesselLesen, haushaltspasswortLesen } from '../environment';
import { gleich } from './vergleich';

const NAME = 'bohnzo_zugang';
const GUELTIG = 365 * TAG;

export function freischalten(cookies: Pick<Cookies, 'set'>, jetzt: number): void {
	cookies.set(NAME, signiert(String(jetzt)), {
		httpOnly: true,
		secure: true,
		sameSite: 'lax',
		path: '/',
		maxAge: GUELTIG / 1000
	});
}

export function istFreigeschaltet(cookies: Pick<Cookies, 'get' | 'set'>, jetzt: number): boolean {
	const cookie = cookies.get(NAME) ?? '';
	const [zeitpunkt = ''] = cookie.split('.');
	if (!gleich(cookie, signiert(zeitpunkt))) return false;

	const alter = jetzt - Number(zeitpunkt);
	if (alter > GUELTIG) return false;
	if (alter > TAG) freischalten(cookies, jetzt);
	return true;
}

function signiert(zeitpunkt: string): string {
	const signatur = createHmac('sha256', cookieSchluesselLesen())
		.update(`${zeitpunkt}.${haushaltspasswortLesen()}`)
		.digest('base64url');
	return `${zeitpunkt}.${signatur}`;
}
