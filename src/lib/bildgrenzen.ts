const MEGABYTE = 1024 * 1024;
const MEGAPIXEL = 1_000_000;

export const BILDFORMATE = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const HOECHSTENS_BYTES = 15 * MEGABYTE;
export const HOECHSTENS_PIXEL = 50 * MEGAPIXEL;

export const ZU_GROSS =
	`Das Bild ist zu groß. Höchstens ${HOECHSTENS_BYTES / MEGABYTE} MB und ` +
	`${HOECHSTENS_PIXEL / MEGAPIXEL} Megapixel gehen.`;
