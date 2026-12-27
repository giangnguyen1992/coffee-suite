import { z } from 'zod';
import type { Grenzverstoss } from '#lib/maschinengrenzen.ts';
import { istErlaubterWert, SHOTWERTE, type Shotwert } from '#lib/shotwerte.ts';
import { datenbank } from '../datenbank';
import { offenePackung } from './packung';
import { shotVerlangen, type GespeicherterShot } from './shot';
import { traegtVorschlag } from './shotAuswerten';
import { offenenBeenden, offenerOderRuhender } from './vorschlag';

const wertVon = (feld: Shotwert) =>
	z
		.number()
		.refine((zahl) => istErlaubterWert(feld, zahl), `Diesen Wert gibt es für ${feld} nicht`)
		.optional();

export const korrekturSchema = z.object({
	ertrag: wertVon('ertrag'),
	laufzeit: wertVon('laufzeit'),
	sekundenDisplay: wertVon('sekundenDisplay'),
	mahlgrad: wertVon('mahlgrad')
});

export type Korrektur = z.infer<typeof korrekturSchema>;

export const KORRIGIERBARE = korrekturSchema.keyof().options;

export function shotwertePruefen(werte: Korrektur): Grenzverstoss[] {
	return KORRIGIERBARE.flatMap((feld) => {
		const wert = werte[feld];
		if (wert === undefined || istErlaubterWert(feld, wert)) return [];
		return [{ feld, wert, ...SHOTWERTE[feld] }];
	});
}

export function werteBerichtigen(shotId: string, korrektur: Korrektur): void {
	const bisheriger = shotVerlangen(shotId);
	const berichtigter = { ...bisheriger, ...gesetzte(korrektur) };
	const istAnders = (feld: Shotwert) => berichtigter[feld] !== bisheriger[feld];
	const istVonHand = istAnders('ertrag') || istAnders('laufzeit');
	const speichern = () => werteSpeichern(istVonHand ? 'hand' : bisheriger.werteVon, berichtigter);
	if (istVonHand || istAnders('mahlgrad')) vorschlagPruefen(bisheriger, speichern);
	else speichern();
}

function gesetzte(korrektur: Korrektur): Korrektur {
	return Object.fromEntries(Object.entries(korrektur).filter(([, wert]) => wert !== undefined));
}

function vorschlagPruefen(
	{ id, bohneId, keinShot, verunglueckt }: GespeicherterShot,
	speichern: () => void
): void {
	const packungId = offenePackung(bohneId);
	const vorschlag = packungId === null ? null : offenerOderRuhender(packungId);
	if (packungId === null || !vorschlag) return speichern();

	const kommtVonHier = vorschlag.shotId === id;
	const trugIhn = kommtVonHier || traegtVorschlag(packungId, vorschlag);
	speichern();
	const ruht = kommtVonHier && (keinShot || verunglueckt);
	if (ruht || (trugIhn && !traegtVorschlag(packungId, vorschlag))) {
		offenenBeenden(packungId, 'erledigt');
	}
}

function werteSpeichern(
	werteVon: GespeicherterShot['werteVon'],
	{ id, ertrag, laufzeit, sekundenDisplay, mahlgrad }: GespeicherterShot
): void {
	datenbank()
		.prepare(
			`UPDATE shot SET ertrag = @ertrag, laufzeit = @laufzeit, sekunden_display = @sekundenDisplay,
				mahlgrad = @mahlgrad, werte_von = @werteVon
			WHERE id = @id`
		)
		.run({ id, ertrag, laufzeit, sekundenDisplay, mahlgrad, werteVon });
}
