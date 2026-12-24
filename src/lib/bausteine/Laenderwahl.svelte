<script lang="ts">
	import { ERDTEILE, LAENDER, landname } from '#lib/laender.ts';

	type Fehlerhinweis = { 'aria-invalid': boolean; 'aria-describedby': string };

	let { herkunft = $bindable(), ...rest }: { herkunft: string[] } & Fehlerhinweis = $props();

	const uid = $props.id();

	let auswahl: HTMLSelectElement;
	let perTastatur = false;

	const gruppen = $derived(
		[...ERDTEILE, null].map((erdteil) => ({
			titel: erdteil ?? 'Weitere Länder',
			laender: LAENDER.filter(
				(eines) => eines.erdteil === erdteil && !herkunft.includes(eines.land)
			)
		}))
	);

	function dazunehmen() {
		if (auswahl.value === '') return;
		herkunft = [...herkunft, auswahl.value];
		auswahl.value = '';
	}

	function wegnehmen(land: string) {
		herkunft = herkunft.filter((anderes) => anderes !== land);
		auswahl.focus();
	}
</script>

<div class="laenderwahl">
	<label for="{uid}-land">Herkunft</label>
	<select
		id="{uid}-land"
		{...rest}
		{@attach (element: HTMLSelectElement) => {
			auswahl = element;
		}}
		onpointerdown={() => (perTastatur = false)}
		onkeydown={(ereignis) => {
			perTastatur = true;
			if (ereignis.key !== 'Enter') return;
			ereignis.preventDefault();
			dazunehmen();
		}}
		onchange={() => {
			if (!perTastatur) dazunehmen();
		}}
		onblur={dazunehmen}
	>
		<option value="">Land dazu</option>
		{#each gruppen as { titel, laender } (titel)}
			<optgroup label={titel}>
				{#each laender as { land, name } (land)}
					<option value={land}>{name}</option>
				{/each}
			</optgroup>
		{/each}
	</select>
	{#if herkunft.length > 0}
		<ul aria-label="Gewählte Länder">
			{#each herkunft as land (land)}
				<li>
					<button
						type="button"
						aria-label="{landname(land)} wegnehmen"
						onclick={() => wegnehmen(land)}
					>
						{landname(land)} <span aria-hidden="true">×</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.laenderwahl {
		display: grid;
		gap: 0.625rem;
		min-width: 0;
	}

	select {
		--pfeil: 0.5rem;
		width: 100%;
		min-width: 0;
		min-height: 3.5rem;
		padding: 0 3rem 0 1.25rem;
		appearance: none;
		border: 0.1875rem solid var(--tinte);
		border-radius: 1.75rem;
		background:
			linear-gradient(45deg, #0000 50%, currentColor 50%) right calc(1.25rem + var(--pfeil))
				center / var(--pfeil) var(--pfeil) no-repeat,
			linear-gradient(-45deg, #0000 50%, currentColor 50%) right 1.25rem center / var(--pfeil)
				var(--pfeil) no-repeat,
			var(--tafel);
		color: var(--auf-tafel);
		font: inherit;
	}

	select:focus-visible {
		outline: 0.3125rem solid var(--tinte);
		outline-offset: 0.25rem;
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0.25rem 0 0;
		padding: 0;
		list-style: none;
	}

	button {
		min-height: 3rem;
		padding: 0 1.125rem;
		border: 0;
		border-radius: 3rem;
		background: var(--tafel);
		color: var(--auf-tafel);
		font: inherit;
		cursor: pointer;
		touch-action: manipulation;
	}
</style>
