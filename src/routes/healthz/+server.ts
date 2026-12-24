import { json, type RequestHandler } from '@sveltejs/kit';
import { datenbankPruefen } from '#lib/server/datenbank/index.ts';
import { melden } from '#lib/server/meldung/index.ts';

let ausfallGemeldet = false;

export const GET: RequestHandler = () => {
	try {
		datenbankPruefen();
	} catch (fehler) {
		console.error('Die Datenbank antwortet nicht:', fehler);
		if (!ausfallGemeldet) melden(fehler, { ort: '/healthz' });
		ausfallGemeldet = true;
		return json({ status: 'gestört' }, { status: 503 });
	}
	ausfallGemeldet = false;
	return json({ status: 'ok' });
};
