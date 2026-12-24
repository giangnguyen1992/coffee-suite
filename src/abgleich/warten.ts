export function warten(dauer: number): Promise<void> {
	return new Promise((weiter) => setTimeout(weiter, dauer));
}
