import { isHttpError } from '@sveltejs/kit';

let aufgehalten: PromiseWithResolvers<void> | undefined;

export function neuLadenAufhalten(): () => void {
	const dieses = Promise.withResolvers<void>();
	aufgehalten = dieses;
	return dieses.resolve;
}

export async function neuLadenWennGesperrt(fehler: unknown): Promise<void> {
	if (isHttpError(fehler, 401)) await neuLaden();
}

export async function neuLaden(): Promise<never> {
	await aufgehalten?.promise;
	location.reload();
	return new Promise(() => {});
}
