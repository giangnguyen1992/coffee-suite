import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import type { Zugang } from '../lib/server/maschine/fellow.ts';

export function zugangLesen(ordner: string): { zugang: Zugang } | { problem: string } {
	const pfad = join(ordner, '.env');
	let inhalt: string;
	try {
		inhalt = readFileSync(pfad, 'utf8');
	} catch {
		return {
			problem: `${pfad} fehlt oder ist nicht lesbar. Dort stehen FELLOW_EMAIL und FELLOW_PASSWORT.`
		};
	}
	const { FELLOW_EMAIL: email, FELLOW_PASSWORT: passwort } = parseEnv(inhalt);
	if (!email) return { problem: `In ${pfad} fehlt FELLOW_EMAIL.` };
	if (!passwort) return { problem: `In ${pfad} fehlt FELLOW_PASSWORT.` };
	return { zugang: { email, passwort } };
}
