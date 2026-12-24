type Fehlerart = 'login-ungueltig' | 'stoerung' | 'unerwartet';

export class FellowFehler extends Error {
	readonly art: Fehlerart;
	readonly status: number | undefined;
	readonly grund: string | null;

	constructor(
		art: Fehlerart,
		text: string,
		{ status, grund = null }: { status?: number; grund?: string | null } = {}
	) {
		super(grund === null ? text : `${text}: ${grund}`);
		this.name = 'FellowFehler';
		this.art = art;
		this.status = status;
		this.grund = grund;
	}
}

export function lehntKlarAb(status: number): boolean {
	return status >= 400 && status < 500 && status !== 408 && status !== 429;
}
