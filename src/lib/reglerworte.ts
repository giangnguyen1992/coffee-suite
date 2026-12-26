import type { Regler } from './server/nachfrage.ts';

type Worte = { links: string; rechts: string; stufen: [string, string, string, string, string] };

export const PASST = 'passt so';
export const TITEL: Record<Regler, string> = { staerke: 'Stärke', geschmack: 'Geschmack' };
export const WORTE: Record<Regler, Record<'milch' | 'pur', Worte>> = {
	staerke: {
		milch: {
			links: 'geht in der Milch unter',
			rechts: 'erschlägt die Milch',
			stufen: [
				'geht völlig in der Milch unter',
				'geht in der Milch unter',
				PASST,
				'erschlägt die Milch',
				'erschlägt die Milch völlig'
			]
		},
		pur: {
			links: 'wässrig',
			rechts: 'zu kräftig',
			stufen: ['sehr wässrig', 'wässrig', PASST, 'zu kräftig', 'viel zu kräftig']
		}
	},
	geschmack: {
		milch: {
			links: 'spitz, säuerlich',
			rechts: 'herb, bitter',
			stufen: [
				'sehr spitz, säuerlich',
				'spitz, säuerlich',
				PASST,
				'herb, bitter',
				'sehr herb, bitter'
			]
		},
		pur: {
			links: 'sauer',
			rechts: 'bitter',
			stufen: ['sehr sauer', 'sauer', PASST, 'bitter', 'sehr bitter']
		}
	}
};
