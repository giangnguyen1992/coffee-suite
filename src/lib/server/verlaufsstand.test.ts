import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { MINUTE, STUNDE } from '#lib/dauer.ts';
import { speichern } from './bohnenkatalog';
import { startvorschlagAnlegen } from './bohnenkatalog/vorbereitung';
import { datenbankStarten } from './datenbank';
import { datenbankSchliessen } from './datenbank/vorbereitung';
import { zeugnisSpeichern } from './geschmack';
import { mcpBeantworten } from './mcp';
import { mcpVerbinden } from './mcp/vorbereitung';
import {
	mahlgradAufAnsage,
	mitrueckenVorschlagen,
	packungOeffnen,
	shotAufAnsage,
	shotAendern,
	tippAblegen
} from './rezeptbuch';
import { bestellt, MUTIG, nichtEingemahlen, spaeter } from './rezeptbuch/vorbereitung';
import { verlaufsstand } from './verlaufsstand';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => {
	vi.useRealTimers();
	datenbankSchliessen();
});

test('„Von Claude“ zeigt alles, was Claude eingetragen oder vorgeschlagen hat, die neuesten zuerst, und nichts aus der App', () => {
	const { giang, bohneId, packungId } = nichtEingemahlen();
	giang.passtSo();
	const alte = giang.besteId();
	const wahl = { kuerzel: 'G', bohneId, getraenk: 'milchgetraenk' } as const;
	for (let i = 0; i < 5; i++) giang.trinken(alte, { quelle: 'app' });
	const versuch = giang.versuch(17);
	const shotId = giang.trinken(versuch, { quelle: 'app' });
	const lesen = (weiteres: Partial<Parameters<typeof verlaufsstand>[0]> = {}) =>
		verlaufsstand({ von: 'claude', hoechstens: 50, ...weiteres }, spaeter());
	const stelle = { fruchtig: 0.3, kraeftig: 0.7 };
	const zeugnis = { kuerzel: 'G', packungId, stelle, kaufurteil: 'gern-mal' } as const;
	expect(zeugnisSpeichern({ ...zeugnis, quelle: 'app', jetzt: spaeter() })).toBe('gespeichert');
	expect(lesen()).toMatchObject({ eintraege: [], herausgenommene: [], hatAeltere: false });

	const angaben = { name: 'Polarlicht', roestgrad: 'hell' } as const;
	const neue = speichern({ angaben, quelle: 'claude', jetzt: spaeter() });
	if (neue.ergebnis !== 'gespeichert') throw new Error(`Es kam ${neue.ergebnis}`);
	packungOeffnen({ packungId: neue.packungId ?? 0, jetzt: spaeter() });
	startvorschlagAnlegen(neue.bohneId, 'milch', MUTIG, 'Hell verträgt Hitze');
	const beiNeuer = { bohneId: neue.bohneId, getraenk: 'milchgetraenk' } as const;
	const angetippt = new Date(spaeter().getTime() + STUNDE);
	bestellt('H', neue.bohneId, 'milchgetraenk', { jetzt: angetippt });
	const danach = (minuten: number) => new Date(angetippt.getTime() + minuten * MINUTE);

	mahlgradAufAnsage({ kuerzel: 'H', ...beiNeuer, mahlgrad: 24, jetzt: danach(1) });
	shotAufAnsage({ shotId, urteil: 'schlechter', jetzt: danach(2) });
	const vorschlag = { bohneId, striche: -1, begruendung: 'Gealtert' };
	mitrueckenVorschlagen({ ...vorschlag, jetzt: danach(3) });
	mitrueckenVorschlagen({ ...vorschlag, striche: 0.5, jetzt: danach(4) });
	giang.annehmen({ jetzt: danach(5) });
	mahlgradAufAnsage({ ...wahl, mahlgrad: 18, jetzt: danach(6) });
	const nachgetragener = shotAufAnsage({ nachtrag: wahl, ertrag: 32.4, jetzt: danach(7) });
	tippAblegen({ ...wahl, temperatur: 90, begruendung: 'Weniger herb', jetzt: danach(8) });
	zeugnisSpeichern({ ...zeugnis, quelle: 'claude', jetzt: danach(9) });
	const { eintraege } = lesen();
	expect(eintraege).toMatchObject([
		{ art: 'zeugnis', kuerzel: 'G', packungId, stelle, kaufurteil: 'gern-mal' },
		{ art: 'rezeptversion', temperatur: 90, begruendung: 'Weniger herb', herkunft: 'tipp-claude' },
		{ art: 'shot', kuerzel: 'G', ertrag: 32.4, vonClaude: true },
		{ art: 'rezeptversion', mahlgrad: 18, vorgaenger: { mahlgrad: 20.5 }, begruendung: null },
		{ art: 'vorschlag', bohneId, striche: 0.5, begruendung: 'Gealtert', zustand: 'angenommen' },
		{ art: 'vorschlag', bohneId, striche: -1, begruendung: 'Gealtert', zustand: 'erledigt' },
		{ art: 'duell', id: shotId, rezeptversionId: versuch, urteil: 'schlechter' },
		{ art: 'mahlgrad', kuerzel: 'H', bohne: 'Polarlicht', striche: null },
		{ art: 'rezeptversion', nummer: 1, begruendung: 'Hell verträgt Hitze' },
		{ art: 'bohne', bohne: 'Polarlicht', bohneId: neue.bohneId }
	]);

	const begrenzt = lesen({ hoechstens: 4, kuerzel: 'H' });
	expect(begrenzt).toMatchObject({ eintraege: eintraege.slice(0, 4), hatAeltere: true });
	expect(lesen({ bohneId: neue.bohneId }).eintraege).toEqual(eintraege.slice(-3));
	const id = nachgetragener.ergebnis === 'gespeichert' ? nachgetragener.shotId : '';
	shotAendern({ id, keinShot: true });
	const ohneIhn = lesen();
	expect(ohneIhn.herausgenommene).toMatchObject([{ id }]);
	expect(ohneIhn.eintraege).toHaveLength(eintraege.length - 1);
});

test('„Von Claude“ enthält Bohne, Rezept und Kaufurteil aus den Tools, aber keine Antwort aus der App', async () => {
	const { giang, bohneId, packungId } = nichtEingemahlen();
	giang.passtSo();
	for (let i = 0; i < 5; i++) giang.trinken(undefined, { quelle: 'app' });
	const { fragen } = await mcpVerbinden(mcpBeantworten);
	const lesen = () => verlaufsstand({ von: 'claude', hoechstens: 50 }, spaeter()).eintraege;
	vi.setSystemTime(spaeter());
	const angaben = { name: 'Polarlicht', roestgrad: 'hell' };
	const { bohne, packung } = await fragen('bohneSpeichern', { angaben });
	const milch = { begruendung: 'Hell verträgt Hitze' };
	await fragen('startrezeptVorschlagen', { bohneId: bohne.id, milch });
	packungOeffnen({ packungId: packung.id, jetzt: spaeter() });
	bestellt('G', bohne.id, 'milchgetraenk', {
		jetzt: new Date(spaeter().getTime() + STUNDE)
	});
	vi.setSystemTime(spaeter().getTime() + 2 * STUNDE);
	await fragen('zeugnisEintragen', { packungId, kaufurteil: 'gern-mal' });
	const zeugnis = { art: 'zeugnis', kuerzel: 'G', bohneId, stelle: null, kaufurteil: 'gern-mal' };
	const uebrige = [
		{ art: 'rezeptversion', nummer: 1, herkunft: 'startvorschlag', ...milch },
		{ art: 'bohne', bohne: 'Polarlicht', bohneId: bohne.id }
	];
	expect(lesen()).toMatchObject([zeugnis, ...uebrige]);

	const inDerApp = (
		antwort: Pick<Parameters<typeof zeugnisSpeichern>[0], 'stelle' | 'kaufurteil'>
	) =>
		zeugnisSpeichern({
			kuerzel: 'G',
			packungId,
			...antwort,
			quelle: 'app',
			jetzt: new Date(Date.now() + MINUTE)
		});
	inDerApp({ stelle: { fruchtig: 0.3, kraeftig: 0.7 } });
	expect(lesen()).toMatchObject([zeugnis, ...uebrige]);
	inDerApp({ kaufurteil: 'immer-wieder' });
	expect(lesen()).toMatchObject(uebrige);
});
