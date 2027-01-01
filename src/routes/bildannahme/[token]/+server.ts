import { json } from '@sveltejs/kit';
import { HOECHSTENS_BYTES, ZU_GROSS } from '#lib/bildgrenzen.ts';
import { bildAufAnsage, bildVorbereiten } from '#lib/server/bohnenkatalog/index.ts';
import { bildtokenLesen } from '#lib/server/zugang/index.ts';
import type { RequestHandler } from './$types';

const NEUE_HOLEN = 'Hol mit bildHochladen eine neue.';

export const POST: RequestHandler = async ({ params, request }) => {
	const stand = bildtokenLesen(params.token, new Date());
	if (!stand) return absage(403, `Die Adresse stimmt nicht oder ist abgelaufen. ${NEUE_HOLEN}`);
	if (Number(request.headers.get('content-length')) > HOECHSTENS_BYTES) {
		return absage(413, ZU_GROSS);
	}

	const vorbereitung = await bildVorbereiten(await request.bytes());
	switch (vorbereitung.ergebnis) {
		case 'zu-gross':
			return absage(413, ZU_GROSS);
		case 'kein-bild':
			return absage(415, 'Das ist kein lesbares Bild. Erlaubt sind JPEG, PNG und WebP.');
	}

	const ergebnis = bildAufAnsage({ ...stand, bild: vorbereitung.bild, jetzt: new Date() });
	switch (ergebnis) {
		case 'gibt-es-nicht':
			return absage(404, 'Diese Bohne gibt es nicht mehr.');
		case 'inzwischen-anders':
			return absage(
				409,
				`Seit dem Holen der Adresse kam schon ein Bild an, sie gilt nur einmal. ${NEUE_HOLEN}`
			);
		case 'gespeichert':
			return json({ ergebnis });
	}
};

function absage(status: number, fehler: string): Response {
	return json({ fehler: `Nicht gespeichert. ${fehler}` }, { status });
}
