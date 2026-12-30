import { z } from 'zod';
import { database } from '../database';
import { timestampFromText } from '../database/columns';
import { bean } from './bean';
import type { PreparedImage } from './prepareImage';

const MEDIA_TYPE = 'image/webp';

const storedImage = z.object({
	image: z.instanceof(Uint8Array<ArrayBuffer>),
	mediaType: z.literal(MEDIA_TYPE),
	changedAt: timestampFromText
});

export function image(beanId: number) {
	const row = database()
		.prepare(
			`SELECT bild AS image, medientyp AS mediaType, geaendert_am AS changedAt
			FROM bohne_bild WHERE bohne_id = ?`
		)
		.get(beanId);
	return row ? storedImage.parse(row) : null;
}

export function saveImage({
	beanId,
	image: { bytes },
	now
}: {
	beanId: number;
	image: PreparedImage;
	now: Date;
}): 'saved' | 'not-found' {
	return database()
		.transaction(() => {
			if (!bean(beanId)) return 'not-found';
			const previous = image(beanId)?.changedAt.getTime() ?? -Infinity;
			const changedAt = new Date(Math.max(now.getTime(), previous + 1));
			database()
				.prepare(
					`INSERT INTO bohne_bild (bohne_id, bild, medientyp, geaendert_am) VALUES (?, ?, ?, ?)
					ON CONFLICT (bohne_id) DO UPDATE SET
						bild = excluded.bild, medientyp = excluded.medientyp, geaendert_am = excluded.geaendert_am`
				)
				.run(beanId, bytes, MEDIA_TYPE, changedAt.toISOString());
			return 'saved';
		})
		.immediate();
}
