const NACHWIRKUNG = 60_000;

const begonnenUm = new Map<string, number>();

export function nachwirkungBeginnen(host: string): void {
	begonnenUm.set(host, performance.now());
}

export function wirktNach(host: string): boolean {
	return performance.now() - (begonnenUm.get(host) ?? -Infinity) < NACHWIRKUNG;
}
