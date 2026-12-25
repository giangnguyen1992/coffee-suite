import { rezeptversion, shot, type Shot } from '#lib/server/rezeptbuch/index.ts';
import { kurveInGramm, type Kurvenpunkt } from '#lib/shot/kurve.ts';
import { erkennen } from '#lib/waage/erkennung.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params }) => {
	const gespeicherter = shot(params.shotId);
	const zielmenge = gespeicherter && rezeptversion(gespeicherter.rezeptversionId)?.ertrag;
	if (!gespeicherter?.kurve || !zielmenge) return new Response(null, { status: 404 });
	const testfall = alsTestfall(gespeicherter, gespeicherter.kurve, zielmenge);
	return Response.json(testfall, {
		headers: {
			'Content-Disposition': `attachment; filename="${testfall.id}.json"`,
			'X-Content-Type-Options': 'nosniff',
			'Cache-Control': 'private, no-store'
		}
	});
};

function alsTestfall(gespeicherter: Shot, kurve: Kurvenpunkt[], zielmenge: number) {
	const { zeitpunkt, mahlgrad, dosis, ertrag, laufzeit, sekundenDisplay } = gespeicherter;
	const { werteVon, keinShot, verunglueckt } = gespeicherter;
	const punkte = kurveInGramm(kurve);
	return {
		id: `bohnzo-${zeitpunkt.toISOString().slice(0, 19).replaceAll(':', '-')}`,
		zielmenge,
		angaben: {
			mahlgrad,
			dosis,
			ertrag,
			laufzeit,
			sekundenDisplay,
			werteVon,
			keinShot,
			verunglueckt
		},
		erwartet: erkennen(punkte, zielmenge),
		punkte
	};
}
