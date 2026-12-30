import * as beanCatalog from '#lib/server/beanCatalog/index.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params, request }) => {
	const gespeichert = beanCatalog.image(Number(params.id));
	if (!gespeichert) return new Response(null, { status: 404 });
	const etag = `"${gespeichert.changedAt.getTime()}"`;
	const headers = {
		'Content-Type': gespeichert.mediaType,
		'X-Content-Type-Options': 'nosniff',
		'Cache-Control': 'private, no-cache',
		ETag: etag
	};
	return kenntSchon(request, etag)
		? new Response(null, { status: 304, headers })
		: new Response(gespeichert.image, { headers });
};

function kenntSchon(request: Request, etag: string): boolean {
	const bekannte = request.headers.get('If-None-Match')?.split(',') ?? [];
	return bekannte.some((bekannter) => ['*', etag, `W/${etag}`].includes(bekannter.trim()));
}
