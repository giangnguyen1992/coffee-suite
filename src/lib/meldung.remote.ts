import { command } from '$app/server';
import { browserfehlerMelden, browserfehlerSchema } from '#lib/server/meldung/index.ts';

export const browserfehler = command(browserfehlerSchema, browserfehlerMelden);
