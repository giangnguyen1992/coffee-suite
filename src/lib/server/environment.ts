import { existsSync, statSync } from 'node:fs';
import { connect } from 'node:net';
import { dirname, resolve } from 'node:path';

export const REAL_FELLOW = 'https://l8qtmnc692.execute-api.us-west-2.amazonaws.com';

export function loadEnvFile(): void {
	if (existsSync('.env')) process.loadEnvFile('.env');
}

export function readPort(
	name: 'PORT' | 'PLAYWRIGHT_PORT' | 'MESSEN_PORT',
	fallback: number
): number {
	const value = process.env[name];
	if (value === undefined) return fallback;
	if (!isPort(value)) {
		throw new Error(`${name} must be a port from 1 to 65535, but is "${value}"`);
	}
	return Number(value);
}

function isPort(text: string): boolean {
	return /^[1-9]\d*$/.test(text) && Number(text) <= 65535;
}

export function readHouseholdPassword(): string {
	const password = readSecret('HAUSHALTSPASSWORT');
	if (password.length < 12) throw new Error('HAUSHALTSPASSWORT needs at least 12 characters');
	return password;
}

export function readCookieKey(): string {
	const key = readSecret('COOKIE_SCHLUESSEL');
	if (key.length < 32) throw new Error('COOKIE_SCHLUESSEL needs at least 32 characters');
	return key;
}

export function readMcpKey(): string {
	const key = readSecret('MCP_SCHLUESSEL');
	if (key.length < 32 || !/^[A-Za-z0-9\-._~+/]+=*$/.test(key)) {
		throw new Error(
			'MCP_SCHLUESSEL needs at least 32 characters from A–Z a–z 0–9 - . _ ~ + /, at the end also ='
		);
	}
	if (key === readHouseholdPassword()) {
		throw new Error('MCP_SCHLUESSEL and HAUSHALTSPASSWORT must be different');
	}
	return key;
}

function readSecret(
	name:
		| 'HAUSHALTSPASSWORT'
		| 'COOKIE_SCHLUESSEL'
		| 'MCP_SCHLUESSEL'
		| 'FELLOW_EMAIL'
		| 'FELLOW_PASSWORT'
): string {
	const value = process.env[name];
	if (!value) throw new Error(`${name} is missing or empty`);
	return value;
}

export function allowFellow(): void {
	readFellowAddress();
}

export function readFellowAddress(): string | null {
	const { BOHNZO_ORT: location, FELLOW_HOST: simulated } = process.env;
	if (location === undefined) return readSimulatedFellow();
	if (location !== 'server') {
		throw new Error(`BOHNZO_ORT must be "server" or missing, but is "${location}"`);
	}
	if (simulated !== undefined) {
		throw new Error('FELLOW_HOST must not be set with BOHNZO_ORT=server, not even empty');
	}
	return REAL_FELLOW;
}

export function readSimulatedFellow(): string | null {
	const address = process.env.FELLOW_HOST;
	if (address === undefined) return null;
	const port = /^http:\/\/(?:localhost|127\.0\.0\.1):(\d+)$/.exec(address)?.[1];
	if (port === undefined || !isPort(port)) {
		throw new Error(
			'FELLOW_HOST must be http://localhost:<port> or http://127.0.0.1:<port>, without a path, or missing'
		);
	}
	return address;
}

export function readFellowCredentials(): { email: string; password: string } {
	return { email: readSecret('FELLOW_EMAIL'), password: readSecret('FELLOW_PASSWORT') };
}

export function readSentryDsn(): string | undefined {
	const dsn = process.env.SENTRY_DSN;
	if (dsn !== undefined && !/^https?:\/\/\w+@[\w.-]+(:\d+)?\/\d+$/.test(dsn)) {
		throw new Error('SENTRY_DSN is set but is not a DSN');
	}
	return dsn;
}

export async function requireFreePort(port: number): Promise<void> {
	const answers = await Promise.all(['127.0.0.1', '::1'].map((host) => isListening(host, port)));
	if (answers.includes(true)) throw new Error(`Port ${port} is in use`);
}

function isListening(host: string, port: number): Promise<boolean> {
	return new Promise((done) => {
		const socket = connect({ host, port });
		socket.once('error', () => done(false));
		socket.once('connect', () => {
			socket.destroy();
			done(true);
		});
	});
}

export function readDatabasePath(): string {
	const path = process.env.DATENBANK_PFAD ?? './daten/bohnzo.sqlite';
	if (path !== path.trim() || path === ':memory:' || !canBeFile(path)) {
		throw new Error(`DATENBANK_PFAD muss eine Datei nennen, ist aber „${path}“`);
	}
	return path;
}

function canBeFile(path: string): boolean {
	if (/(^|\/)\.{0,2}$/.test(path) || isFolder(path)) return false;
	let folder = dirname(resolve(path));
	while (!existsSync(folder)) folder = dirname(folder);
	return isFolder(folder);
}

function isFolder(path: string): boolean {
	return existsSync(path) && statSync(path).isDirectory();
}
