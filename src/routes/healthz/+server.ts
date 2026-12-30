import { json, type RequestHandler } from '@sveltejs/kit';
import { datenbankPruefen } from '#lib/server/datenbank/index.ts';
import { loggen, melden } from '#lib/server/reporting/index.ts';

let ausfallGemeldet = false;

export const GET: RequestHandler = () => {
	try {
		datenbankPruefen();
	} catch (fehler) {
		loggen(fehler);
		if (!ausfallGemeldet) melden(fehler, { ort: '/healthz' });
		ausfallGemeldet = true;
		return json({ status: 'gestört' }, { status: 503 });
	}
	ausfallGemeldet = false;
	return json({ status: 'ok' });
};
