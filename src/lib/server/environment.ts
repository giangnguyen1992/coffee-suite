import { existsSync, statSync } from 'node:fs';
import { connect } from 'node:net';
import { dirname, resolve } from 'node:path';

export const ECHTE_FELLOW = 'https://l8qtmnc692.execute-api.us-west-2.amazonaws.com';

export function envDateiLaden(): void {
	if (existsSync('.env')) process.loadEnvFile('.env');
}

export function portLesen(name: 'PORT' | 'PLAYWRIGHT_PORT' | 'MESSEN_PORT', sonst: number): number {
	const wert = process.env[name];
	if (wert === undefined) return sonst;
	if (!istPort(wert)) {
		throw new Error(`${name} muss ein Port von 1 bis 65535 sein, ist aber „${wert}“`);
	}
	return Number(wert);
}

function istPort(text: string): boolean {
	return /^[1-9]\d*$/.test(text) && Number(text) <= 65535;
}

export function haushaltspasswortLesen(): string {
	const passwort = geheimnisLesen('HAUSHALTSPASSWORT');
	if (passwort.length < 12) throw new Error('HAUSHALTSPASSWORT braucht mindestens 12 Zeichen');
	return passwort;
}

export function cookieSchluesselLesen(): string {
	const schluessel = geheimnisLesen('COOKIE_SCHLUESSEL');
	if (schluessel.length < 32) throw new Error('COOKIE_SCHLUESSEL braucht mindestens 32 Zeichen');
	return schluessel;
}

export function mcpSchluesselLesen(): string {
	const schluessel = geheimnisLesen('MCP_SCHLUESSEL');
	if (schluessel.length < 32 || !/^[A-Za-z0-9\-._~+/]+=*$/.test(schluessel)) {
		throw new Error(
			'MCP_SCHLUESSEL braucht mindestens 32 Zeichen aus A–Z a–z 0–9 - . _ ~ + /, am Ende auch ='
		);
	}
	if (schluessel === haushaltspasswortLesen()) {
		throw new Error('MCP_SCHLUESSEL und HAUSHALTSPASSWORT müssen verschieden sein');
	}
	return schluessel;
}

function geheimnisLesen(
	name:
		| 'HAUSHALTSPASSWORT'
		| 'COOKIE_SCHLUESSEL'
		| 'MCP_SCHLUESSEL'
		| 'FELLOW_EMAIL'
		| 'FELLOW_PASSWORT'
): string {
	const wert = process.env[name];
	if (!wert) throw new Error(`${name} fehlt oder ist leer`);
	return wert;
}

export function fellowErlauben(): void {
	fellowAdresseLesen();
}

export function fellowAdresseLesen(): string | null {
	const { BOHNZO_ORT: ort, FELLOW_HOST: simulierte } = process.env;
	if (ort === undefined) return simulierteFellowLesen();
	if (ort !== 'server') throw new Error(`BOHNZO_ORT heißt „server“ oder fehlt, ist aber „${ort}“`);
	if (simulierte !== undefined) {
		throw new Error('FELLOW_HOST darf mit BOHNZO_ORT=server nicht gesetzt sein, auch nicht leer');
	}
	return ECHTE_FELLOW;
}

export function simulierteFellowLesen(): string | null {
	const adresse = process.env.FELLOW_HOST;
	if (adresse === undefined) return null;
	const port = /^http:\/\/(?:localhost|127\.0\.0\.1):(\d+)$/.exec(adresse)?.[1];
	if (port === undefined || !istPort(port)) {
		throw new Error(
			'FELLOW_HOST heißt http://localhost:<Port> oder http://127.0.0.1:<Port>, ohne Pfad, oder fehlt'
		);
	}
	return adresse;
}

export function fellowZugangLesen(): { email: string; passwort: string } {
	return { email: geheimnisLesen('FELLOW_EMAIL'), passwort: geheimnisLesen('FELLOW_PASSWORT') };
}

export function sentryDsnLesen(): string | undefined {
	const dsn = process.env.SENTRY_DSN;
	if (dsn !== undefined && !/^https?:\/\/\w+@[\w.-]+(:\d+)?\/\d+$/.test(dsn)) {
		throw new Error('SENTRY_DSN ist gesetzt, aber keine DSN');
	}
	return dsn;
}

export async function freienPortVerlangen(port: number): Promise<void> {
	const antworten = await Promise.all(['127.0.0.1', '::1'].map((host) => lauscht(host, port)));
	if (antworten.includes(true)) throw new Error(`Port ${port} ist belegt`);
}

function lauscht(host: string, port: number): Promise<boolean> {
	return new Promise((fertig) => {
		const socket = connect({ host, port });
		socket.once('error', () => fertig(false));
		socket.once('connect', () => {
			socket.destroy();
			fertig(true);
		});
	});
}

export function datenbankPfadLesen(): string {
	const pfad = process.env.DATENBANK_PFAD ?? './daten/bohnzo.sqlite';
	if (pfad !== pfad.trim() || pfad === ':memory:' || !kannDateiSein(pfad)) {
		throw new Error(`DATENBANK_PFAD muss eine Datei nennen, ist aber „${pfad}“`);
	}
	return pfad;
}

function kannDateiSein(pfad: string): boolean {
	if (/(^|\/)\.{0,2}$/.test(pfad) || istVerzeichnis(pfad)) return false;
	let ordner = dirname(resolve(pfad));
	while (!existsSync(ordner)) ordner = dirname(ordner);
	return istVerzeichnis(ordner);
}

function istVerzeichnis(pfad: string): boolean {
	return existsSync(pfad) && statSync(pfad).isDirectory();
}
