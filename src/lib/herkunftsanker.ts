import { istGrossregion } from './laender.ts';

export function herkunftsanker(herkunft: string): string {
	return istGrossregion(herkunft) ? `#grossregion-${herkunft}` : `#land-${herkunft}`;
}
