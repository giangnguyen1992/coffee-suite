type Benannte = { id: number; name: string };

export function istGleichnamig({ id, name }: Benannte, bohnen: Benannte[]): boolean {
	return bohnen.some((andere) => andere.id !== id && andere.name === name);
}
