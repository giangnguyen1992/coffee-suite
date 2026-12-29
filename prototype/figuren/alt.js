// PROTOTYP, WEGWERFEN. Die Bohne, wie sie heute in der App steht, zum Vergleich.
const ALT_AUGEN = (dx, dy, p) =>
	[-23, 23].map((x) => `<circle cx="${x}" r="17" fill="#fff"/><circle cx="${x + dx}" cy="${dy}" r="${p}" fill="#1c1340"/>`).join('');
const ALT_GESICHT = {
	wartet: ALT_AUGEN(0, 0, 9) + '<path class="s" d="M-16 32Q0 52 16 32"/>',
	laeuft: ALT_AUGEN(4, -7, 9) + '<ellipse cy="38" rx="10" ry="12" fill="#1c1340"/>',
	fragt: ALT_AUGEN(6, -3, 9) + '<path class="s" d="M-39 -25L-11 -23M11 -32Q27 -40 41 -28"/><path class="s" d="M-12 40L14 35"/>',
	sieg: '<circle cx="-46" cy="25" r="10" fill="#ff8fa6"/><circle cx="46" cy="25" r="10" fill="#ff8fa6"/><path class="s" stroke-width="8" d="M-37 5Q-23 -18 -9 5M9 5Q23 -18 37 5"/><path d="M-23 23H23A23 25 0 0 1 -23 23Z" fill="#1c1340"/><ellipse cy="40" rx="11" ry="6" fill="#ff5f6d"/>',
	pech: ALT_AUGEN(0, 3, 5) + '<path class="s" d="M-39 -20L-13 -29M39 -20L13 -29"/><path class="s" stroke-width="6" d="M-24 38q6 -10 12 0t12 0t12 0t12 0"/><path d="M55 -36q14 20 0 26q-14 -6 0 -26z" fill="#4db8ea"/>',
	schlaeft: '<path class="s" d="M-36 0Q-23 15 -10 0M10 0Q23 15 36 0"/><circle cy="36" r="7" fill="#1c1340"/>'
};

function alteBohne(stimmung) {
	const arme = stimmung === 'sieg' ? '<path class="g" d="M42 126q-28 -14 -24 -52M178 126q28 -14 24 -52"/>' : '';
	return `
<svg class="alt ${stimmung}" viewBox="-40 -44 300 288" aria-hidden="true"><g class="haltung">
	${arme}<path class="g" d="M84 190V228h-14M136 190V228h14"/>
	<ellipse cx="110" cy="112" rx="76" ry="96" fill="#a34a24"/>
	<path d="M150 40C186 84 182 158 140 196C160 150 166 90 150 40Z" fill="#7c3417"/>
	<path d="M116 18C92 40 126 54 108 74" fill="none" stroke="#7c3417" stroke-width="9" stroke-linecap="round"/>
	<g transform="translate(107 108)" stroke-width="7">${ALT_GESICHT[stimmung]}</g>
</g></svg>`;
}
