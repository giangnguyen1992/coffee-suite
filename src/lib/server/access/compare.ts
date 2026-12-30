import { createHash, timingSafeEqual } from 'node:crypto';

export function gleich(a: string, b: string): boolean {
	return timingSafeEqual(hash(a), hash(b));
}

function hash(text: string): Buffer {
	return createHash('sha256').update(text).digest();
}
