import sharp from 'sharp';
import { HOECHSTENS_BYTES, HOECHSTENS_PIXEL } from '#lib/bildgrenzen.ts';

sharp.block({ operation: ['VipsForeignLoad'] });
sharp.unblock({
	operation: ['VipsForeignLoadJpegBuffer', 'VipsForeignLoadPngBuffer', 'VipsForeignLoadWebpBuffer']
});

class Vorbereitet {
	readonly #bytes: Buffer;

	constructor(bytes: Buffer) {
		this.#bytes = bytes;
	}

	get bytes(): Buffer {
		return this.#bytes;
	}
}

export type VorbereitetesBild = Vorbereitet;

export type Vorbereitung =
	| { ergebnis: 'bereit'; bild: VorbereitetesBild }
	| { ergebnis: 'zu-gross' | 'kein-bild' };

export async function bildVorbereiten(datei: Uint8Array): Promise<Vorbereitung> {
	if (datei.byteLength > HOECHSTENS_BYTES) return { ergebnis: 'zu-gross' };
	try {
		const bild = sharp(datei, { failOn: 'error', limitInputPixels: false });
		const { width, height } = await bild.metadata();
		if (width * height > HOECHSTENS_PIXEL) return { ergebnis: 'zu-gross' };
		const bytes = await bild
			.autoOrient()
			.resize({ width: 800, height: 1000, fit: 'inside', withoutEnlargement: true })
			.webp({ quality: 82 })
			.toBuffer();
		return { ergebnis: 'bereit', bild: new Vorbereitet(bytes) };
	} catch {
		return { ergebnis: 'kein-bild' };
	}
}
