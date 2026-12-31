import { landname } from '#lib/laender.ts';
import { angabenSchema, type Bohne } from '../bohnenkatalog';

const gezeigteAngaben = angabenSchema.omit({ pastellfarbe: true });

export function bohnenangaben(bohne: Omit<Bohne, 'hatShots' | 'angelegtAm'>) {
	const angaben = gezeigteAngaben.parse(bohne);
	return { ...angaben, herkunft: angaben.herkunft.map(landname) };
}

export function bohnenlink(bohneId: number, adresse: string): string {
	return new URL(`/bohnen/${bohneId}`, adresse).href;
}
