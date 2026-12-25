import { tick } from 'svelte';
import { on } from 'svelte/events';
import { browser } from '$app/env';

let zuletztZurueck = -Infinity;

if (browser) {
	beimZurueckkommen(() => {
		zuletztZurueck = performance.now();
	});
}

export function beiRueckkehr(auffrischen: () => void, angefragtUm = Infinity): void {
	$effect(beobachten);

	function beobachten() {
		if (zuletztZurueck > angefragtUm) void tick().then(auffrischen);
		return beimZurueckkommen(auffrischen);
	}
}

function beimZurueckkommen(handeln: () => void): () => void {
	return on(document, 'visibilitychange', () => {
		if (document.visibilityState === 'visible') handeln();
	});
}
