import { defaultStackParser, makeNodeTransport, NodeClient, type StackFrame } from '@sentry/node';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { version } from '$app/env';
import { TAG } from '#lib/dauer.ts';
import { FEHLERLAENGE } from '#lib/fehlerlaenge.ts';
import { sentryDsnLesen } from '../environment';
import { saeubern } from './saeubern';

const URSACHEN = 5;
const LETZTE_MELDUNG = 2_000;
const ZEITSTEMPEL = /\d{4}-\d\d-\d\dT\d\d[:-]\d\d[:-]\d\d[.-]\d{3}Z/g;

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

const zuletztAufgetreten = new Map<string, number>();

let client: NodeClient | undefined;

export function meldungenStarten(transport = makeNodeTransport): void {
	zuletztAufgetreten.clear();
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
		loggen(fehler);
		melden(fehler);
		void Promise.resolve(client?.flush(LETZTE_MELDUNG)).finally(() => process.exit(1));
	});
}

export function einmalMelden(fehler: unknown, herkunft: Herkunft, jetzt: number): void {
	for (const [kennung, zuletzt] of zuletztAufgetreten) {
		if (jetzt - zuletzt >= TAG) zuletztAufgetreten.delete(kennung);
	}
	const kennung = kennungVon(fehler, herkunft);
	const istNeu = !zuletztAufgetreten.has(kennung);
	zuletztAufgetreten.set(kennung, jetzt);
	if (!istNeu) return;
	loggen(fehler);
	melden(fehler, herkunft);
}

function kennungVon(fehler: unknown, { ort, methode }: Herkunft): string {
	const teile = mitUrsachen(fehler)
		.map(teilSaeubern)
		.map(({ art, text }) => [art, text.replace(ZEITSTEMPEL, '')]);
	return JSON.stringify([ort, methode, teile]);
}

export function loggen(fehler: unknown): void {
	const teile = mitUrsachen(fehler)
		.map(teilSaeubern)
		.map(({ art, text, stack }) => {
			const aufrufzeilen = stack.split('\n').filter((zeile) => /^\s+at /.test(zeile));
			return [`${art}: ${text}`, ...aufrufzeilen].join('\n');
		});
	console.error(teile.join('\nUrsache: '));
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
			values: teile
				.toReversed()
				.map(teilSaeubern)
				.map(({ art, text, stack }) => ({
					type: art,
					value: text,
					stacktrace: { frames: aufrufe(stack) }
				}))
		}
	});
}

function teilSaeubern({ art, text, stack }: Fehlerteil): Fehlerteil {
	return { art: saeubern(art), text: saeubern(text), stack: saeubern(stack) };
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
