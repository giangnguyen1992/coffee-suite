import { mcpSchluesselLesen } from '../environment';
import { gleich } from './vergleich';

export function hatMcpSchluessel({ headers }: Request): boolean {
	const [, schluessel] = /^bearer +(.+)$/i.exec(headers.get('authorization') ?? '') ?? [];
	return schluessel !== undefined && gleich(schluessel, mcpSchluesselLesen());
}
