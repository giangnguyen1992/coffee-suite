import { render } from 'svelte/server';
import { expect, test } from 'vite-plus/test';
import Page from './+page.svelte';

test('rendert auf dem Server die Überschrift „Bohnzo“', () => {
	const { body } = render(Page);

	expect(body).toMatch(/<h1[^>]*>.*<img [^>]*alt="Bohnzo".*<\/h1>/s);
});
