import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { Ablehnung, fellowErzeugen, type Tempo } from './fellow.ts';

export interface SimulierteFellow {
	adresse: string;
	anfragen: readonly { methode: string; pfad: string }[];
	amDisplayWechseln: (profilId: string) => void;
	beenden: () => Promise<void>;
}

export async function simulierteFellowStarten(einstellungen: {
	port: number;
	tempo: Tempo;
	uhr: () => number;
}): Promise<SimulierteFellow> {
	const fellow = fellowErzeugen(einstellungen);
	const anfragen: { methode: string; pfad: string }[] = [];

	async function beantworten(anfrage: IncomingMessage, antwort: ServerResponse): Promise<void> {
		const methode = anfrage.method ?? 'GET';
		const pfad = (anfrage.url ?? '/').replace(/\?.*/, '');
		anfragen.push({ methode, pfad });
		const token = anfrage.headers.authorization?.replace(/^Bearer /, '');
		const { status, inhalt } = await fellow
			.beantworten({ methode, pfad, token, inhalt: await jsonLesen(anfrage) })
			.catch((fehler: unknown) => {
				if (!(fehler instanceof Ablehnung)) throw fehler;
				const { status, gruende } = fehler;
				return { status, inhalt: { statusCode: status, message: gruende } };
			});
		antwort.writeHead(status, { 'Content-Type': 'application/json' });
		antwort.end(inhalt === undefined ? undefined : JSON.stringify(inhalt));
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
		beenden: () =>
			new Promise((beendet) => {
				server.close(() => beendet());
				server.closeAllConnections();
			})
	};
}

async function jsonLesen(anfrage: IncomingMessage): Promise<unknown> {
	const teile: Buffer[] = [];
	for await (const teil of anfrage) teile.push(teil);
	try {
		return JSON.parse(Buffer.concat(teile).toString());
	} catch {
		return undefined;
	}
}
