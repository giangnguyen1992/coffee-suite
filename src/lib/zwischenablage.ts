export async function bildAusZwischenablage(): Promise<File | undefined> {
	for (const eintrag of await navigator.clipboard.read()) {
		const medientyp = eintrag.types.find((typ) => typ.startsWith('image/'));
		if (medientyp) {
			return new File([await eintrag.getType(medientyp)], 'eingefuegt', { type: medientyp });
		}
	}
}

export async function textKopieren(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return false;
	}
}

export function eingefuegteDatei({ clipboardData }: ClipboardEvent): File | undefined {
	const dateien = [...(clipboardData?.files ?? [])];
	return dateien.find(({ type }) => type.startsWith('image/')) ?? dateien[0];
}
