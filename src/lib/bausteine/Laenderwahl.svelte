<script lang="ts">
	import {
		ERDTEILE,
		GROSSREGIONEN,
		grossregionenErsetzen,
		LAENDER,
		landname
	} from '#lib/laender.ts';

	type Fehlerhinweis = { 'aria-invalid': boolean; 'aria-describedby': string };

	let { herkunft = $bindable(), ...rest }: { herkunft: string[] } & Fehlerhinweis = $props();

	const uid = $props.id();

	let auswahl: HTMLSelectElement;
	let perTastatur = false;

	const gruppen = $derived([
		{
			titel: 'Großregionen',
			waehlbare: GROSSREGIONEN.map(({ grossregion, name }) => ({
				kennung: grossregion,
				name
			})).filter(({ kennung }) => istWaehlbar(kennung))
		},
		...[...ERDTEILE, null].map((erdteil) => ({
			titel: erdteil ?? 'Weitere Länder',
			waehlbare: LAENDER.filter((eines) => eines.erdteil === erdteil)
				.map(({ land, name }) => ({ kennung: land, name }))
				.filter(({ kennung }) => istWaehlbar(kennung))
		}))
	]);

	function istWaehlbar(kennung: string) {
		return (
			!herkunft.includes(kennung) && grossregionenErsetzen([...herkunft, kennung]).includes(kennung)
		);
	}

	function dazunehmen() {
		if (auswahl.value === '') return;
		herkunft = grossregionenErsetzen([...herkunft, auswahl.value]);
		auswahl.value = '';
	}

	function wegnehmen(kennung: string) {
		herkunft = herkunft.filter((andere) => andere !== kennung);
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
		<option value="">Land oder Großregion dazu</option>
		{#each gruppen as { titel, waehlbare } (titel)}
			<optgroup label={titel}>
				{#each waehlbare as { kennung, name } (kennung)}
					<option value={kennung}>{name}</option>
				{/each}
			</optgroup>
		{/each}
	</select>
	{#if herkunft.length > 0}
		<ul aria-label="Gewählte Herkunft">
			{#each herkunft as kennung (kennung)}
				<li>
					<button
						type="button"
						aria-label="{landname(kennung)} wegnehmen"
						onclick={() => wegnehmen(kennung)}
					>
						{landname(kennung)} <span aria-hidden="true">×</span>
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
