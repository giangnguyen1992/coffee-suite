import { once } from 'node:events';
import { connect, createServer } from 'node:net';
import { setTimeout as pause } from 'node:timers/promises';
import { z } from 'zod';

export const SPERRPORT = 4370;
const RECHNER = '127.0.0.1';
const GEDULD = 10_000;

const MESSUNG = z.object({ ordner: z.string(), port: z.number() });
type Messung = z.infer<typeof MESSUNG>;

export async function sperreNehmen(
	eigene: Messung,
	melden: (zeile: string) => void,
	sperrport = SPERRPORT
): Promise<void> {
	let frist = Date.now() + GEDULD;
	while (!(await sperrportBelegen(eigene, sperrport))) {
		const rest = frist - Date.now();
		if (rest <= 0) {
			throw new Error(`Port ${sperrport} ist belegt, aber dort meldet sich keine Messung`);
		}
		if (await andereAbwarten(melden, sperrport, rest)) frist = Date.now() + GEDULD;
		else await pause(100);
	}
}

async function sperrportBelegen(eigene: Messung, sperrport: number): Promise<boolean> {
	const server = createServer((wartender) => {
		wartender.unref().resume();
		wartender.on('error', () => wartender.destroy());
		wartender.write(JSON.stringify(eigene));
	});
	try {
		await once(server.listen(sperrport, RECHNER), 'listening');
	} catch (fehler) {
		if (fehler instanceof Error && 'code' in fehler && fehler.code === 'EADDRINUSE') return false;
		throw fehler;
	}
	server.unref();
	return true;
}

function andereAbwarten(
	melden: (zeile: string) => void,
	sperrport: number,
	hoechstens: number
): Promise<boolean> {
	return new Promise((fertig) => {
		let empfangen = '';
		let andere: Messung | undefined;
		const halter = connect({ host: RECHNER, port: sperrport }).setEncoding('utf8');
		const aufgeben = setTimeout(() => halter.destroy(), hoechstens);
		halter.on('data', (teil) => {
			if (andere) return;
			empfangen += String(teil);
			andere = messungLesen(empfangen);
			if (!andere) return;
			clearTimeout(aufgeben);
			melden(`Warte auf die Messung in ${andere.ordner} auf Port ${andere.port}`);
		});
		halter.on('error', () => halter.destroy());
		halter.on('close', () => {
			clearTimeout(aufgeben);
			fertig(andere !== undefined);
		});
	});
}

function messungLesen(text: string): Messung | undefined {
	try {
		return MESSUNG.safeParse(JSON.parse(text)).data;
	} catch {
		return undefined;
	}
}
