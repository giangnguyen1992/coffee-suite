import { redirect } from '@sveltejs/kit';
import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import { dev } from '$app/env';
import { datenbankStarten, naechtlicheKopienPlanen } from '#lib/server/datenbank/index.ts';
import { einmalMelden, meldungenStarten, ungefangeneMelden } from '#lib/server/meldung/index.ts';
import {
	cookieSchluesselLesen,
	datenbankPfadLesen,
	fellowErlauben,
	freienPortVerlangen,
	haushaltspasswortLesen,
	mcpSchluesselLesen,
	portLesen
} from '#lib/server/umgebung.ts';
import { istFreigeschaltet, zielLesen } from '#lib/server/zugang/index.ts';

const HOECHSTENS_BYTE = 4096;
const PRUEFEN_SELBST = ['/mcp', '/bildannahme/[token]'];

export const init: ServerInit = async () => {
	haushaltspasswortLesen();
	cookieSchluesselLesen();
	mcpSchluesselLesen();
	fellowErlauben();
	meldungenStarten();
	const port = portLesen('PORT', 3000);
	if (!dev) await freienPortVerlangen(port);
	await datenbankStarten();
	ungefangeneMelden();
	if (!dev) naechtlicheKopienPlanen(datenbankPfadLesen());
};

export const handle: Handle = ({ event, resolve }) => {
	const { url, request, route } = event;
	const hatRemoteForm = url.searchParams.has('/remote');
	const prueftSelbst =
		PRUEFEN_SELBST.includes(route.id ?? '') && !event.isRemoteRequest && !event.isDataRequest;
	if (prueftSelbst && !hatRemoteForm) return resolve(event);

	if (istFreigeschaltet(event.cookies, Date.now())) {
		const ruftRemoteAuf = event.isRemoteRequest || (hatRemoteForm && request.method === 'POST');
		if (route.id === '/passwort' && !ruftRemoteAuf) {
			redirect(303, zielLesen(url.searchParams.get('ziel')));
		}
		return resolve(event);
	}

	if (event.isRemoteRequest) return new Response(null, { status: 401 });
	const istOffen = route.id === '/passwort' || route.id === '/healthz';
	const nenntAktion = [...url.searchParams.keys()].some((name) => name.startsWith('/'));
	if (istOffen && !nenntAktion) {
		return istZuGross(request) ? new Response(null, { status: 413 }) : resolve(event);
	}
	if (event.isDataRequest || istSeitenaufruf(request)) {
		redirect(303, `/passwort?ziel=${encodeURIComponent(url.pathname + url.search)}`);
	}
	return new Response(null, { status: 401 });
};

export const handleError: HandleServerError = ({ kind, error, event }) => {
	if (kind !== 'unknown') return;
	const herkunft = { ort: event.route.id ?? event.url.pathname, methode: event.request.method };
	einmalMelden(error, herkunft, Date.now());
};

function istZuGross({ body, headers }: Request): boolean {
	const laenge = headers.get('content-length');
	return laenge === null ? body !== null : Number(laenge) > HOECHSTENS_BYTE;
}

function istSeitenaufruf({ method, headers }: Request): boolean {
	const willSeite = headers.get('accept')?.includes('text/html') ?? false;
	return willSeite && (method === 'GET' || method === 'HEAD');
}
