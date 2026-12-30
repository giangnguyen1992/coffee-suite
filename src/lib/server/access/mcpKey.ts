import { readMcpKey } from '../environment';
import { gleich } from './compare';

export function hatMcpSchluessel({ headers }: Request): boolean {
	const [, schluessel] = /^bearer +(.+)$/i.exec(headers.get('authorization') ?? '') ?? [];
	return schluessel !== undefined && gleich(schluessel, readMcpKey());
}
