import { z } from 'zod';
import { command } from '$app/server';
import { BEISPIELSTAENDE } from './beispielstaende';
import { beispielstandLaden } from './laden';

export const laden = command(z.enum(BEISPIELSTAENDE.map(({ stand }) => stand)), (stand) =>
	beispielstandLaden(stand)
);
