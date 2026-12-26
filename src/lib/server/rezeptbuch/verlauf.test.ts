import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import { herausgenommene, shotAendern, verlauf } from './index';
import { eingemahlen, spaeter } from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

test('der Verlauf zeigt die neuesten zuerst, gefiltert und begrenzt, Herausgenommene stehen für sich', () => {
	const { giang, helena, erster } = eingemahlen();
	const [zweiter, vonHelena, dritter, juengster] = [
		giang.trinken(),
		helena.trinken(),
		giang.trinken(),
		helena.trinken()
	];
	const imVerlauf = (auswahl?: Parameters<typeof verlauf>[0]) =>
		verlauf(auswahl).map(({ id }) => id);
	const daneben = (kuerzel?: string) => herausgenommene({ kuerzel }).map(({ id }) => id);

	const alle = [juengster, dritter, vonHelena, zweiter, erster];
	expect(imVerlauf()).toEqual(alle);
	expect(imVerlauf({ hoechstens: 3 })).toEqual(alle.slice(0, 3));
	expect(imVerlauf({ kuerzel: 'G' })).toEqual([dritter, zweiter, erster]);
	expect(imVerlauf({ kuerzel: 'G', hoechstens: 2 })).toEqual([dritter, zweiter]);
	expect(imVerlauf({ kuerzel: 'H', hoechstens: 9 })).toEqual([juengster, vonHelena]);
	expect(daneben()).toEqual([]);

	for (const id of [zweiter, vonHelena]) shotAendern({ id, keinShot: true });
	shotAendern({ id: dritter, verunglueckt: true });
	expect(imVerlauf()).toEqual([juengster, dritter, erster]);
	expect(imVerlauf({ kuerzel: 'G', hoechstens: 2 })).toEqual([dritter, erster]);
	expect(daneben()).toEqual([vonHelena, zweiter]);
	expect(daneben('G')).toEqual([zweiter]);

	for (const id of [zweiter, vonHelena]) shotAendern({ id, keinShot: false });
	expect(imVerlauf()).toEqual(alle);
	expect(daneben()).toEqual([]);
});

test('nach Bohne gefiltert zählen Verlauf und Herausgenommene nur deren Shots, allein und mit Person', () => {
	const [nordlicht, kiruna] = [eingemahlen(), eingemahlen()];
	const [vonGiang, vonHelena, entfernter, vonHelenaEntfernter] = [
		nordlicht.giang.trinken(),
		nordlicht.helena.trinken(),
		nordlicht.giang.trinken(),
		nordlicht.helena.trinken()
	];
	const juengere = [kiruna.giang.trinken(), kiruna.helena.trinken(), kiruna.giang.trinken()];
	for (const id of [entfernter, vonHelenaEntfernter, juengere[0] ?? '']) {
		shotAendern({ id, keinShot: true, jetzt: spaeter() });
	}
	const { bohneId } = nordlicht;
	const ids = (eintraege: { id: string }[]) => eintraege.map(({ id }) => id);

	expect(ids(verlauf({ bohneId }))).toEqual([vonHelena, vonGiang, nordlicht.erster]);
	expect(ids(verlauf({ bohneId, hoechstens: 2 }))).toEqual([vonHelena, vonGiang]);
	expect(ids(verlauf({ bohneId, kuerzel: 'G' }))).toEqual([vonGiang, nordlicht.erster]);
	expect(ids(verlauf({ bohneId, kuerzel: 'G', hoechstens: 1 }))).toEqual([vonGiang]);
	expect(ids(herausgenommene({ bohneId }))).toEqual([vonHelenaEntfernter, entfernter]);
	expect(ids(herausgenommene({ bohneId, kuerzel: 'H' }))).toEqual([vonHelenaEntfernter]);
});
