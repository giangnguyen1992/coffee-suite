import { command } from '$app/server';
import { browserErrorSchema, reportBrowserError } from '#lib/server/reporting/index.ts';

export const browserfehler = command(browserErrorSchema, reportBrowserError);
