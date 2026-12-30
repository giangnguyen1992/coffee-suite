import { command } from '$app/server';
import { browserfehlerMelden, browserfehlerSchema } from '#lib/server/reporting/index.ts';

export const browserfehler = command(browserfehlerSchema, browserfehlerMelden);
