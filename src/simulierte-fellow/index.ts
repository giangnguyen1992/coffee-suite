import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { Ablehnung, fellowErzeugen, type Antwort, type Tempo } from './fellow.ts';
import { steuerungsbefehlSchema, type Steuerungsbefehl } from './steuerung.ts';

export interface Angekommen {
	methode: string;
	pfad: string;
}

export interface Stoerung {
	wirkt: boolean;
	antwort: 'abreissen' | 'haengen' | Antwort;
}

export interface SimulierteFellow {
	adresse: string;
	anfragen: readonly Angekommen[];
	amDisplayWechseln: (profilId: string) => void;
	steuern: (befehl: Steuerungsbefehl) => void;
	stoeren: (stoerungFuer: (anfrage: Angekommen) => Stoerung | undefined) => void;
	beenden: () => Promise<void>;
}

export async function simulierteFellowStarten(einstellungen: {
	port: number;
	tempo: Tempo;
	uhr: () => number;
}): Promise<SimulierteFellow> {
	const fellow = fellowErzeugen(einstellungen);
	const anfragen: Angekommen[] = [];
	const wartende = new Set<ServerResponse>();
	let stoerungFuer: (anfrage: Angekommen) => Stoerung | undefined = () => undefined;

	function steuern(befehl: Steuerungsbefehl): void {
		fellow.steuern(befehl);
		if (fellow.steuerungsstand().schalter['nicht-erreichbar']) return;
		for (const antwort of wartende) antwort.destroy();
		wartende.clear();
	}

	async function steuerungBeantworten(methode: string, inhalt: unknown): Promise<Antwort> {
		if (methode === 'POST') {
			const befehl = steuerungsbefehlSchema.safeParse(inhalt);
			if (!befehl.success) throw new Ablehnung(400, [befehl.error.message]);
			steuern(befehl.data);
		}
		return { status: 200, inhalt: fellow.steuerungsstand() };
	}

	async function beantworten(anfrage: IncomingMessage, antwort: ServerResponse): Promise<void> {
		const methode = anfrage.method ?? 'GET';
		const pfad = (anfrage.url ?? '/').replace(/\?.*/, '');
		if (pfad === '/steuerung') {
			const inhalt = await jsonLesen(anfrage);
			return senden(antwort, await ablehnungZeigen(steuerungBeantworten(methode, inhalt)));
		}
		const angekommen = { methode, pfad };
		anfragen.push(angekommen);
		const stoerung = stoerungFuer(angekommen);
		const token = anfrage.headers.authorization?.replace(/^Bearer /, '');
		const inhalt = await jsonLesen(anfrage);
		if (fellow.steuerungsstand().schalter['nicht-erreichbar']) {
			wartende.add(antwort);
			return;
		}
		const wirkung =
			stoerung?.wirkt === false
				? undefined
				: await ablehnungZeigen(fellow.beantworten({ methode, pfad, token, inhalt }));
		const ausgang = stoerung?.antwort ?? wirkung;
		if (ausgang === undefined || ausgang === 'haengen') return;
		if (ausgang === 'abreissen') antwort.destroy();
		else senden(antwort, ausgang);
	}

	const server = createServer((anfrage, antwort) => {
		beantworten(anfrage, antwort).catch((fehler: unknown) => {
			console.error(fehler);
			antwort.destroy();
		});
	});
	await new Promise<void>((bereit, belegt) => {
		server.once('error', belegt);
		server.listen(einstellungen.port, '127.0.0.1', bereit);
	});
	const ort = server.address();
	if (ort === null || typeof ort === 'string') throw new Error('Die Fellow hat keinen Port');

	return {
		adresse: `http://127.0.0.1:${ort.port}`,
		anfragen,
		amDisplayWechseln: fellow.amDisplayWechseln,
		steuern,
		stoeren: (neue) => {
			stoerungFuer = neue;
		},
		beenden: () =>
			new Promise((beendet) => {
				server.close(() => beendet());
				server.closeAllConnections();
			})
	};
}

function senden(antwort: ServerResponse, { status, inhalt }: Antwort): void {
	antwort.writeHead(status, { 'Content-Type': 'application/json', Connection: 'close' });
	antwort.end(inhalt === undefined ? undefined : JSON.stringify(inhalt));
}

function ablehnungZeigen(antwort: Promise<Antwort>): Promise<Antwort> {
	return antwort.catch((fehler: unknown) => {
		if (!(fehler instanceof Ablehnung)) throw fehler;
		const { status, gruende } = fehler;
		return { status, inhalt: { statusCode: status, message: gruende } };
	});
}

async function jsonLesen(anfrage: IncomingMessage): Promise<unknown> {
	const teile: Buffer[] = [];
	for await (const teil of anfrage) teile.push(teil);
	if (!/^application\/json\b/i.test(anfrage.headers['content-type'] ?? '')) return undefined;
	try {
		return JSON.parse(Buffer.concat(teile).toString());
	} catch {
		return undefined;
	}
}
