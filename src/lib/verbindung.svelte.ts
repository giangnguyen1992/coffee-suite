import { error, isHttpError } from '@sveltejs/kit';
import { browser } from '$app/env';

const STUMM_MS = 10_000;
const FRIST_MS = 5_000;
const OHNE_SERVER = [502, 503, 504];
const NETZFEHLER = /^(Failed to fetch$|NetworkError|Load failed$)/;

let istWeg = $state(false);
let zuletztDa = -Infinity;
let zuletztAbgerissen = -Infinity;
let nachfrage: Promise<boolean> | undefined;
let beimAbriss: (() => void)[] = [];

export const verbindung = {
	get istWeg() {
		return istWeg;
	},
	abgerissen,
	nachsehen(): Promise<boolean> {
		nachfrage ??= serverFragen().finally(() => {
			nachfrage = undefined;
		});
		return nachfrage;
	},
	async beobachten<Antwort>(aufruf: Promise<Antwort>): Promise<Antwort> {
		if (!browser) return aufruf;
		const begonnenUm = performance.now();
		const stumm = setTimeout(() => void verbindung.nachsehen(), STUMM_MS);
		const beantwortet = aufruf.then(
			(antwort) => {
				clearTimeout(stumm);
				antwortBekommen(begonnenUm);
				return antwort;
			},
			(fehler: unknown) => {
				clearTimeout(stumm);
				if (!bliebOhneAntwort(fehler)) antwortBekommen(begonnenUm);
				else if (begonnenUm > zuletztDa) abgerissen();
				else void verbindung.nachsehen();
				throw fehler;
			}
		);
		const abriss = Promise.withResolvers<void>();
		beimAbriss.push(abriss.resolve);
		try {
			return await Promise.race([beantwortet, abriss.promise.then(() => error(503))]);
		} finally {
			beimAbriss = beimAbriss.filter((abbrechen) => abbrechen !== abriss.resolve);
		}
	}
};

export function bliebOhneAntwort(fehler: unknown): boolean {
	return fehler instanceof TypeError || OHNE_SERVER.some((status) => isHttpError(fehler, status));
}

export function istNetzfehler(fehler: unknown): boolean {
	return fehler instanceof TypeError && NETZFEHLER.test(fehler.message);
}

export async function inFrist<Antwort>(aufruf: Promise<Antwort>, ms: number): Promise<Antwort> {
	const abgelaufen = Promise.withResolvers<void>();
	const wecker = setTimeout(abgelaufen.resolve, ms);
	try {
		return await Promise.race([aufruf, abgelaufen.promise.then(() => error(504))]);
	} finally {
		clearTimeout(wecker);
	}
}

function abgerissen(): void {
	if (istWeg) return;
	istWeg = true;
	zuletztAbgerissen = performance.now();
	for (const abbrechen of beimAbriss) abbrechen();
}

function antwortBekommen(begonnenUm: number): void {
	if (begonnenUm > zuletztAbgerissen) zurueck();
	else if (istWeg) void verbindung.nachsehen();
}

function zurueck(): void {
	istWeg = false;
	zuletztDa = performance.now();
}

async function serverFragen(): Promise<boolean> {
	const begonnenUm = performance.now();
	const signal = AbortSignal.timeout(FRIST_MS);
	const status = await fetch('/healthz', { cache: 'no-store', signal }).then(
		(antwort) => antwort.status,
		() => undefined
	);
	if (status === undefined || OHNE_SERVER.includes(status)) abgerissen();
	const antwortet = status === 200 && begonnenUm > zuletztAbgerissen;
	if (antwortet) zurueck();
	return antwortet;
}
