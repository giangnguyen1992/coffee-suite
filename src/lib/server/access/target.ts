const APP = 'https://bohnzo.invalid';

export function readTarget(target: string | null): string {
	const url = target?.startsWith('/') ? URL.parse(target, APP) : null;
	if (url?.origin !== APP || url.pathname.startsWith('//')) return '/';
	return url.pathname + url.search;
}
