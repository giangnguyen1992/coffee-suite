import { ohneMarke } from './shot';
import { gespeicherterWechselgrundSchema } from './werte';

export const VERFALLEN = gespeicherterWechselgrundSchema.enum.verfallen;

export const RUHT_NICHT = `(beste_wechsel.grund = 'start' OR ${ohneMarke('beste_wechsel.shot_id')})`;

export const WECHSEL_GILT = `(beste_wechsel.grund <> '${VERFALLEN}' AND ${RUHT_NICHT})`;
