import { onMount } from 'svelte';
import { zeugnislinks } from './geschmack.remote.ts';
import { beiRueckkehr } from './rueckkehr.svelte.ts';

export type Zeugnisverweise = ReturnType<typeof zeugnisverweiseHalten>;

export function zeugnisverweiseHalten() {
	const anfrage = zeugnislinks();
	const auffrischen = () => void anfrage.refresh();

	onMount(auffrischen);
	beiRueckkehr(auffrischen);

	return {
		von(gesuchte: number) {
			return anfrage.current?.find(({ bohneId }) => bohneId === gesuchte);
		},
		auffrischen
	};
}
