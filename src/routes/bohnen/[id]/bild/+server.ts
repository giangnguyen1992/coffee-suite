import * as bohnenkatalog from '#lib/server/bohnenkatalog/index.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params, request }) => {
	const gespeichert = bohnenkatalog.bild(Number(params.id));
	if (!gespeichert) return new Response(null, { status: 404 });
	const etag = `"${gespeichert.geaendertAm.getTime()}"`;
	const headers = {
		'Content-Type': gespeichert.medientyp,
		'X-Content-Type-Options': 'nosniff',
		'Cache-Control': 'private, no-cache',
		ETag: etag
	};
	return kenntSchon(request, etag)
		? new Response(null, { status: 304, headers })
		: new Response(gespeichert.bild, { headers });
};

function kenntSchon(request: Request, etag: string): boolean {
	const bekannte = request.headers.get('If-None-Match')?.split(',') ?? [];
	return bekannte.some((bekannter) => ['*', etag, `W/${etag}`].includes(bekannter.trim()));
}
