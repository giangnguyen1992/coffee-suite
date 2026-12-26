export function wessen(name: string): string {
	return /[sßxz]$/i.test(name) ? `${name}’` : `${name}s`;
}
