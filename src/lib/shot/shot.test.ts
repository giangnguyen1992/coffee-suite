import { readdirSync, readFileSync } from 'node:fs';
import { expect, test, vi } from 'vite-plus/test';
import { kurveSchema as gespeicherteKurve } from '#lib/server/rezeptbuch/shot.ts';
import { erkennen, type Ereignis, type Messpunkt } from '#lib/waage/erkennung.ts';
import { kurveSchema } from '../../simulierte-waage/kurvendatei.ts';
import { gemerktenShotLesen } from './gemerkterShot.ts';
import { kurveInGramm, kurveZuschneiden } from './kurve.ts';
import { mengenhinweis } from './mengenhinweis.ts';
import { shotVerfolgen } from './shotstand.ts';
import { nachreichen } from './nachreichen.svelte.ts';
import { wartende } from './wartende.svelte.ts';

const ordner = new URL('../waage/kurven/', import.meta.url);
const TAFEL_MS = 10_000;
const WACKLER_AUS_SHOT_2 = [-7.6, -7.6, -11.3, -8.8, -4.3, -4.3, -1.5, -0.2];

function kurveLaden(name: string) {
	const inhalt = readFileSync(new URL(`${name}.json`, ordner), 'utf8');
	const { punkte, zielmenge } = kurveSchema.parse(JSON.parse(inhalt));
	return { zielmenge, punkte: punkte.map(([ms, gramm]): Messpunkt => [ms, gramm]) };
}

const fertigeIn = (ereignisse: Ereignis[]) => ereignisse.filter(({ art }) => art === 'fertig');

test('jede echte Aufnahme mit Shot ergibt eine Kurve, in der derselbe Shot steckt', () => {
	const aufnahmen = readdirSync(ordner)
		.filter((datei) => datei.startsWith('shot-2026'))
		.map((datei) => kurveLaden(datei.replace('.json', '')))
		.filter(({ punkte, zielmenge }) => fertigeIn(erkennen(punkte, zielmenge)).length > 0);
	expect(aufnahmen).toHaveLength(3);

	for (const { punkte, zielmenge } of aufnahmen) {
		const [fertig] = erkennen(punkte, zielmenge).filter(({ art }) => art === 'fertig');
		if (fertig?.art !== 'fertig') throw new Error('Hier ist kein Shot');
		const versetzte = punkte.map(([ms, gramm]): Messpunkt => [ms + 5_000_000.4, gramm]);
		const { um, ertrag, laufzeit } = fertig;
		const beginn = fertig.beginn + 5_000_000.4;
		const bisher = versetzte.filter(([ms]) => ms <= um + 5_000_000.4 + TAFEL_MS);

		const kurve = kurveZuschneiden(bisher, beginn);
		expect(gespeicherteKurve.parse(kurve)).toEqual(kurve);
		expect(kurve[0]?.[0]).toBe(0);
		const anfang = versetzte.find(([ms]) => ms >= beginn - 10_000)?.[0] ?? NaN;
		expect(beginn - anfang).toBeGreaterThan(9800);
		expect(kurve.at(-1)?.[0]).toBe(Math.round((bisher.at(-1)?.[0] ?? NaN) - anfang));
		expect(fertigeIn(erkennen(kurveInGramm(kurve), zielmenge))).toMatchObject([
			{ ertrag, laufzeit }
		]);
	}
});

test('Pausen und eine zurückgestellte Tasse gehören zum selben Shot', () => {
	const verfolgen = (name: string) => {
		const { punkte } = kurveLaden(name);
		return shotVerfolgen(erkennen(punkte, 32.4));
	};
	const fertig = { art: 'fertig', beginn: 13_603 };
	expect(verfolgen('pause-6-s-bei-25-g')).toMatchObject({
		...fertig,
		ertrag: 35.7,
		laufzeit: 18.1
	});
	expect(verfolgen('tasse-zu-frueh-weg-und-zurueck')).toMatchObject({
		...fertig,
		ertrag: 27.6,
		laufzeit: 11.9
	});
	expect(verfolgen('shot-1-tasse-4-s-weg-nach-ende')).toMatchObject({
		...fertig,
		ertrag: 35.4,
		laufzeit: 11.8
	});
	expect(verfolgen('tasse-kommt-leichter-zurueck')).toMatchObject({
		...fertig,
		ertrag: 33.9,
		laufzeit: 11.8
	});
	expect(verfolgen('tasse-zu-frueh-weg')).toMatchObject({ art: 'zuWenig', beginn: 13_603 });

	const nachtropfen = shotVerfolgen([
		{ art: 'laeuft', um: 2000, beginn: 0, nullpunkt: 0.2 },
		{ art: 'fertig', um: 16_000, grund: 'ruhe', beginn: 0, ende: 12_000, ertrag: 26, laufzeit: 12 },
		{ art: 'laeuft', um: 20_000, beginn: 18_000, nullpunkt: 26.2 },
		{ art: 'keinShot', um: 26_000, grund: 'zuWenig' }
	]);
	expect(nachtropfen).toMatchObject({ art: 'fertig', beginn: 0, ertrag: 26, laufzeit: 12 });
});

test('nur eine Waage, die im Shot auf 0 sprang, und eine mitgewogene Tasse geben einen Hinweis', () => {
	const hinweiseIn = (punkte: Messpunkt[], zielmenge: number) =>
		erkennen(punkte, zielmenge)
			.filter((ereignis) => ereignis.art === 'fertig')
			.map(({ beginn }) => mengenhinweis(punkte, beginn));
	const shot1 = kurveLaden('shot-2026-12-24T09-19-27').punkte;
	const verschieben = (dazu: (ms: number) => number, punkte = shot1) =>
		punkte.map(([ms, gramm]): Messpunkt => [ms, gramm + dazu(ms)]);

	const taraImShot = kurveLaden('tara-im-shot').punkte;
	expect(hinweiseIn(taraImShot, 36)).toEqual(['waage-auf-null']);
	const ausschlagNachTara = verschieben((ms) => (ms === 15_403 ? 4 : 0), taraImShot);
	expect(hinweiseIn(ausschlagNachTara, 36)).toEqual(['waage-auf-null']);
	const shot3 = kurveLaden('shot-2026-12-24T09-36-50').punkte;
	for (const um of [13_445, 13_565, 13_685]) {
		const beimTara = shot3.find(([ms]) => ms === um)?.[1] ?? NaN;
		const fruehesTara = verschieben((ms) => (ms < um ? 0 : -beimTara), shot3);
		expect(hinweiseIn(fruehesTara, 36)).toEqual(['waage-auf-null']);
	}
	const shot2 = kurveLaden('shot-2026-12-24T09-28-44').punkte;
	const ausschlagAmAnfang = verschieben((ms) => (ms === 12_191 ? 5 : 0), shot2);
	expect(hinweiseIn(ausschlagAmAnfang, 36)).toEqual([undefined]);
	const amAnfang = shot3.findIndex(([ms]) => ms === 14_645);
	const mitEchtemWackler = shot3.map(([ms, gramm], stelle): Messpunkt => {
		return [ms, gramm + (WACKLER_AUS_SHOT_2[stelle - amAnfang] ?? 0)];
	});
	expect(hinweiseIn(mitEchtemWackler, 36)).toEqual([undefined]);

	const ungenullteTasse = verschieben((ms) => (ms <= 21_883 ? 248.6 : -25));
	expect(hinweiseIn(ungenullteTasse, 36)).toEqual(['waage-auf-null']);
	const leichteTasseKommtSpaet = verschieben((ms) => (ms < 13_303 ? 0 : 60));
	expect(hinweiseIn(leichteTasseKommtSpaet, 36)).toEqual(['tasse-mitgewogen']);

	const tasseSchwingtNach = verschieben((ms) => (ms < 13_303 ? 0 : ms < 13_700 ? 75 : 60));
	expect(hinweiseIn(tasseSchwingtNach, 36)).toEqual(['tasse-mitgewogen']);

	const wackler = [
		{ gramm: 20, von: 14_000, bis: 14_800 },
		{ gramm: 20, von: 14_000, bis: 15_200 },
		{ gramm: -20, von: 14_000, bis: 14_800 },
		{ gramm: -2.5, von: 14_003, bis: 14_803 },
		{ gramm: -8, von: 15_603, bis: 16_403 }
	];
	for (const { gramm, von, bis } of wackler) {
		const mitWackler = verschieben((ms) => (ms >= von && ms < bis ? gramm : 0));
		expect(hinweiseIn(mitWackler, 36)).toEqual([undefined]);
	}

	const tasseKurzWeg = shot1.map(([ms, gramm]): Messpunkt => [
		ms,
		ms > 26_000 && ms < 29_000 ? 0 : gramm + 248.6
	]);
	expect(new Set(hinweiseIn(tasseKurzWeg, 36))).toEqual(new Set([undefined]));

	const bisherige = readdirSync(ordner)
		.map((datei) => datei.replace('.json', ''))
		.filter((name) => !['tara-im-shot', 'tasse-zu-spaet'].includes(name));
	const hinweise = bisherige.flatMap((name) => {
		const { punkte, zielmenge } = kurveLaden(name);
		return hinweiseIn(punkte, zielmenge);
	});
	expect(hinweise.length).toBeGreaterThan(36);
	expect(new Set(hinweise)).toEqual(new Set([undefined]));
});

const { shotFertig } = vi.hoisted(() => ({ shotFertig: vi.fn() }));
vi.mock('#lib/theke.remote.ts', () => ({ shotFertig }));
vi.mock('$app/state', () => ({ page: { status: 200 } }));

test('im Browser gemerkte Shots mit altem Getränk gelten weiter und werden nachgereicht', async () => {
	const speicher = () => {
		const eintraege: Record<string, string> = {};
		Object.defineProperties(eintraege, {
			getItem: { value: (name: string) => eintraege[name] ?? null },
			setItem: { value: (name: string, wert: string) => (eintraege[name] = wert) },
			removeItem: { value: (name: string) => delete eintraege[name] }
		});
		return eintraege;
	};
	vi.stubGlobal('sessionStorage', speicher());
	vi.stubGlobal('localStorage', speicher());
	shotFertig.mockResolvedValue({ ergebnis: 'gespeichert' });
	const messwerte = { mahlgrad: 20, dosis: 18, ertrag: 36, laufzeit: 12, werteVon: 'waage' };
	const kennungen = { rezeptversionId: 11, packungId: 1, kuerzel: 'G' };
	for (const [stelle, getraenk] of ['flat-white', 'cappuccino', 'latte', 'tee'].entries()) {
		const eigene = { shotId: getraenk, bestellungId: stelle + 1, getraenk };
		sessionStorage.setItem(
			'bohnzo:laufender-shot',
			JSON.stringify({ ...eigene, kuerzel: 'G', name: 'Giang' })
		);
		expect(gemerktenShotLesen()?.getraenk).toBe(getraenk === 'tee' ? undefined : 'milchgetraenk');
		const wartender = {
			...messwerte,
			...kennungen,
			...eigene,
			tropfenUm: Date.now() + stelle,
			kurve: []
		};
		localStorage.setItem(`bohnzo:wartender-shot:${getraenk}`, JSON.stringify(wartender));
	}
	expect(wartende.neuLesen().map(({ getraenk }) => getraenk)).toEqual(
		Array(3).fill('milchgetraenk')
	);
	expect(await nachreichen.alle()).toBe(true);
	expect(shotFertig.mock.calls.map(([{ shotId }]) => shotId)).toEqual([
		'flat-white',
		'cappuccino',
		'latte'
	]);
	expect(wartende.alle).toEqual([]);
	vi.unstubAllGlobals();
});
