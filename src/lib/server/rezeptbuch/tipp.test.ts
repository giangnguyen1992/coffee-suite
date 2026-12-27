import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { STUNDE } from '#lib/dauer.ts';
import { datenbank, datenbankStarten } from '../datenbank';
import { reglerSetzen, rezeptversion, rezeptversionen, shot, ueberblick } from './index';
import {
	mitDuellen,
	mitTipps,
	nichtEingemahlen,
	spaeter,
	urteil,
	verunglueckt
} from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

const OHNE_SIEG = { art: 'steht', grund: 'ohne-sieg' };

test('der Regler, der weiter von der Mitte weg ist, bestimmt den Schritt', () => {
	const bei = (ertrag: number, temperatur: number) => ({ ertrag, temperatur });
	for (const [getraenk, staerke, geschmack, grund, zahlen, schritt] of [
		['milchgetraenk', -1, 0, 'zu-schwach', bei(28.4, 92), { wert: 'ertrag', um: -4 }],
		['milchgetraenk', 1, null, 'zu-kraeftig', bei(36.4, 92), { wert: 'ertrag', um: 4 }],
		['milchgetraenk', 0, -1, 'sauer', bei(32.4, 94), { wert: 'temperatur', um: 2 }],
		['milchgetraenk', null, 1, 'bitter', bei(32.4, 90), { wert: 'temperatur', um: -2 }],
		['milchgetraenk', -1, 2, 'bitter', bei(32.4, 90), {}],
		['milchgetraenk', -2, 1, 'zu-schwach', bei(28.4, 92), {}],
		['milchgetraenk', -1, 1, 'zu-schwach', bei(28.4, 92), {}],
		['espresso', -1, 1, 'bitter', bei(36, 90), {}],
		['espresso', -2, -1, 'zu-schwach', bei(32, 92), {}]
	] as const) {
		const giang = mitTipps({ getraenk });
		const { mahlgrad, dosis, druckverlauf } = giang.stand().beste;
		expect(giang.regeln(staerke, geschmack)).toBe('gespeichert');
		expect(giang.tipp(), `${getraenk} ${staerke} ${geschmack}`).toMatchObject({
			von: 'regeln',
			grund,
			dosis,
			druckverlauf,
			...zahlen,
			...schritt
		});
		const { rezeptversionId } = giang.duellieren('gleich');
		expect(rezeptversion(rezeptversionId)).toMatchObject({
			dosis,
			druckverlauf,
			mahlgrad,
			...zahlen
		});
	}
});

test('ohne Regler fragt die App nach dem ersten Shot, bis es einmal eine Antwort gibt', () => {
	const giang = mitTipps();
	const { bohneId, wahl, erster } = giang;
	const fragen = () => ueberblick(spaeter()).map(({ reglerfragen }) => reglerfragen);
	const frageZu = (shotId: string, getraenk: string = wahl.getraenk) => ({
		shotId,
		bohneId,
		getraenk,
		zeitpunkt: shot(shotId)?.zeitpunkt
	});
	for (const setzen of [
		() => {},
		() => giang.regeln(null, null),
		() => giang.regeln(0, null),
		() => giang.regeln(null, 0)
	]) {
		setzen();
		expect(giang.tipp()).toEqual({ art: 'regler-fehlen', shotId: erster });
		expect(fragen()).toEqual([[frageZu(erster)], []]);
	}
	const espresso = mitDuellen('G', bohneId, { getraenk: 'espresso' }).trinken();
	const zweiter = giang.trinken();
	expect(giang.regeln(null, -1)).toBe('geschlossen');
	giang.regeln(null, null, zweiter);
	expect(giang.tipp()).toEqual({ art: 'regler-fehlen', shotId: zweiter });
	expect(fragen()).toEqual([[frageZu(espresso, 'espresso'), frageZu(zweiter)], []]);

	expect(giang.regeln(-1, null, zweiter)).toBe('gespeichert');
	expect(giang.tipp()).toMatchObject({ grund: 'zu-schwach', um: -4 });
	const dritter = giang.trinken();
	expect(giang.tipp()).toMatchObject({ grund: 'zu-schwach', um: -4 });
	expect(fragen()).toEqual([[frageZu(espresso, 'espresso')], []]);
	giang.regeln(null, 1, dritter);
	expect(giang.tipp()).toMatchObject({ grund: 'bitter' });
	giang.regeln(null, null, dritter);
	expect(giang.tipp()).toMatchObject({ grund: 'zu-schwach' });

	const falschGemahlen = mitTipps();
	const verfehlter = falschGemahlen.trinken(falschGemahlen.alte, { ertrag: 26, mahlgrad: 21 });
	for (const staerke of [null, -1]) {
		expect(falschGemahlen.regeln(staerke, null, verfehlter)).toBe('gespeichert');
		expect(falschGemahlen.stand()).toMatchObject({
			mengenhinweis: null,
			tipp: { art: 'regler-fehlen', shotId: null }
		});
		expect(fragen()).toEqual([[frageZu(espresso, 'espresso')], []]);
	}

	const vorbei = new Date((shot(erster)?.zeitpunkt.getTime() ?? 0) + 60 * STUNDE);
	const stumm = mitTipps();
	expect(stumm.stand(vorbei).tipp).toEqual({ art: 'regler-fehlen', shotId: null });
});

test('ein Sieg geht weiter, nach einer Niederlage ist der andere Wert dran, dann das Gegenteil', () => {
	const sieger = mitTipps();
	sieger.regeln(-1, 0);
	const { shotId } = sieger.duellieren('besser');
	expect(sieger.tipp()).toMatchObject({ ertrag: 24.4, um: -4, grund: 'richtung-stimmt' });
	sieger.regeln(0, 1, shotId);
	expect(sieger.tipp()).toMatchObject({ ertrag: 28.4, temperatur: 90, grund: 'bitter' });

	for (const antwort of ['schlechter', 'gleich'] as const) {
		const giang = mitTipps();
		giang.regeln(-1, 0);
		giang.duellieren(antwort);
		const heisser = { ertrag: 32.4, temperatur: 94, grund: 'anderer-wert' };
		expect(giang.tipp(), antwort).toMatchObject(heisser);
		giang.duellieren(antwort);
		const mehr = { ertrag: 36.4, temperatur: 92, grund: 'anderer-wert' };
		expect(giang.tipp(), antwort).toMatchObject(mehr);
	}

	const mitZweien = mitTipps();
	mitZweien.regeln(1, 2);
	mitZweien.duellieren('gleich');
	expect(mitZweien.tipp()).toMatchObject({ ertrag: 36.4, temperatur: 92, grund: 'zu-kraeftig' });
	mitZweien.duellieren('gleich');
	expect(mitZweien.tipp()).toMatchObject({ ertrag: 32.4, temperatur: 94, grund: 'anderer-wert' });
});

test('ging ein Schritt zu weit, kommt der halbe, nach einem Sieg geht es höchstens halb zurück', () => {
	const faelle = [
		{
			anfang: [-1, 0],
			danach: [1, 0],
			halb: { ertrag: 30.4, temperatur: 92, um: -2 },
			anderer: { ertrag: 32.4, temperatur: 94 }
		},
		{
			anfang: [0, -1],
			danach: [0, 1],
			halb: { ertrag: 32.4, temperatur: 93, um: 1 },
			anderer: { ertrag: 36.4, temperatur: 92 }
		}
	] satisfies { anfang: [number, number]; danach: [number, number]; [weiteres: string]: unknown }[];
	for (const { anfang, danach, halb, anderer } of faelle) {
		const verlierer = mitTipps();
		verlierer.regeln(...anfang);
		verlierer.duellieren('schlechter', danach);
		expect(verlierer.tipp()).toMatchObject({ ...halb, grund: 'uebers-ziel' });
		verlierer.duellieren('schlechter', danach);
		expect(verlierer.tipp()).toMatchObject({ ...anderer, grund: 'anderer-wert' });
	}

	const danachGleich = mitTipps();
	danachGleich.regeln(-1, 0);
	danachGleich.duellieren('schlechter', [1, 0]);
	danachGleich.vonClaude({ verhaeltnis: 1.5 });
	danachGleich.duellieren('gleich', [1, 0]);
	expect(danachGleich.tipp()).toMatchObject({ ertrag: 32.4, temperatur: 94 });

	const falscheRichtung = mitTipps();
	falscheRichtung.regeln(1, 0);
	falscheRichtung.vonClaude({ verhaeltnis: 1.5 });
	for (const _ of ['weniger', 'mehr', 'kühler']) falscheRichtung.duellieren('schlechter', [1, 0]);
	expect(falscheRichtung.angebot()).toMatchObject({ ertrag: 32.4, temperatur: 94 });

	const nurGleich = mitTipps();
	nurGleich.regeln(-1, 0);
	nurGleich.duellieren('gleich', [1, 0]);
	expect(nurGleich.tipp()).toMatchObject({ ertrag: 32.4, temperatur: 94 });

	const halber = mitTipps();
	halber.regeln(-1, 0);
	halber.duellieren('schlechter', [1, 0]);
	const { shotId } = halber.duellieren('besser');
	expect(halber.tipp()).toMatchObject({ ertrag: 30.4, temperatur: 94, grund: 'anderer-wert' });
	halber.regeln(-1, 0, shotId);
	expect(halber.tipp()).toMatchObject({ ertrag: 30.4, temperatur: 94, grund: 'anderer-wert' });

	const umgeschlagen = mitTipps();
	umgeschlagen.regeln(-1, 0);
	umgeschlagen.duellieren('besser', [1, 0]);
	expect(umgeschlagen.tipp()).toMatchObject({ ertrag: 30.4, um: 2, grund: 'zu-kraeftig' });
	umgeschlagen.duellieren('besser');
	expect(umgeschlagen.tipp()).toMatchObject({
		ertrag: 30.4,
		temperatur: 90,
		grund: 'anderer-wert'
	});

	const weiterDrueben = mitTipps();
	weiterDrueben.vonClaude({ verhaeltnis: 1.4 });
	weiterDrueben.duellieren('schlechter');
	weiterDrueben.vonClaude({ verhaeltnis: 30.4 / 18 });
	weiterDrueben.duellieren('besser');
	expect(weiterDrueben.tipp()).toMatchObject({ ertrag: 30.4, temperatur: 94 });

	const nochmalVerloren = mitTipps();
	nochmalVerloren.vonClaude({ verhaeltnis: 28.4 / 18, temperatur: 90 });
	nochmalVerloren.duellieren('schlechter');
	nochmalVerloren.vonClaude({ verhaeltnis: 28.4 / 18 });
	nochmalVerloren.duellieren('besser');
	nochmalVerloren.vonClaude({ temperatur: 91 });
	nochmalVerloren.duellieren('besser');
	expect(nochmalVerloren.tipp()).toMatchObject({ ertrag: 24.4, temperatur: 91 });

	const kleinerSieg = mitTipps();
	kleinerSieg.vonClaude({ temperatur: 91 });
	kleinerSieg.duellieren('besser');
	expect(kleinerSieg.tipp()).toMatchObject({ temperatur: 90, um: -1, grund: 'richtung-stimmt' });
});

test('kein Tipp überschreitet 94 °C, 1:1 oder 1:5', () => {
	for (const [werte, regler, erwartet] of [
		[{ temperatur: 92 }, [0, -1], { ertrag: 32.4, temperatur: 94, grund: 'sauer' }],
		[{ temperatur: 93 }, [0, -1], { ertrag: 36.4, temperatur: 93, grund: 'grenze' }],
		[{ temperatur: 94 }, [0, -1], { ertrag: 36.4, temperatur: 94, grund: 'grenze' }],
		[{ temperatur: 93 }, [-1, -2], { ertrag: 28.4, temperatur: 93, grund: 'zu-schwach' }],
		[{ temperatur: 94 }, [-1, -2], { ertrag: 28.4, temperatur: 94, grund: 'zu-schwach' }],
		[{ verhaeltnis: 1.2 }, [-1, 0], { ertrag: 21.6, temperatur: 94, grund: 'grenze' }],
		[{ verhaeltnis: 4.8 }, [1, 0], { ertrag: 86.4, temperatur: 90, grund: 'grenze' }]
	] satisfies [Parameters<typeof mitTipps>[0], [number, number], object][]) {
		const giang = mitTipps(werte);
		giang.regeln(...regler);
		expect(giang.tipp(), JSON.stringify([werte, regler])).toMatchObject(erwartet);
	}
	const kleinerSieg = mitTipps();
	kleinerSieg.vonClaude({ temperatur: 93 });
	kleinerSieg.duellieren('besser');
	expect(kleinerSieg.tipp()).toMatchObject({ ertrag: 36.4, temperatur: 93, grund: 'grenze' });
});

test('„Rezept steht“ kommt bei „passt so“ und ohne Sieg, weiterprobieren geht trotzdem', () => {
	const zufrieden = mitTipps();
	zufrieden.regeln(0, 0);
	expect(zufrieden.tipp()).toMatchObject({
		art: 'steht',
		grund: 'passt-so',
		weiter: { ertrag: 28.4, grund: 'anderer-wert' }
	});
	zufrieden.duellieren('besser');
	expect(zufrieden.tipp()).toMatchObject({ art: 'tipp', ertrag: 24.4 });

	const giang = mitTipps();
	giang.regeln(-1, 0);
	giang.duellieren('schlechter');
	const andereDosis = giang.versuch(17);
	urteil(giang.trinken(andereDosis), 'weiss-nicht-mehr');
	expect(giang.stand()).toMatchObject({ alsNaechstes: { grund: 'nochmal' }, tipp: null });
	urteil(giang.trinken(andereDosis), 'gleich');
	expect(giang.tipp()).toMatchObject({ art: 'tipp', temperatur: 94 });
	giang.duellieren('schlechter');
	expect(giang.tipp()).toMatchObject({ ...OHNE_SIEG, weiter: { ertrag: 36.4, temperatur: 92 } });
	giang.duellieren('gleich');
	expect(giang.tipp()).toMatchObject({ ...OHNE_SIEG, weiter: { ertrag: 32.4, temperatur: 90 } });
	giang.waehlen(andereDosis);
	giang.waehlen(giang.alte);
	expect(giang.tipp()).toMatchObject(OHNE_SIEG);
	giang.duellieren('schlechter');
	expect(giang.tipp()).toMatchObject({
		...OHNE_SIEG,
		weiter: { ertrag: 28.4, um: -4, grund: 'zu-schwach' }
	});
	giang.duellieren('schlechter');
	expect(giang.tipp()).toMatchObject({ ...OHNE_SIEG, weiter: { ertrag: 32.4, temperatur: 94 } });
	giang.duellieren('besser');
	expect(giang.tipp()).toMatchObject({ art: 'tipp', ertrag: 36.4, temperatur: 94 });

	const gewechselt = mitTipps();
	gewechselt.regeln(-1, 0);
	for (const _ of ['erstes', 'zweites']) gewechselt.duellieren('schlechter');
	const gewaehlte = gewechselt.versuch(17);
	gewechselt.waehlen(gewaehlte);
	gewechselt.trinken(gewaehlte);
	urteil(gewechselt.trinken(gewechselt.versuch(16)), 'schlechter');
	expect(gewechselt.tipp()).toEqual({ art: 'regler-fehlen', shotId: null });

	const anDerGrenze = mitTipps({ verhaeltnis: 2, temperatur: 94 });
	anDerGrenze.regeln(-1, 0);
	anDerGrenze.duellieren('schlechter', [1, 0]);
	anDerGrenze.duellieren('besser');
	expect(anDerGrenze.tipp()).toMatchObject({ ertrag: 34, temperatur: 92, grund: 'grenze' });
	anDerGrenze.duellieren('schlechter');
	expect(anDerGrenze.tipp()).toMatchObject({ ...OHNE_SIEG, weiter: { ertrag: 30, um: -4 } });
});

test('mehrere geänderte Werte und die Dosis zählen als Duell, geben aber keine Richtung', () => {
	const mitZweien = (giang: ReturnType<typeof mitTipps>) => {
		const abgelegt = giang.vonClaude({ verhaeltnis: 1.6, temperatur: 90 });
		if (abgelegt.ergebnis !== 'gespeichert') throw new Error(`Es kam ${abgelegt.ergebnis}`);
		return abgelegt.rezeptversionId;
	};
	const mitDosis = (giang: ReturnType<typeof mitTipps>) => giang.versuch(17);
	for (const anlegen of [mitZweien, mitDosis]) {
		const sieger = mitTipps();
		sieger.regeln(-1, 0);
		const neue = anlegen(sieger);
		const shotId = sieger.trinken(neue);
		urteil(shotId, 'besser');
		expect(sieger.besteId()).toBe(neue);
		expect(sieger.tipp()).toEqual({ art: 'regler-fehlen', shotId });

		const verlierer = mitTipps();
		verlierer.regeln(-1, 0);
		const unverbraucht = { ertrag: 28.4, temperatur: 92, grund: 'zu-schwach' };
		for (const _ of ['erstes', 'zweites']) {
			urteil(verlierer.trinken(anlegen(verlierer)), 'schlechter');
			expect(verlierer.tipp()).toMatchObject({ art: 'tipp', ...unverbraucht });
		}
		urteil(verlierer.trinken(anlegen(verlierer)), 'schlechter');
		expect(verlierer.tipp()).toMatchObject({ ...OHNE_SIEG, weiter: unverbraucht });
	}
});

test('Annehmen legt genau eine Rezeptversion an, Ablehnen ändert nichts', () => {
	const giang = mitTipps();
	giang.regeln(-1, 0);
	const versionen = () => rezeptversionen(giang.wahl);
	const vorher = {
		stand: giang.stand(),
		versionen: versionen(),
		ueberblick: ueberblick(spaeter())
	};
	expect(giang.ablehnen()).toBe('abgelehnt');
	expect({ stand: giang.stand(), versionen: versionen() }).toEqual({
		stand: vorher.stand,
		versionen: vorher.versionen
	});

	const { kennung } = giang.angebot();
	giang.regeln(1, 0);
	expect(giang.probieren(kennung)).toEqual({ ergebnis: 'ueberholt' });
	expect(giang.ablehnen(kennung)).toBe('ueberholt');
	expect(versionen()).toEqual(vorher.versionen);
	giang.regeln(-1, 0);

	const angenommen = giang.probieren(kennung);
	expect(giang.probieren(kennung)).toEqual(angenommen);
	const [neue, ...bisherige] = versionen();
	expect(bisherige).toEqual(vorher.versionen);
	expect(angenommen).toEqual({ ergebnis: 'angenommen', rezeptversionId: neue?.id });
	expect(neue).toMatchObject({
		ertrag: 28.4,
		herkunft: 'tipp',
		begruendung: 'zu-schwach',
		vorgaengerId: giang.alte,
		istBeste: false
	});
	expect(giang.stand()).toEqual(vorher.stand);
	expect(ueberblick(spaeter())).toEqual(vorher.ueberblick);

	const krumm = mitTipps({ dosis: 17, verhaeltnis: 1.85 });
	krumm.regeln(-1, 0);
	const { rezeptversionId } = krumm.duellieren('schlechter', [1, 0]);
	krumm.waehlen(rezeptversionId);
	expect(krumm.tipp()).toMatchObject({ verhaeltnis: 1.85, ertrag: 31.5, um: 4 });
	expect(krumm.probieren()).toEqual({ ergebnis: 'angenommen', rezeptversionId: krumm.alte });
});

test('Tipps sind immer frisch, und Regler gehen nur in den Fristen des Duells', () => {
	const giang = mitTipps();
	giang.regeln(-1, 0);
	const angenommen = giang.probieren();
	if (angenommen.ergebnis !== 'angenommen') throw new Error('Der Tipp war überholt');
	const shotId = giang.trinken(angenommen.rezeptversionId);
	expect(giang.tipp()).toEqual({ art: 'duell-offen', shotId });

	urteil(shotId, 'schlechter');
	const schwach = giang.tipp();
	expect(schwach).toMatchObject({ temperatur: 94 });
	giang.regeln(1, 0, shotId);
	expect(giang.tipp()).toMatchObject({ ertrag: 30.4 });
	urteil(shotId, 'besser');
	expect(giang.tipp()).toMatchObject({ ertrag: 30.4, um: 2 });
	giang.regeln(null, null, shotId);
	expect(giang.tipp()).toMatchObject({ ertrag: 24.4 });
	urteil(shotId, 'schlechter');
	expect(giang.tipp()).toEqual(schwach);

	const am = shot(shotId)?.zeitpunkt.getTime() ?? 0;
	const setzen = (staerke: number, millisekunden: number, id = shotId) =>
		reglerSetzen({ shotId: id, staerke, geschmack: 0, jetzt: new Date(am + millisekunden) });
	expect(setzen(1, 48 * STUNDE)).toBe('gespeichert');
	expect(setzen(2, 48 * STUNDE + 1)).toBe('geschlossen');
	expect(shot(shotId)).toMatchObject({ staerke: 1, geschmack: 0 });
	const naechster = giang.trinken();
	expect(setzen(2, STUNDE)).toBe('geschlossen');
	expect(shot(shotId)).toMatchObject({ staerke: 1, geschmack: 0 });
	verunglueckt(naechster);
	expect(setzen(2, STUNDE, naechster)).toBe('geschlossen');
	expect(() => setzen(3, STUNDE)).toThrow();
	expect(() => setzen(0, STUNDE, 'unbekannt')).toThrow('unbekannt');

	const neu = nichtEingemahlen().giang;
	const davor = neu.trinken(neu.besteId(), { laufzeit: null });
	expect(setzen(1, STUNDE, davor)).toBe('geschlossen');
	expect(shot(davor)).toMatchObject({ staerke: null, geschmack: null });
});
