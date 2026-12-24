import { isHttpError } from '@sveltejs/kit';

export async function neuLadenWennGesperrt(fehler: unknown): Promise<void> {
	if (!isHttpError(fehler, 401)) return;
	location.reload();
	await new Promise(() => {});
}
