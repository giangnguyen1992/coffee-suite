import { getraenkSchema, type GespeichertesGetraenk, type Getraenk } from './werte';

const ANGEBOTENE = getraenkSchema.options.map((getraenk) => `'${getraenk}'`).join(', ');

export const WEGGEFALLEN = `rezept.getraenk NOT IN (${ANGEBOTENE})`;

export const HEUTIGES_GETRAENK = `iif(${WEGGEFALLEN}, 'milchgetraenk', rezept.getraenk)`;

export function wirdAngeboten<Gelesenes extends { getraenk: GespeichertesGetraenk }>(
	gelesenes: Gelesenes
): gelesenes is Gelesenes & { getraenk: Getraenk } {
	return getraenkSchema.safeParse(gelesenes.getraenk).success;
}
