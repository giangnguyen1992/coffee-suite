import type { Page } from '@playwright/test';
import {
	bildabstaende,
	bildabstaendeNachTipp,
	bildabstaendeSolange,
	tippen,
	tippenBisEsWirkt
} from './tipp.ts';

export const VOLLES_REGAL = 'Volles Regal';
const NEUE_PACKUNG = 'Neue Packung';
const ALLTAG = 'Alltag';
const DUELLE = 'Duelle';
const ZEUGNISSE = 'Zeugnisse';
const LANGER_VERLAUF = 'Langer Verlauf';
const HUNDERT_BOHNEN = 'Hundert Bohnen';
export const STAENDE = [
	VOLLES_REGAL,
	NEUE_PACKUNG,
	ALLTAG,
	DUELLE,
	ZEUGNISSE,
	LANGER_VERLAUF,
	HUNDERT_BOHNEN
] as const;
export type Stand = (typeof STAENDE)[number];

export type Stelle = {
	gemessenAn: string;
	stand?: Stand;
	messen: (page: Page) => Promise<number>;
};

export type Grenzwert = {
	name: string;
	grenze: { hoechstens: number } | { mindestens: number };
	einheit: 's' | 'Bilder/s';
	stellen: [Stelle, ...Stelle[]];
};

export const DURCHGAENGE = 7;

const GIANG = '.mensch[data-kuerzel="G"]';
const BEGRUESSUNG = { selektor: 'h1', text: 'Was gibt’s, Giang?' };
const GETRAENK = '.getraenke button';
const MILCHGETRAENK = `${GETRAENK}:has-text("Milchgetränk")`;
const GEDRUECKT = { selektor: '.getraenke button[aria-pressed="true"]' };
const AUSWAHL = { selektor: 'dialog[open]', text: 'Such dir eine Figur aus, Giang' };
const FREIE_FIGUR = 'dialog button[aria-pressed="false"]:enabled';
const GEWAEHLTE_FIGUR = {
	selektor: 'dialog button[aria-pressed="true"] [data-stimmung="sieg"]'
};

const REZEPTE = '/rezepte?person=G';
const FIGURWAHL = '.figurwahl';
const VERSION = 'ol a';
const MAHLGRAD = 'dd button';
const MAHLGRADLINIE = { selektor: '.linie.diese' };
const GEOEFFNETE_VERSION = { selektor: 'h1 + p' };

const REGAL = '/bohnen';
const KARTE = '.vorn';
const DREHT_SICH = { gedreht: '.dreh' };
const FLUG = '.fliegt';

const ALBUM = '/bohnen/album';
const STICKER = '[id^="land-"] button';
const LAND = { selektor: 'dialog[open]' };

const WELTKARTE = '/bohnen/weltkarte';
const KARTENTUETE = 'button[data-land="MX"]';
const FLOSS = 'button[data-land="mittelamerika"]';
const SCHEIN = '.schein';
const STRAEUCHER_UND_SCHILDER = '.strauch :is(svg, .schild)';
const LANDTAFEL = { selektor: '[aria-labelledby="landtafel-titel"]' };
const FLUGZEIT = 900;
const HANDY = { width: 390, height: 844 };

const POSTKARTENPFEIL = '.postkarte .vor';
const POSTKARTE_DREHT_SICH = { gedreht: '.postkarte .dreh' };
const POSTKARTE_IM_FLUG = '.postkarte .fliegt';
const LEERER_PLATZ = '[id^="land-"] button.fehlt';

const VERLAUF = '/verlauf';
const EINTRAG = '.liste a';
const GEWAEHLTER_EINTRAG = { selektor: '.liste a:is([aria-current], :active)' };
const DETAILS = { selektor: 'article h2' };
const KURVEN = '.kurven input';
const ABGELESEN = { selektor: '.ablesung', text: 'g/s' };

const ABBILD = '.abbild';
const REGALLINK = 'a[href="/bohnen"]';
const UEBERGAENGE = [
	{ gemessenAn: 'Übergang vom Start zum Regal', von: '/', link: REGALLINK },
	{
		gemessenAn: 'Übergang vom Regal zur Weltkarte',
		von: REGAL,
		link: 'a[href="/bohnen/weltkarte"]'
	},
	{ gemessenAn: 'Übergang von der Weltkarte zum Regal', von: WELTKARTE, link: REGALLINK },
	{
		gemessenAn: 'Übergang vom Verlauf zu einem Shot',
		stand: ALLTAG,
		von: VERLAUF,
		link: EINTRAG
	}
] as const;

const DUELL = '/?person=G&shot=kiruna-G-milchgetraenk-20';
const DER_NEUE = '.gegner.besser';
const GEWAEHLTE_TASSE = { selektor: `${DER_NEUE}[aria-pressed="true"]` };
const KRONENFLUG = 680;

const GESCHMACKSKARTE = '.geschmackskarte';
const GIANG_AUF_DER_BANK = '[data-platz="bank G"]';
const HELENA_AUF_DER_KARTE = '[data-platz="karte H"]';
const IMMER_WIEDER = '.stufe.immer-wieder';
const GIANG_AUF_DER_TREPPE = '[data-platz="treppe G"]';
const KRONE_IM_FLUG = '.krone.fliegt';
const GIANG_AUF_DER_KARTE = { selektor: '[data-platz="karte G"]' };

const MEIN_GESCHMACK = '/geschmack?person=G';
const GRUPPE = '.legende button';
const HERVORGEHOBEN = { selektor: '.punkt.blass' };
const TROPFEN = '.ecke.faellt';

const SHOT = 'dialog[open]';
const PUNKT_DES_GEISTS = `${SHOT} .punkt`;
const MEHR_GRAMM = `${SHOT} .regler > div:first-child button:last-child`;
const EIN_GRAMM_MEHR = { selektor: `${SHOT} .regler p`, text: '37' };

export const GRENZWERTE: Grenzwert[] = [
	{
		name: 'Start',
		grenze: { hoechstens: 2.5 },
		einheit: 's',
		stellen: [
			{
				gemessenAn: 'Aufruf, bis ein Tipp auf Giangs Figur „Was gibt’s, Giang?“ zeigt',
				messen: startBisZurBegruessung
			},
			{
				gemessenAn: 'Aufruf nach 500 Shots, bis ein Tipp auf Giangs Figur wirkt',
				stand: LANGER_VERLAUF,
				messen: startBisZurBegruessung
			},
			{
				gemessenAn: 'Aufruf des Regals, bis ein Tipp eine Karte umdreht',
				messen: (page) => startBisZumUmdrehen(page, REGAL)
			},
			{
				gemessenAn: 'Aufruf der Bohnenkarte, bis ein Tipp den Flug abbricht und sie umdreht',
				messen: async (page) => startBisZumUmdrehen(page, await kartenadresse(page))
			},
			{
				gemessenAn: 'Aufruf des Albums, bis ein Tipp ein Land öffnet',
				async messen(page) {
					const aufruf = Date.now();
					await page.goto(ALBUM, { waitUntil: 'commit' });
					const gezeigt = await tippenBisEsWirkt(page, STICKER, LAND, LAND.selektor);
					return (gezeigt - aufruf) / 1000;
				}
			},
			{
				gemessenAn: 'Aufruf der Weltkarte, bis ein Tipp ein Land öffnet',
				async messen(page) {
					const aufruf = Date.now();
					await page.goto(WELTKARTE, { waitUntil: 'commit' });
					const { selektor } = LANDTAFEL;
					const gezeigt = await tippenBisEsWirkt(page, KARTENTUETE, LANDTAFEL, selektor);
					return (gezeigt - aufruf) / 1000;
				}
			},
			{
				gemessenAn: 'Aufruf des Verlaufs, bis ein Tipp Details öffnet',
				stand: ALLTAG,
				async messen(page) {
					const aufruf = Date.now();
					await page.goto(VERLAUF, { waitUntil: 'commit' });
					const gezeigt = await tippenBisEsWirkt(page, EINTRAG, DETAILS, DETAILS.selektor);
					return (gezeigt - aufruf) / 1000;
				}
			},
			{
				gemessenAn: 'Aufruf der Rezeptseite, bis ein Tipp eine Version öffnet',
				stand: ALLTAG,
				async messen(page) {
					const aufruf = Date.now();
					await page.goto(REZEPTE, { waitUntil: 'commit' });
					const { selektor } = GEOEFFNETE_VERSION;
					const gezeigt = await tippenBisEsWirkt(page, VERSION, GEOEFFNETE_VERSION, selektor);
					return (gezeigt - aufruf) / 1000;
				}
			},
			{
				gemessenAn: 'Aufruf des Zeugnisses, bis ein Tipp eine Figur versetzt',
				stand: ZEUGNISSE,
				async messen(page) {
					const adresse = await leereZeugnisadresse(page);
					const aufruf = Date.now();
					await page.goto(adresse, { waitUntil: 'commit' });
					const { selektor } = GIANG_AUF_DER_KARTE;
					const gezeigt = await tippenBisEsWirkt(
						page,
						GESCHMACKSKARTE,
						GIANG_AUF_DER_KARTE,
						selektor
					);
					return (gezeigt - aufruf) / 1000;
				}
			},
			{
				gemessenAn: 'Aufruf von „Mein Geschmack“, bis ein Tipp in der Legende hervorhebt',
				stand: HUNDERT_BOHNEN,
				async messen(page) {
					const aufruf = Date.now();
					await page.goto(MEIN_GESCHMACK, { waitUntil: 'commit' });
					const { selektor } = HERVORGEHOBEN;
					const gezeigt = await tippenBisEsWirkt(page, GRUPPE, HERVORGEHOBEN, selektor);
					return (gezeigt - aufruf) / 1000;
				}
			}
		]
	},
	{
		name: 'Tipp bis zur ersten sichtbaren Reaktion',
		grenze: { hoechstens: 0.2 },
		einheit: 's',
		stellen: [
			{
				gemessenAn: 'Giangs Figur auf dem Start',
				messen: figurAntippen
			},
			{
				gemessenAn: 'Giangs Figur nach 500 Shots',
				stand: LANGER_VERLAUF,
				messen: figurAntippen
			},
			{
				gemessenAn: 'ein Getränk, bis es gedrückt ist',
				messen: (page) => getraenkAntippen(page, GETRAENK)
			},
			{
				gemessenAn: 'das Milchgetränk nach 500 Shots, bis es gedrückt ist',
				stand: LANGER_VERLAUF,
				messen: (page) => getraenkAntippen(page, MILCHGETRAENK)
			},
			{
				gemessenAn: '„Figur ändern“',
				async messen(page) {
					await page.goto(REZEPTE, { waitUntil: 'networkidle' });
					return dauer(await tippen(page, FIGURWAHL, AUSWAHL));
				}
			},
			{
				gemessenAn: 'eine Figur in der Auswahl',
				async messen(page) {
					await page.goto(REZEPTE, { waitUntil: 'networkidle' });
					await tippen(page, FIGURWAHL, AUSWAHL);
					return dauer(await tippen(page, FREIE_FIGUR, GEWAEHLTE_FIGUR));
				}
			},
			{
				gemessenAn: 'eine Karte im Regal, bis sie sich dreht',
				async messen(page) {
					await page.goto(REGAL, { waitUntil: 'networkidle' });
					return dauer(await tippen(page, KARTE, DREHT_SICH));
				}
			},
			{
				gemessenAn: 'die Bohnenkarte auf ihrer Seite, bis sie sich dreht',
				async messen(page) {
					await gelandeteKarteOeffnen(page);
					return dauer(await tippen(page, KARTE, DREHT_SICH));
				}
			},
			{
				gemessenAn: 'ein Sticker im Album, bis sein Land offen ist',
				async messen(page) {
					await page.goto(ALBUM, { waitUntil: 'networkidle' });
					return dauer(await tippen(page, STICKER, LAND));
				}
			},
			{
				gemessenAn: 'eine Tüte auf der Weltkarte, bis die Tafel ihres Landes offen ist',
				async messen(page) {
					await page.goto(WELTKARTE, { waitUntil: 'networkidle' });
					return dauer(await tippen(page, KARTENTUETE, LANDTAFEL));
				}
			},
			{
				gemessenAn: 'eine Tüte auf der Weltkarte am Handy, bis die Tafel ihres Landes offen ist',
				async messen(page) {
					await page.setViewportSize(HANDY);
					await page.goto(WELTKARTE, { waitUntil: 'networkidle' });
					return dauer(await tippen(page, KARTENTUETE, LANDTAFEL));
				}
			},
			{
				gemessenAn: 'ein leerer Platz im Album, bis sein Land offen ist',
				async messen(page) {
					await page.goto(ALBUM, { waitUntil: 'networkidle' });
					return dauer(await tippen(page, LEERER_PLATZ, LAND));
				}
			},
			{
				gemessenAn: 'der Pfeil der Postkarte auf der Weltkarte, bis sie sich dreht',
				async messen(page) {
					await postkarteFliegtHerein(page);
					return dauer(await tippen(page, POSTKARTENPFEIL, POSTKARTE_DREHT_SICH));
				}
			},
			{
				gemessenAn: '„+“ auf der Tafel nach dem Shot',
				stand: NEUE_PACKUNG,
				async messen(page) {
					await shotAbspielen(page, 'Zehnmal so schnell');
					return dauer(await tippen(page, MEHR_GRAMM, EIN_GRAMM_MEHR));
				}
			},
			{
				gemessenAn: 'ein Eintrag im Verlauf, bis er hervorgehoben ist',
				stand: ALLTAG,
				async messen(page) {
					await page.goto(VERLAUF, { waitUntil: 'networkidle' });
					return dauer(await tippen(page, EINTRAG, GEWAEHLTER_EINTRAG));
				}
			},
			{
				gemessenAn: 'eine Version auf der Rezeptseite, bis sie offen ist',
				stand: ALLTAG,
				async messen(page) {
					await page.goto(REZEPTE, { waitUntil: 'networkidle' });
					return dauer(await tippen(page, VERSION, GEOEFFNETE_VERSION));
				}
			},
			{
				gemessenAn: 'der Mahlgrad auf der Rezeptseite, bis die Linie dieser Packung gezeichnet ist',
				stand: NEUE_PACKUNG,
				async messen(page) {
					await page.goto(REZEPTE, { waitUntil: 'networkidle' });
					return dauer(await tippen(page, MAHLGRAD, MAHLGRADLINIE));
				}
			},
			{
				gemessenAn: 'die Kurven eines Shots, bis der Wert abgelesen ist',
				stand: ALLTAG,
				async messen(page) {
					await page.goto(VERLAUF, { waitUntil: 'networkidle' });
					await tippen(page, EINTRAG, DETAILS);
					return dauer(await tippen(page, KURVEN, ABGELESEN));
				}
			},
			{
				gemessenAn: '„Der Neue“ im Duell, bis seine Tasse gewählt ist',
				stand: DUELLE,
				async messen(page) {
					await duellMitKroneBeimAlten(page);
					return dauer(await tippen(page, DER_NEUE, GEWAEHLTE_TASSE));
				}
			},
			{
				gemessenAn: 'die Geschmackskarte im Zeugnis, bis die Figur darauf steht',
				stand: ZEUGNISSE,
				async messen(page) {
					await page.goto(await leereZeugnisadresse(page), { waitUntil: 'networkidle' });
					return dauer(await tippen(page, GESCHMACKSKARTE, GIANG_AUF_DER_KARTE));
				}
			},
			{
				gemessenAn: 'eine Gruppe in der Legende, bis sie auf der Karte hervorgehoben ist',
				stand: HUNDERT_BOHNEN,
				async messen(page) {
					await tropfenFaellt(page);
					return dauer(await tippen(page, GRUPPE, HERVORGEHOBEN));
				}
			}
		]
	},
	{
		name: 'Bilder pro Sekunde',
		grenze: { mindestens: 55 },
		einheit: 'Bilder/s',
		stellen: [
			{
				gemessenAn: 'laufender Shot mit Geist, gezählt nur Bilder, in denen der Berg wächst',
				stand: NEUE_PACKUNG,
				async messen(page) {
					await shotAbspielen(page, 'Echtes Tempo');
					await page.locator(PUNKT_DES_GEISTS).waitFor({ state: 'attached' });
					await page.waitForTimeout(1000);
					const waehrend = () => page.waitForTimeout(6000);
					return bilderProSekunde(await bildabstaende(page, waehrend, PUNKT_DES_GEISTS));
				}
			},
			{
				gemessenAn: 'Gleiten einer Figur vom Start zu ihren Getränken',
				messen: async (page) => bilderProSekunde(await gleiten(page))
			},
			{
				gemessenAn: 'Umdrehen einer Karte im vollen Regal',
				messen: async (page) => bilderProSekunde(await umdrehenImRegal(page))
			},
			{
				gemessenAn: 'Ankunft der Bohnenkarte',
				messen: async (page) => bilderProSekunde(await ankunft(page))
			},
			{
				gemessenAn: 'Hineinfliegen in ein Land der Weltkarte',
				messen: async (page) => bilderProSekunde(await hineinfliegen(page, KARTENTUETE))
			},
			{
				gemessenAn: 'Hineinfliegen in ein Land der Weltkarte am Handy',
				messen: async (page) => bilderProSekunde(await hineinfliegenAmHandy(page))
			},
			{
				gemessenAn: 'Hineinfliegen in eine Großregion der Weltkarte',
				messen: async (page) => bilderProSekunde(await hineinfliegen(page, FLOSS))
			},
			{
				gemessenAn: 'Aufleuchten der Kaffeeländer einer Großregion auf der Weltkarte',
				messen: async (page) => bilderProSekunde(await aufleuchten(page))
			},
			{
				gemessenAn: 'Aufploppen der Sträucher und Schilder in einem Land der Weltkarte',
				messen: async (page) => bilderProSekunde(await aufploppen(page))
			},
			{
				gemessenAn: 'Verschieben der Weltkarte',
				messen: async (page) => bilderProSekunde(await verschieben(page))
			},
			{
				gemessenAn: 'Hereinfliegen der Postkarte',
				messen: async (page) => bilderProSekunde(await postkarteFliegtHerein(page))
			},
			{
				gemessenAn: 'Umdrehen der Postkarte bis zur Seite mit dem Netz',
				messen: async (page) => bilderProSekunde(await postkarteUmdrehen(page))
			},
			{
				gemessenAn: 'Flug der Krone zum Neuen',
				stand: DUELLE,
				messen: async (page) => bilderProSekunde(await kroneFliegt(page))
			},
			{
				gemessenAn: 'Ziehen einer Figur im Zeugnis',
				stand: ZEUGNISSE,
				messen: async (page) => bilderProSekunde(await figurZiehen(page))
			},
			{
				gemessenAn: 'Wurf der Krone am Ende des Zeugnisses',
				stand: ZEUGNISSE,
				messen: async (page) => bilderProSekunde(await kroneAufwerfen(page))
			},
			{
				gemessenAn: 'Tropfen der Lieblingsecke',
				stand: HUNDERT_BOHNEN,
				messen: async (page) => bilderProSekunde(await tropfenFaellt(page))
			},
			...UEBERGAENGE.map(({ von, link, ...stelle }) => ({
				...stelle,
				messen: async (page: Page) => bilderProSekunde((await uebergang(page, von, link)).solangeDa)
			}))
		]
	},
	{
		name: 'Ruckler',
		grenze: { hoechstens: 0.2 },
		einheit: 's',
		stellen: [
			{
				gemessenAn: 'Öffnen der Figurenauswahl',
				async messen(page) {
					await page.goto(REZEPTE, { waitUntil: 'networkidle' });
					const abstaende = await bildabstaende(page, async () => {
						await tippen(page, FIGURWAHL, AUSWAHL);
						await page.waitForTimeout(500);
					});
					return groessterRuckler(abstaende);
				}
			},
			{
				gemessenAn: 'Gleiten einer Figur vom Start zu ihren Getränken',
				messen: async (page) => groessterRuckler(await gleiten(page))
			},
			{
				gemessenAn: 'Umdrehen einer Karte im vollen Regal',
				messen: async (page) => groessterRuckler(await umdrehenImRegal(page))
			},
			{
				gemessenAn: 'Ankunft der Bohnenkarte',
				messen: async (page) => groessterRuckler(await ankunft(page))
			},
			{
				gemessenAn: 'Öffnen eines Landes im Album',
				async messen(page) {
					await page.goto(ALBUM, { waitUntil: 'networkidle' });
					const abstaende = await bildabstaende(page, async () => {
						await tippen(page, STICKER, LAND);
						await page.waitForTimeout(500);
					});
					return groessterRuckler(abstaende);
				}
			},
			{
				gemessenAn: 'Öffnen des Albums, während ein neues Land aufklatscht',
				messen: async (page) => groessterRuckler(await neuesLand(page, 'Album', ALBUM))
			},
			{
				gemessenAn: 'Hineinfliegen in ein Land der Weltkarte',
				messen: async (page) => groessterRuckler(await hineinfliegen(page, KARTENTUETE))
			},
			{
				gemessenAn: 'Hineinfliegen in ein Land der Weltkarte am Handy',
				messen: async (page) => groessterRuckler(await hineinfliegenAmHandy(page))
			},
			{
				gemessenAn: 'Hineinfliegen in eine Großregion der Weltkarte',
				messen: async (page) => groessterRuckler(await hineinfliegen(page, FLOSS))
			},
			{
				gemessenAn: 'Aufleuchten der Kaffeeländer einer Großregion auf der Weltkarte',
				messen: async (page) => groessterRuckler(await aufleuchten(page))
			},
			{
				gemessenAn: 'Aufploppen der Sträucher und Schilder in einem Land der Weltkarte',
				messen: async (page) => groessterRuckler(await aufploppen(page))
			},
			{
				gemessenAn: 'Verschieben der Weltkarte',
				messen: async (page) => groessterRuckler(await verschieben(page))
			},
			{
				gemessenAn: 'Hereinfliegen der Postkarte',
				messen: async (page) => groessterRuckler(await postkarteFliegtHerein(page))
			},
			{
				gemessenAn: 'Umdrehen der Postkarte bis zur Seite mit dem Netz',
				messen: async (page) => groessterRuckler(await postkarteUmdrehen(page))
			},
			{
				gemessenAn: 'Öffnen der Weltkarte, während ein neues Land landet',
				messen: async (page) => groessterRuckler(await neuesLand(page, 'Weltkarte', WELTKARTE))
			},
			{
				gemessenAn: 'Flug der Krone zum Neuen',
				stand: DUELLE,
				messen: async (page) => groessterRuckler(await kroneFliegt(page))
			},
			{
				gemessenAn: 'Ziehen einer Figur im Zeugnis',
				stand: ZEUGNISSE,
				messen: async (page) => groessterRuckler(await figurZiehen(page))
			},
			{
				gemessenAn: 'Wurf der Krone am Ende des Zeugnisses',
				stand: ZEUGNISSE,
				messen: async (page) => groessterRuckler(await kroneAufwerfen(page))
			},
			{
				gemessenAn: 'Tropfen der Lieblingsecke',
				stand: HUNDERT_BOHNEN,
				messen: async (page) => groessterRuckler(await tropfenFaellt(page))
			},
			...UEBERGAENGE.map(({ von, link, ...stelle }) => ({
				...stelle,
				messen: async (page: Page) => groessterRuckler((await uebergang(page, von, link)).seitTipp)
			}))
		]
	}
];

function dauer({ getippt, gezeigt }: { getippt: number; gezeigt: number }) {
	return (gezeigt - getippt) / 1000;
}

async function startBisZurBegruessung(page: Page) {
	const aufruf = Date.now();
	await page.goto('/', { waitUntil: 'commit' });
	const { gezeigt } = await tippen(page, GIANG, BEGRUESSUNG);
	return (gezeigt - aufruf) / 1000;
}

async function figurAntippen(page: Page) {
	await page.goto('/', { waitUntil: 'networkidle' });
	return dauer(await tippen(page, GIANG, BEGRUESSUNG));
}

async function getraenkAntippen(page: Page, getraenk: string) {
	await page.goto('/?person=G', { waitUntil: 'networkidle' });
	return dauer(await tippen(page, getraenk, GEDRUECKT));
}

async function shotAbspielen(page: Page, tempo: 'Echtes Tempo' | 'Zehnmal so schnell') {
	await page.goto('/?person=G&getraenk=milchgetraenk', { waitUntil: 'networkidle' });
	const istAktiv = page.getByRole('heading', { name: 'G Milchgetraenk ist aktiv' });
	if (!(await istAktiv.isVisible())) {
		await page.getByRole('button', { name: 'Milchgetränk' }).click();
		await istAktiv.waitFor();
	}
	await page.goto('/testpult', { waitUntil: 'networkidle' });
	await page.getByLabel('Kurve').selectOption('tasse-nur-1-s-ruhig-dann-shot');
	await page.getByText(tempo).click();
	await page.getByRole('button', { name: 'Abspielen' }).click();
	await page.evaluate(() => document.querySelector<HTMLElement>('.ergebnis a')?.click());
	await page.waitForURL('/');
}

async function startBisZumUmdrehen(page: Page, adresse: string) {
	const aufruf = Date.now();
	await page.goto(adresse, { waitUntil: 'commit' });
	const gezeigt = await tippenBisEsWirkt(page, `${FLUG}, ${KARTE}`, DREHT_SICH, '.umgedreht');
	return (gezeigt - aufruf) / 1000;
}

async function kartenadresse(page: Page) {
	const regal = await (await page.request.get(REGAL)).text();
	const [, id] = /id="bohne-(\d+)"/.exec(regal) ?? [];
	if (!id) throw new Error('Im Regal steht keine Bohne');
	return `${REGAL}/${id}`;
}

async function gelandeteKarteOeffnen(page: Page) {
	await page.goto(await kartenadresse(page), { waitUntil: 'networkidle' });
	await page.locator(FLUG).waitFor({ state: 'detached' });
}

async function gleiten(page: Page) {
	await page.goto('/', { waitUntil: 'networkidle' });
	return bildabstaende(page, async () => {
		await tippen(page, GIANG, BEGRUESSUNG);
		await page.waitForTimeout(500);
	});
}

async function umdrehenImRegal(page: Page) {
	await page.goto(REGAL, { waitUntil: 'networkidle' });
	return bildabstaende(page, async () => {
		await tippen(page, KARTE, DREHT_SICH);
		await page.waitForTimeout(600);
	});
}

async function ankunft(page: Page) {
	const adresse = await kartenadresse(page);
	return bildabstaendeSolange(page, FLUG, () => page.goto(adresse, { waitUntil: 'commit' }));
}

async function hineinfliegen(page: Page, tuete: string) {
	await page.goto(WELTKARTE, { waitUntil: 'networkidle' });
	return bildabstaende(page, async () => {
		await tippen(page, tuete, LANDTAFEL);
		await page.waitForTimeout(FLUGZEIT);
	});
}

async function hineinfliegenAmHandy(page: Page) {
	await page.setViewportSize(HANDY);
	return hineinfliegen(page, KARTENTUETE);
}

async function aufleuchten(page: Page) {
	return hineinfliegenUndBewegen(page, FLOSS, SCHEIN);
}

async function aufploppen(page: Page) {
	return hineinfliegenUndBewegen(page, KARTENTUETE, STRAEUCHER_UND_SCHILDER);
}

async function hineinfliegenUndBewegen(page: Page, tuete: string, bewegte: string) {
	await page.goto(WELTKARTE, { waitUntil: 'networkidle' });
	await tippen(page, tuete, LANDTAFEL);
	await bewegungAbwarten(page, bewegte, 'running');
	return bildabstaende(page, () => bewegungAbwarten(page, bewegte, 'finished'));
}

async function bewegungAbwarten(page: Page, bewegte: string, zustand: AnimationPlayState) {
	await page.waitForFunction(
		([selektor, zustand]) => {
			const elemente = [...document.querySelectorAll(selektor)];
			const laufende = elemente.flatMap((element) => element.getAnimations());
			if (zustand === 'finished') return elemente.length > 0 && laufende.length === 0;
			return laufende.some(({ playState }) => playState === zustand);
		},
		[bewegte, zustand] as const
	);
}

async function verschieben(page: Page) {
	await page.goto(WELTKARTE, { waitUntil: 'networkidle' });
	return bildabstaende(page, async () => {
		await page.mouse.move(900, 500);
		await page.mouse.down();
		await page.mouse.move(300, 350, { steps: 60 });
		await page.mouse.up();
	});
}

async function postkarteFliegtHerein(page: Page) {
	await page.goto(WELTKARTE, { waitUntil: 'networkidle' });
	return bildabstaendeSolange(page, POSTKARTE_IM_FLUG, () => tippen(page, KARTENTUETE, LANDTAFEL));
}

async function postkarteUmdrehen(page: Page) {
	await postkarteFliegtHerein(page);
	return bildabstaende(page, async () => {
		for (const seite of ['Arabica und Robusta', 'So schmeckt’s']) {
			await tippen(page, POSTKARTENPFEIL, POSTKARTE_DREHT_SICH);
			await page.locator('.postkarte [aria-live]', { hasText: seite }).waitFor();
			await page.waitForTimeout(700);
		}
	});
}

async function neuesLand(page: Page, ansicht: string, adresse: string) {
	await page.goto(REGAL, { waitUntil: 'networkidle' });
	await page.evaluate(
		(schluessel) => {
			const ohneGuatemala = localStorage.getItem(schluessel)?.replace('"GT",', '');
			localStorage.setItem(schluessel, ohneGuatemala ?? '');
		},
		`bohnzo:gesehen:${adresse.slice(REGAL.length + 1)}`
	);
	const moment = page.locator(':is(#land-GT, button[data-land="GT"]).laeuft');
	return bildabstaende(page, async () => {
		await page.getByRole('link', { name: ansicht }).tap();
		await moment.waitFor();
		await moment.waitFor({ state: 'detached' });
	});
}

async function duellMitKroneBeimAlten(page: Page) {
	await page.goto(DUELL, { waitUntil: 'networkidle' });
	const aendern = page.getByRole('button', { name: 'Antwort ändern' });
	if (await aendern.isVisible()) await aendern.tap();
	await page.getByRole('button', { name: 'Dein Bester bisher' }).tap();
	await aendern.tap();
	await page.locator(DER_NEUE).waitFor();
	await page.waitForTimeout(500);
}

async function kroneFliegt(page: Page) {
	await duellMitKroneBeimAlten(page);
	return bildabstaende(page, async () => {
		await tippen(page, DER_NEUE, GEWAEHLTE_TASSE);
		await page.waitForTimeout(KRONENFLUG);
	});
}

async function leereZeugnisadresse(page: Page) {
	await page.goto('/testpult', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: ZEUGNISSE }).click();
	await page.getByText(`„${ZEUGNISSE}“ ist geladen.`).waitFor();
	const start = await (await page.request.get('/')).text();
	const [adresse] = /\/zeugnis\/\d+\?person=G/.exec(start) ?? [];
	if (!adresse) throw new Error('An Giangs Figur wartet kein Zeugnis');
	return adresse;
}

async function figurZiehen(page: Page) {
	await page.goto(await leereZeugnisadresse(page), { waitUntil: 'networkidle' });
	const figur = await page.locator(GIANG_AUF_DER_BANK).boundingBox();
	const karte = await page.locator(GESCHMACKSKARTE).boundingBox();
	if (!figur || !karte) throw new Error('Das Zeugnis ist nicht zu sehen');
	return bildabstaende(page, async () => {
		await page.mouse.move(figur.x + figur.width / 2, figur.y + figur.height / 2);
		await page.mouse.down();
		await page.mouse.move(karte.x + karte.width * 0.2, karte.y + 80, { steps: 60 });
		await page.mouse.up();
		await page.locator(GIANG_AUF_DER_KARTE.selektor).waitFor();
	});
}

async function kroneAufwerfen(page: Page) {
	await page.goto(await leereZeugnisadresse(page), { waitUntil: 'networkidle' });
	const linksOben = { position: { x: 40, y: 40 } };
	const karte = page.locator(GESCHMACKSKARTE);
	const stufe = page.locator(IMMER_WIEDER);
	await karte.tap();
	await page.locator(GIANG_AUF_DER_KARTE.selektor).waitFor();
	await karte.tap(linksOben);
	await page.locator(HELENA_AUF_DER_KARTE).waitFor();
	await stufe.tap(linksOben);
	await page.locator(GIANG_AUF_DER_TREPPE).waitFor();
	return bildabstaendeSolange(page, KRONE_IM_FLUG, () => stufe.tap(linksOben));
}

async function tropfenFaellt(page: Page) {
	return bildabstaendeSolange(page, TROPFEN, () =>
		page.goto(MEIN_GESCHMACK, { waitUntil: 'commit' })
	);
}

async function uebergang(page: Page, von: string, link: string) {
	await page.goto(von, { waitUntil: 'networkidle' });
	return bildabstaendeNachTipp(page, link, ABBILD);
}

function bilderProSekunde(abstaende: number[]) {
	return (abstaende.length * 1000) / abstaende.reduce((summe, abstand) => summe + abstand, 0);
}

function groessterRuckler(abstaende: number[]) {
	return Math.max(...abstaende) / 1000;
}
