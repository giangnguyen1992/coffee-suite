import { defaultStackParser, makeNodeTransport, NodeClient, type StackFrame } from '@sentry/node';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { version } from '$app/env';
import { TAG } from '#lib/dauer.ts';
import { FEHLERLAENGE } from '#lib/fehlerlaenge.ts';
import { readSentryDsn } from '../environment';
import { sanitize } from './sanitize';

const MAX_CAUSES = 5;
const LAST_REPORT = 2_000;
const TIMESTAMP = /\d{4}-\d\d-\d\dT\d\d[:-]\d\d[:-]\d\d[.-]\d{3}Z/g;

type ErrorPart = { kind: string; text: string; stack: string };
type Context = { location?: string; method?: string };

const limited = z.string().max(FEHLERLAENGE);

export const browserErrorSchema = z.strictObject({
	kind: limited,
	text: limited,
	stack: limited,
	path: limited,
	version: limited
});

const lastSeen = new Map<string, number>();

let client: NodeClient | undefined;

export function startReporting(transport = makeNodeTransport): void {
	lastSeen.clear();
	const dsn = readSentryDsn();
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
		console.warn('SENTRY_DSN is missing, errors only appear in this log.');
	}
}

export function reportUncaught(): void {
	if (!client) return;
	process.on('uncaughtException', (error) => {
		logError(error);
		report(error);
		void Promise.resolve(client?.flush(LAST_REPORT)).finally(() => process.exit(1));
	});
}

export function reportOnce(error: unknown, context: Context, now: number): void {
	for (const [fingerprint, last] of lastSeen) {
		if (now - last >= TAG) lastSeen.delete(fingerprint);
	}
	const fingerprint = fingerprintOf(error, context);
	const isNew = !lastSeen.has(fingerprint);
	lastSeen.set(fingerprint, now);
	if (!isNew) return;
	logError(error);
	report(error, context);
}

function fingerprintOf(error: unknown, { location, method }: Context): string {
	const parts = withCauses(error)
		.map(sanitizePart)
		.map(({ kind, text }) => [kind, text.replace(TIMESTAMP, '')]);
	return JSON.stringify([location, method, parts]);
}

export function logError(error: unknown): void {
	const parts = withCauses(error)
		.map(sanitizePart)
		.map(({ kind, text, stack }) => {
			const callLines = stack.split('\n').filter((line) => /^\s+at /.test(line));
			return [`${kind}: ${text}`, ...callLines].join('\n');
		});
	console.error(parts.join('\nCause: '));
}

export function report(error: unknown, { location, method }: Context = {}): void {
	send({ parts: withCauses(error), side: 'server', version, location, method });
}

export function reportBrowserError(error: z.infer<typeof browserErrorSchema>): void {
	const { kind, text, stack, path } = error;
	const [location] = path.split(/[?#]/);
	send({ parts: [{ kind, text, stack }], side: 'browser', version: error.version, location });
}

function send(
	outgoing: { parts: ErrorPart[]; side: 'server' | 'browser'; version: string } & Context
): void {
	const { parts, side, location, method } = outgoing;
	client?.sendEvent({
		event_id: randomUUID().replaceAll('-', ''),
		timestamp: Date.now() / 1000,
		platform: side === 'server' ? 'node' : 'javascript',
		level: 'error',
		release: sanitize(outgoing.version),
		transaction: location && sanitize(location),
		tags: { seite: side, methode: method && sanitize(method) },
		exception: {
			values: parts
				.toReversed()
				.map(sanitizePart)
				.map(({ kind, text, stack }) => ({
					type: kind,
					value: text,
					stacktrace: { frames: framesFrom(stack) }
				}))
		}
	});
}

function sanitizePart({ kind, text, stack }: ErrorPart): ErrorPart {
	return { kind: sanitize(kind), text: sanitize(text), stack: sanitize(stack) };
}

function withCauses(error: unknown, depth = 1): ErrorPart[] {
	if (!(error instanceof Error)) return [{ kind: 'Error', text: String(error), stack: '' }];
	const part = { kind: error.name, text: error.message, stack: error.stack ?? '' };
	if (error.cause === undefined || depth === MAX_CAUSES) return [part];
	return [part, ...withCauses(error.cause, depth + 1)];
}

function framesFrom(stack: string): StackFrame[] {
	const fromChromium = defaultStackParser(stack);
	return fromChromium.length > 0 ? fromChromium : framesFromSafari(stack);
}

function framesFromSafari(stack: string): StackFrame[] {
	return stack
		.split('\n')
		.flatMap((line) => {
			const [, name, filename, lineno, colno] = /^(.*?)@(.+):(\d+):(\d+)$/.exec(line) ?? [];
			return filename
				? [{ function: name || '?', filename, lineno: Number(lineno), colno: Number(colno) }]
				: [];
		})
		.reverse();
}
