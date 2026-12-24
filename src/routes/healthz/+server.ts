import { json, type RequestHandler } from '@sveltejs/kit';
import { datenbankPruefen } from '#lib/server/datenbank/index.ts';

export const GET: RequestHandler = () => {
	try {
		datenbankPruefen();
	} catch (fehler) {
		console.error('Die Datenbank antwortet nicht:', fehler);
		return json({ status: 'gestört' }, { status: 503 });
	}
	return json({ status: 'ok' });
};
