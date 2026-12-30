const APP = 'https://bohnzo.invalid';

export function zielLesen(ziel: string | null): string {
	const url = ziel?.startsWith('/') ? URL.parse(ziel, APP) : null;
	if (url?.origin !== APP || url.pathname.startsWith('//')) return '/';
	return url.pathname + url.search;
}
