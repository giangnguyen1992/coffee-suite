import { defaultStackParser, makeNodeTransport, NodeClient, type StackFrame } from '@sentry/node';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { version } from '$app/env';
import { FEHLERLAENGE } from '#lib/fehlerlaenge.ts';
import { sentryDsnLesen } from '../umgebung';
import { saeubern } from './saeubern';

const URSACHEN = 5;
const LETZTE_MELDUNG = 2_000;

type Fehlerteil = { art: string; text: string; stack: string };
type Herkunft = { ort?: string; methode?: string };

const begrenzt = z.string().max(FEHLERLAENGE);

export const browserfehlerSchema = z.strictObject({
	art: begrenzt,
	text: begrenzt,
	stack: begrenzt,
	pfad: begrenzt,
	version: begrenzt
});

let client: NodeClient | undefined;

export function meldungenStarten(transport = makeNodeTransport): void {
	const dsn = sentryDsnLesen();
	client = dsn
		? new NodeClient({
				dsn,
				transport,
				stackParser: defaultStackParser,
				integrations: [],
				sendClientReports: false,
				includeServerName: false,
				enableRuntimeChannelInjection: false
			})
		: undefined;
	if (!dsn && process.env.BOHNZO_ORT === 'server') {
		console.warn('SENTRY_DSN fehlt, Fehler stehen nur in diesem Log.');
	}
}

export function ungefangeneMelden(): void {
	if (!client) return;
	process.on('uncaughtException', (fehler) => {
		console.error(fehler);
		melden(fehler);
		void Promise.resolve(client?.flush(LETZTE_MELDUNG)).finally(() => process.exit(1));
	});
}

export function melden(fehler: unknown, { ort, methode }: Herkunft = {}): void {
	senden({ teile: mitUrsachen(fehler), seite: 'server', version, ort, methode });
}

export function browserfehlerMelden(fehler: z.infer<typeof browserfehlerSchema>): void {
	const { art, text, stack, pfad } = fehler;
	const [ort] = pfad.split(/[?#]/);
	senden({ teile: [{ art, text, stack }], seite: 'browser', version: fehler.version, ort });
}

function senden(
	meldung: { teile: Fehlerteil[]; seite: 'server' | 'browser'; version: string } & Herkunft
): void {
	const { teile, seite, ort, methode } = meldung;
	client?.sendEvent({
		event_id: randomUUID().replaceAll('-', ''),
		timestamp: Date.now() / 1000,
		platform: seite === 'server' ? 'node' : 'javascript',
		level: 'error',
		release: saeubern(meldung.version),
		transaction: ort && saeubern(ort),
		tags: { seite, methode: methode && saeubern(methode) },
		exception: {
			values: teile.toReversed().map(({ art, text, stack }) => ({
				type: saeubern(art),
				value: saeubern(text),
				stacktrace: { frames: aufrufe(saeubern(stack)) }
			}))
		}
	});
}

function mitUrsachen(fehler: unknown, tiefe = 1): Fehlerteil[] {
	if (!(fehler instanceof Error)) return [{ art: 'Error', text: String(fehler), stack: '' }];
	const teil = { art: fehler.name, text: fehler.message, stack: fehler.stack ?? '' };
	if (fehler.cause === undefined || tiefe === URSACHEN) return [teil];
	return [teil, ...mitUrsachen(fehler.cause, tiefe + 1)];
}

function aufrufe(stack: string): StackFrame[] {
	const ausChromium = defaultStackParser(stack);
	return ausChromium.length > 0 ? ausChromium : aufrufeAusSafari(stack);
}

function aufrufeAusSafari(stack: string): StackFrame[] {
	return stack
		.split('\n')
		.flatMap((zeile) => {
			const [, name, filename, lineno, colno] = /^(.*?)@(.+):(\d+):(\d+)$/.exec(zeile) ?? [];
			return filename
				? [{ function: name || '?', filename, lineno: Number(lineno), colno: Number(colno) }]
				: [];
		})
		.reverse();
}
