import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { kurveSchema } from '../../simulierte-waage/kurvendatei.ts';
import {
	simulierteWaage,
	type SimulierteWaage
} from '../../simulierte-waage/simulierteWaage.svelte.ts';
import { erkennen, type Messpunkt } from './erkennung.ts';
import { leser } from './protokoll.ts';
import { waageErzeugen } from './waage.svelte.ts';

const ZERSCHNITTEN = 7;

const SHOT = 'shot-2026-12-24T09-19-27';
const MINUTE = 60_000;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const ordner = new URL('kurven/', import.meta.url);
const kurven = readdirSync(ordner)
	.filter((datei) => datei.endsWith('.json'))
	.map((datei) => ({
		name: datei.replace('.json', ''),
		inhalt: JSON.parse(readFileSync(new URL(datei, ordner), 'utf8')) as { roh?: unknown }
	}));

test.each(kurven)('$name', ({ inhalt }) => {
	const { punkte, zielmenge, erwartet } = kurveSchema.parse(inhalt);
	const kurve = punkte.map(([ms, gramm]) => [ms, gramm] as const);
	expect(erkennen(kurve, zielmenge)).toMatchObject(erwartet);
});

const mitRohdaten = kurven.filter(({ inhalt }) => inhalt.roh);

test.each(mitRohdaten)('Rohdaten von $name ergeben die Gewichte der Kurve', ({ inhalt }) => {
	const { punkte, roh = [] } = kurveSchema.parse(inhalt);
	const nachrichten = roh.map(([ms, hex]) => ({ ms, bytes: bytesLesen(hex) }));
	const lesen = leser();
	expect(nachrichten.flatMap(({ ms, bytes }) => lesen(bytes).map((gramm) => [ms, gramm]))).toEqual(
		punkte.map(([ms, gramm]) => [ms, gramm])
	);

	const alles = Uint8Array.from(nachrichten.flatMap(({ bytes }) => [...bytes]));
	const gewichte = punkte.map(([, gramm]) => gramm);
	expect(leser()(alles)).toEqual(gewichte);

	const stueckweise = leser();
	const stuecke = Array.from({ length: Math.ceil(alles.length / ZERSCHNITTEN) }, (_, stelle) =>
		alles.subarray(stelle * ZERSCHNITTEN, (stelle + 1) * ZERSCHNITTEN)
	);
	expect(stuecke.flatMap(stueckweise)).toEqual(gewichte);
});

function bytesLesen(hex: string): Uint8Array {
	return Uint8Array.from(hex.split(' '), (byte) => parseInt(byte, 16));
}

test.each([1, 10])(
	'eine bekannte Waage verbindet sich ohne Tipp und bringt bei Tempo %d genau die Kurve der Datei',
	async (tempo) => {
		const { punkte, zielmenge } = kurveLaden(SHOT);
		const waage = waageErzeugen();
		const simuliert = simulierteWaage({ punkte, tempo, mitFlag: true });
		waage.anschliessen(simuliert.quelle);
		expect(waage.zustand.verbindung).toBe('sucht');

		await vi.advanceTimersByTimeAsync(48_000 / tempo);
		expect(waage.zustand.verbindung).toBe('verbunden');
		const abgespielt = waage.zustand.kurve.slice(0, punkte.length);
		expect(abgespielt).toEqual(punkte);
		expect(erkennen(abgespielt, zielmenge)).toContainEqual(
			expect.objectContaining({ art: 'fertig', ertrag: 35.6, laufzeit: 11.8 })
		);
	}
);

test.each([{ mitFlag: true }, { mitFlag: false }])(
	'nach zwei Abrissen läuft dieselbe Kurve mit zwei Lücken weiter, mit Flag: $mitFlag',
	async ({ mitFlag }) => {
		const { punkte, zielmenge } = kurveLaden(SHOT);
		const waage = waageErzeugen();
		const simuliert = simulierteWaage({ punkte, tempo: 1, mitFlag });
		waage.anschliessen(simuliert.quelle);
		void waage.verbinden();

		for (const abriss of [16_000, 23_000]) {
			await abspielenBis(simuliert, abriss);
			void simuliert.abreissen(2000);
			await vi.advanceTimersByTimeAsync(1000);
			expect(waage.zustand.verbindung).toBe('sucht');
		}
		await abspielenBis(simuliert, 38_000);

		const ausgeduennt = punkte.filter(
			([ms]) => ms < 16_000 || (ms >= 18_000 && ms < 23_000) || ms >= 25_000
		);
		const abgespielt = waage.zustand.kurve.slice(0, ausgeduennt.length);
		expect(abgespielt).toEqual(ausgeduennt);
		const ereignisse = erkennen(abgespielt, zielmenge);
		expect(ereignisse).toEqual(erkennen(ausgeduennt, zielmenge));
		expect(ereignisse.filter(({ art }) => art === 'fertig')).toHaveLength(1);
	}
);

test('ohne Flag wählt man die Waage im Dialog, und nach 30 s ohne sie wieder', async () => {
	const waage = waageErzeugen();
	waage.anschliessen({ ...ruhigeWaage(3.4).quelle, bluetooth: undefined });
	expect(waage.zustand.verbindung).toBe('ohneBluetooth');

	const simuliert = ruhigeWaage(3.4, { mitFlag: false });
	const dialogGeschlossen = async () => {
		throw new DOMException('User cancelled the requestDevice() chooser.', 'NotFoundError');
	};
	waage.anschliessen({ ...simuliert.quelle, bluetooth: { requestDevice: dialogGeschlossen } });
	expect(waage.zustand.verbindung).toBe('auswahl');
	await waage.verbinden();
	await vi.advanceTimersByTimeAsync(MINUTE);
	expect(waage.zustand.verbindung).toBe('auswahl');

	waage.anschliessen(simuliert.quelle);
	expect(waage.zustand.verbindung).toBe('auswahl');
	await waage.verbinden();
	await vi.advanceTimersByTimeAsync(1000);
	expect(waage.zustand.verbindung).toBe('verbunden');

	void simuliert.abreissen(MINUTE);
	await vi.advanceTimersByTimeAsync(29_000);
	expect(waage.zustand.verbindung).toBe('sucht');
	await vi.advanceTimersByTimeAsync(2000);
	expect(waage.zustand.verbindung).toBe('auswahl');
	await vi.advanceTimersByTimeAsync(MINUTE);
	expect(waage.zustand.verbindung).toBe('auswahl');
});

test('10 Minuten nach dem letzten Betrieb geht die Waage aus und eingeschaltet von selbst wieder an', async () => {
	const punkte = Array.from({ length: (36 * MINUTE) / 120 }, (_, stelle): Messpunkt => {
		const ms = stelle * 120;
		if (ms < 5 * MINUTE) return [ms, 3.4];
		return [ms, ms < 25 * MINUTE ? 4.4 : 4.5];
	});
	const waage = waageErzeugen();
	const simuliert = simulierteWaage({ punkte, tempo: 1, mitFlag: true });
	waage.anschliessen(simuliert.quelle);

	await abspielenBis(simuliert, 10 * MINUTE - 1);
	expect(simuliert.befehle).toEqual([]);
	expect(waage.zustand.verbindung).toBe('verbunden');
	await abspielenBis(simuliert, 10 * MINUTE + 1);
	expect(simuliert.befehle).toEqual(['a5 5a 03 0b 00 00 65 31']);
	expect(waage.zustand.verbindung).toBe('sucht');

	await abspielenBis(simuliert, 11 * MINUTE);
	expect(waage.zustand.verbindung).toBe('sucht');
	simuliert.einschalten();
	await abspielenBis(simuliert, 16 * MINUTE);
	expect(waage.zustand.verbindung).toBe('verbunden');
	waage.getraenkAngetippt();
	await abspielenBis(simuliert, 35 * MINUTE - 1);
	expect(simuliert.befehle).toHaveLength(1);
	await abspielenBis(simuliert, 35 * MINUTE + 1);
	expect(simuliert.befehle).toHaveLength(2);
});

test('was eine alte Quelle oder ein abgebrochener Versuch noch schickt, ändert nichts', async () => {
	const waage = waageErzeugen();
	const alte = ruhigeWaage(1);
	alte.aufbauDauern(5000);
	waage.anschliessen(alte.quelle);
	await vi.advanceTimersByTimeAsync(1000);
	const neue = ruhigeWaage(2);
	neue.aufbauDauern(15_000);
	waage.anschliessen(neue.quelle);
	await vi.advanceTimersByTimeAsync(9000);
	expect(waage.zustand).toMatchObject({ verbindung: 'sucht', kurve: [] });

	neue.aufbauDauern(0);
	await vi.advanceTimersByTimeAsync(2000);
	expect(waage.zustand.verbindung).toBe('verbunden');
	neue.aufbauDauern(1000);
	await vi.advanceTimersByTimeAsync(10_000);

	const { kurve } = waage.zustand;
	expect(new Set(kurve.map(([, gramm]) => gramm))).toEqual(new Set([2]));
	expect(kurve.length).toBeGreaterThan(100);
	expect(Math.max(...abstaendeIn(kurve))).toBe(120);
});

test('gleichmäßige Abstände spielt sie ungleichmäßig ab, die Erkennung bleibt dieselbe', async () => {
	const { punkte, zielmenge, erwartet } = kurveLaden('ristretto-20-g');
	const waage = waageErzeugen();
	const simuliert = simulierteWaage({ punkte, tempo: 1, mitFlag: true });
	waage.anschliessen(simuliert.quelle);
	await vi.advanceTimersByTimeAsync(MINUTE);

	const abgespielt = waage.zustand.kurve.slice(0, punkte.length);
	expect(abgespielt).toHaveLength(punkte.length);
	expect(new Set(abstaendeIn(abgespielt))).toEqual(new Set([60, 120]));
	const nurArtUndErtrag = ({ art, ertrag }: { art: string; ertrag?: unknown }) => ({ art, ertrag });
	expect(erkennen(abgespielt, zielmenge).map(nurArtUndErtrag)).toEqual(
		erwartet.map(nurArtUndErtrag)
	);
});

function ruhigeWaage(gramm: number, { mitFlag } = { mitFlag: true }) {
	return simulierteWaage({ punkte: [[0, gramm]], tempo: 1, mitFlag });
}

async function abspielenBis({ quelle }: SimulierteWaage, ms: number) {
	await vi.advanceTimersByTimeAsync(ms - quelle.uhr.jetzt());
}

function abstaendeIn(kurve: readonly Messpunkt[]) {
	return kurve.slice(1).map(([ms], stelle) => ms - (kurve[stelle]?.[0] ?? NaN));
}

function kurveLaden(name: string) {
	const inhalt = kurven.find((kurve) => kurve.name === name)?.inhalt;
	const { punkte, zielmenge, erwartet } = kurveSchema.parse(inhalt);
	return { punkte: punkte.map(([ms, gramm]): Messpunkt => [ms, gramm]), zielmenge, erwartet };
}
