import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import {
	mahlgradEintragen,
	naechsteVersion,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	rezeptversionen
} from './index';
import { mitTipps, spaeter, urteil, verunglueckt } from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

type MitTipps = ReturnType<typeof mitTipps>;

const dran = ({ wahl }: MitTipps, jetzt = spaeter()) => {
	const { rezeptversion, grund } = naechsteVersion(wahl, jetzt) ?? {};
	return { id: rezeptversion?.id, grund };
};

const ersteVon = ({ wahl }: MitTipps) => rezeptversionen(wahl).at(-1)?.id ?? 0;

function tippAnnehmen(giang: MitTipps): number {
	const angenommen = giang.probieren();
	if (angenommen.ergebnis !== 'angenommen') throw new Error('Der Tipp war überholt');
	return angenommen.rezeptversionId;
}

test('dran ist die von Hand gewählte, und Claudes Tipp nie von selbst', () => {
	const giang = mitTipps();
	giang.regeln(-1, null);
	expect(dran(giang)).toEqual({ id: giang.alte, grund: 'beste' });

	giang.vonClaude({ temperatur: 90 });
	expect(dran(giang)).toEqual({ id: giang.alte, grund: 'beste' });

	const erste = ersteVon(giang);
	giang.waehlen(erste);
	expect(dran(giang)).toEqual({ id: erste, grund: 'gewaehlt' });
});

test('wartet das „nochmal“ einer anderen Version, bleibt es dran, und Claudes Tipp steht daneben', () => {
	const giang = mitTipps();
	const andere = giang.versuch(17);
	urteil(giang.trinken(andere), 'weiss-nicht-mehr');
	expect(dran(giang)).toEqual({ id: andere, grund: 'nochmal' });

	expect(giang.vonClaude({ temperatur: 90 }).ergebnis).toBe('gespeichert');
	expect(dran(giang)).toEqual({ id: andere, grund: 'nochmal' });
	expect(giang.stand()).toMatchObject({
		alsNaechstes: { rezeptversionId: andere, grund: 'nochmal' },
		tipp: { von: 'claude', temperatur: 90 }
	});
});

const WARTENDE: Record<string, { warten: (giang: MitTipps) => number; grund: string }> = {
	'von Hand geändert': { warten: (giang) => giang.versuch(19), grund: 'von-hand' },
	'angenommener Tipp': { warten: tippAnnehmen, grund: 'tipp' }
};

test.each(Object.entries(WARTENDE))(
	'eine Wahl von Hand hebt endgültig auf, auch wenn danach ein älteres Duell gewonnen wird: %s',
	(_, { warten, grund }) => {
		const giang = mitTipps();
		const sieger = giang.versuch(17);
		const aelteres = giang.trinken(sieger);
		urteil(aelteres, 'besser');
		giang.regeln(-1, null, aelteres);
		const wartende = warten(giang);
		expect(dran(giang)).toEqual({ id: wartende, grund });

		const erste = ersteVon(giang);
		giang.waehlen(erste);
		urteil(aelteres, 'schlechter');
		expect(dran(giang)).toEqual({ id: erste, grund: 'gewaehlt' });
		urteil(aelteres, 'besser');
		expect(giang.besteId()).toBe(sieger);
		expect(dran(giang)).toEqual({ id: sieger, grund: 'beste' });
	}
);

test('ohne mögliches Duell macht der erste gültige Shot eine von Hand geänderte zur besten', () => {
	const giang = mitTipps();
	const neue = giang.versuch(17);
	packungLeer({ packungId: giang.packungId, jetzt: spaeter() });
	const naechste = packungSpeichern({ bohneId: giang.bohneId, jetzt: spaeter() });
	packungOeffnen({ packungId: naechste, jetzt: spaeter() });
	expect(giang.besteId()).toBe(giang.alte);

	giang.trinken(neue, { verunglueckt: true });
	expect(giang.besteId()).toBe(giang.alte);
	expect(dran(giang)).toEqual({ id: neue, grund: 'von-hand' });

	const erster = giang.trinken(neue);
	expect(giang.stand().beste).toMatchObject({ id: neue, zurBesten: { grund: 'von-hand' } });
	giang.trinken(neue);
	expect(dran(giang).id).toBe(neue);

	verunglueckt(erster);
	expect(giang.besteId()).toBe(giang.alte);
	expect(dran(giang)).toEqual({ id: neue, grund: 'von-hand' });
});

test('ein Mahlgrad, den Claude nur für dieses Rezept eingetragen hat, ist ohne „Probieren“ dran', () => {
	const giang = mitTipps();
	const eingetragen = mahlgradEintragen({
		rezeptversionId: giang.alte,
		packungId: giang.packungId,
		vorschlagId: null,
		kuerzel: 'G',
		mahlgrad: 22,
		quelle: 'claude',
		jetzt: spaeter()
	});
	if (eingetragen.ergebnis !== 'nur-dieses-rezept')
		throw new Error(`Es kam ${eingetragen.ergebnis}`);
	const eigene = { id: eingetragen.rezeptversionId, grund: 'von-hand' };
	expect(dran(giang)).toEqual(eigene);

	giang.vonClaude({ temperatur: 90 });
	expect(dran(giang)).toEqual(eigene);
	giang.trinken();
	expect(dran(giang)).toEqual({ id: giang.alte, grund: 'beste' });
});
