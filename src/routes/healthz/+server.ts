import { json, type RequestHandler } from '@sveltejs/kit';
import { datenbankPruefen } from '#lib/server/datenbank/index.ts';
import { logError, report } from '#lib/server/reporting/index.ts';

let ausfallGemeldet = false;

export const GET: RequestHandler = () => {
	try {
		datenbankPruefen();
	} catch (fehler) {
		logError(fehler);
		if (!ausfallGemeldet) report(fehler, { location: '/healthz' });
		ausfallGemeldet = true;
		return json({ status: 'gestört' }, { status: 503 });
	}
	ausfallGemeldet = false;
	return json({ status: 'ok' });
};
