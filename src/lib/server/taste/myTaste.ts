import { findFavoriteCorners } from './favoriteCorners';
import { tasteMap } from './review';
import { readTastePortrait } from './tastePortrait';

export function myTaste({ initial }: { initial: string }) {
	const beans = tasteMap({ initial });
	return {
		beans,
		favoriteCorners: findFavoriteCorners(beans),
		tastePortrait: readTastePortrait(initial)
	};
}
