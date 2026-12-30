import sharp from 'sharp';
import { HOECHSTENS_BYTES, HOECHSTENS_PIXEL } from '#lib/bildgrenzen.ts';

sharp.block({ operation: ['VipsForeignLoad'] });
sharp.unblock({
	operation: ['VipsForeignLoadJpegBuffer', 'VipsForeignLoadPngBuffer', 'VipsForeignLoadWebpBuffer']
});

class Prepared {
	readonly #bytes: Buffer;

	constructor(bytes: Buffer) {
		this.#bytes = bytes;
	}

	get bytes(): Buffer {
		return this.#bytes;
	}
}

export type PreparedImage = Prepared;

export type Preparation =
	| { result: 'ready'; image: PreparedImage }
	| { result: 'too-large' | 'not-an-image' };

export async function prepareImage(file: Uint8Array): Promise<Preparation> {
	if (file.byteLength > HOECHSTENS_BYTES) return { result: 'too-large' };
	try {
		const image = sharp(file, { failOn: 'error', limitInputPixels: false });
		const { width, height } = await image.metadata();
		if (width * height > HOECHSTENS_PIXEL) return { result: 'too-large' };
		const bytes = await image
			.autoOrient()
			.resize({ width: 800, height: 1000, fit: 'inside', withoutEnlargement: true })
			.webp({ quality: 82 })
			.toBuffer();
		return { result: 'ready', image: new Prepared(bytes) };
	} catch {
		return { result: 'not-an-image' };
	}
}
