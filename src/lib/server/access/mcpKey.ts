import { readMcpKey } from '../environment';
import { isEqual } from './compare';

export function hasMcpKey({ headers }: Request): boolean {
	const [, key] = /^bearer +(.+)$/i.exec(headers.get('authorization') ?? '') ?? [];
	return key !== undefined && isEqual(key, readMcpKey());
}
