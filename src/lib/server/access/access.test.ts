import { MINUTE, TAG } from '#lib/dauer.ts';
import { createTransport } from '@sentry/node';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { meldungenStarten } from '../reporting';
import { checkPassword, isUnlocked, unlock } from './index';

const START = Date.UTC(2026, 11, 24, 8);

beforeEach(() => {
	vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffee');
	vi.stubEnv('COOKIE_SCHLUESSEL', 'ein-erfundener-Schluessel-mit-ueber-32-Zeichen');
});
afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
	meldungenStarten();
});

test('every further lockout lasts longer, until the password is correct or 24 hours were quiet', () => {
	let clock = START;
	const enterWrong = (count: number) =>
		Array.from({ length: count }, () => checkPassword('Tee', clock));
	const fourTimesWrong = Array(4).fill({ result: 'wrong' });
	const lockOut = (minutes: number) => {
		expect(enterWrong(5)).toEqual([...fourTimesWrong, { result: 'locked', minutes }]);
		clock += minutes * MINUTE;
	};

	for (const minutes of [1, 2, 4, 8, 15, 15]) {
		lockOut(minutes);
		expect(checkPassword('Bohnenkaffee', clock - 1)).toEqual({ result: 'locked', minutes: 1 });
	}
	clock += TAG - 1;
	lockOut(15);
	expect(enterWrong(4)).toEqual(fourTimesWrong);
	clock += TAG;
	expect(enterWrong(1)).toEqual([{ result: 'locked', minutes: 1 }]);
	clock += MINUTE;

	lockOut(2);
	expect(enterWrong(4)).toEqual(fourTimesWrong);
	expect(checkPassword('Bohnenkaffee', clock)).toEqual({ result: 'correct' });
	lockOut(1);
	lockOut(2);
	lockOut(4);
	clock -= 2 * MINUTE;
	expect(enterWrong(1)).toEqual([{ result: 'locked', minutes: 2 }]);
	clock -= 1;
	expect(enterWrong(1)).toEqual([{ result: 'locked', minutes: 3 }]);
});

test('of several lockouts in a row only the first is reported, without password and input', () => {
	vi.stubEnv('SENTRY_DSN', 'https://d8f9e1a597f8@o45116.ingest.de.sentry.io/45116255');
	const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
	const send = vi.fn(async (_request: { body: unknown }) => ({ statusCode: 200 }));
	meldungenStarten((options) => createTransport(options, send));
	let clock = START + 30 * TAG;
	const lockOut = () => {
		for (let attempt = 1; attempt <= 5; attempt++) checkPassword('Kräutertee', clock);
		clock += 15 * MINUTE;
	};

	for (let lockout = 1; lockout <= 3; lockout++) lockOut();
	expect(checkPassword('Bohnenkaffee', clock)).toEqual({ result: 'correct' });
	lockOut();

	expect(logged).toHaveBeenCalledOnce();
	expect(send).toHaveBeenCalledOnce();
	const reported = `${String(logged.mock.lastCall)} ${String(send.mock.lastCall?.[0].body)}`;
	expect(reported).toMatch(/(Five wrong attempts.*){2}/s);
	expect(reported).not.toMatch(/Kräutertee|Bohnenkaffee/);
});

test('the cookie is valid for 365 days, is renewed after 24 hours and cannot be forged', () => {
	const device = new Device();
	device.unlock(START);
	const first = device.cookie;

	expect(device.isUnlocked(START + TAG)).toBe(true);
	expect(device.cookie).toBe(first);
	expect(device.isUnlocked(START + TAG + 1)).toBe(true);
	expect(device.cookie).not.toBe(first);
	expect(device.isUnlocked(START + TAG + 1 + 365 * TAG)).toBe(true);

	expect(device.options).toHaveLength(3);
	for (const options of device.options) {
		expect(options).toEqual({
			httpOnly: true,
			secure: true,
			sameSite: 'lax',
			path: '/',
			maxAge: 31_536_000
		});
	}

	const isValid = (cookie: string | undefined, now = START) => new Device(cookie).isUnlocked(now);
	expect(isValid(first, START + 365 * TAG)).toBe(true);
	expect(isValid(first, START + 365 * TAG + 1)).toBe(false);

	const [timestamp = '', signature = ''] = first?.split('.') ?? [];
	const last = signature.charCodeAt(signature.length - 1);
	const otherSignature = signature.slice(0, -1) + String.fromCharCode(last + 1);
	expect(isValid(`${timestamp}.${signature}`)).toBe(true);
	expect(isValid(`${Number(timestamp) + 1}.${signature}`)).toBe(false);
	expect(isValid(`${timestamp}.${otherSignature}`)).toBe(false);
	expect(isValid(`${timestamp}.`)).toBe(false);
	expect(isValid(timestamp)).toBe(false);
	expect(isValid('')).toBe(false);
	expect(isValid(undefined)).toBe(false);

	vi.stubEnv('HAUSHALTSPASSWORT', 'Neues Passwort');
	expect(isValid(first)).toBe(false);
	vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffee');
	expect(isValid(first)).toBe(true);
	vi.stubEnv('COOKIE_SCHLUESSEL', 'ein-anderer-Schluessel-mit-ueber-32-Zeichen');
	expect(isValid(first)).toBe(false);
});

test('a cookie issued before the code was named in English still unlocks the device', () => {
	const issuedBefore = '1798099200000.39F4SXXbbcNcd60Hxk-eEM6WkYqsreXLjqiSG6ZQj9Q';
	const device = new Device(issuedBefore);

	expect(device.isUnlocked(START + TAG)).toBe(true);
	expect(device.cookie).toBe(issuedBefore);
	expect(device.isUnlocked(START + 365 * TAG)).toBe(true);
});

class Device {
	options: object[] = [];

	constructor(public cookie?: string) {}

	unlock(now: number) {
		unlock(this.#cookies, now);
	}

	isUnlocked(now: number) {
		return isUnlocked(this.#cookies, now);
	}

	#cookies = {
		get: (name: string) => (name === 'bohnzo_zugang' ? this.cookie : undefined),
		set: (_name: string, value: string, options: object = {}) => {
			this.cookie = value;
			this.options.push(options);
		}
	};
}
