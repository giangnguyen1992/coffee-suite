import type { Profil } from './fellow';
import { entspricht, type Sollprofil } from './profil';

export interface Schreiben {
	rezeptversionId: number;
	soll: Sollprofil;
}

const offene = new Map<string, Schreiben[]>();

export function schreibenBeginnt(fellowId: string, neues: Schreiben): void {
	offene.set(fellowId, [...(offene.get(fellowId) ?? []), neues]);
}

export function schreibenAngenommen(fellowId: string, angenommenes: Schreiben): void {
	offene.set(fellowId, [angenommenes]);
}

export function schreibenAbgelehnt(fellowId: string, abgelehntes: Schreiben): void {
	const uebrige = offene.get(fellowId)?.filter((schreiben) => schreiben !== abgelehntes) ?? [];
	if (uebrige.length > 0) offene.set(fellowId, uebrige);
	else offene.delete(fellowId);
}

export function schreibenErledigt(fellowId: string): void {
	offene.delete(fellowId);
}

export function istSchreibenOffen(fellowId: string): boolean {
	return offene.has(fellowId);
}

export function nachgeholteRezeptversion(profil: Profil): number | undefined {
	if (profil.synced !== true) return undefined;
	const nachgeholtes = offene.get(profil.id)?.findLast(({ soll }) => entspricht(profil, soll));
	return nachgeholtes?.rezeptversionId;
}
