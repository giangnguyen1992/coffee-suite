// PROTOTYP, WEGWERFEN. Gemeinsames Gerüst der fünf Figuren.
// Jede Figur trägt sich in FIGUREN ein: Name, Macken mit Dauer und eine Zeichnung.
// Koordinaten wie in der App: Körpermitte bei x=110, Boden bei y=235.

const FIGUREN = {};
const STERN = 'M0 -10L2.8 -2.8L10 0L2.8 2.8L0 10L-2.8 2.8L-10 0L-2.8 -2.8Z';
const BLITZ = 'M2 -11L-6 1H0L-2 11L7 -2H1Z';
const TROPFEN = 'M0 -9C6 0 5 7 0 7C-5 7 -6 0 0 -9Z';
const HERZ = 'M0 8C-12 0 -10 -9 -5 -9C-2 -9 0 -6 0 -4C0 -6 2 -9 5 -9C10 -9 12 0 0 8Z';

let zaehler = 0;

// Ein Auge: Rand, Weiß, Pupille mit Glanz, Lid von oben (mit Schlafstrich) und Lid von unten (mit Lachstrich).
function auge(id, seite, x, y, r, pupille, { ring = 5, glanz = 1, davor = '', drin = '' } = {}) {
	const lid = r * 1.6;
	const zu = 2 * r + 5;
	return `
	<g transform="translate(${x} ${y})"><g class="auge ${seite}" style="--r:${r}">
		<circle class="augenrand" r="${r + ring}"/>
		<g clip-path="url(#${id}-a${seite[0]})">
			<circle r="${r}" fill="#fff"/>
			<g class="blick"><g class="irr"><g class="pupille">
				<circle r="${pupille}" fill="#1c1340"/>
				<circle class="glanz" cx="${-pupille * 0.35}" cy="${-pupille * 0.4}" r="${pupille * 0.34 * glanz}" fill="#fff"/>
				<circle class="glanz fein" cx="${pupille * 0.36}" cy="${pupille * 0.36}" r="${pupille * 0.16 * glanz}" fill="#fff"/>
			</g></g></g>
			${drin}
			<g class="blinzel"><g class="lid oben">
				<circle cy="${-(r + lid + 4)}" r="${lid}"/>
				<path class="lidstrich" d="M${-r * 0.62} ${-zu + r * 0.1}Q0 ${-zu + r * 0.66} ${r * 0.62} ${-zu + r * 0.1}"/>
			</g></g>
			<g class="lid unten">
				<circle cy="${r + lid + 4}" r="${lid}"/>
				<path class="lidstrich" d="M${-r * 0.62} ${zu + r * 0.3}Q0 ${zu - r * 0.5} ${r * 0.62} ${zu + r * 0.3}"/>
			</g>
		</g>
		${davor}
	</g></g>`;
}

function augenclips(id, links, rechts) {
	return `<clipPath id="${id}-al"><circle r="${links}"/></clipPath><clipPath id="${id}-ar"><circle r="${rechts}"/></clipPath>`;
}

function arm(seite, x, y, { ober = 26, unter = 24 } = {}) {
	const spiegel = seite === 'rechts' ? ' scale(-1 1)' : '';
	return `
	<g transform="translate(${x} ${y})${spiegel}"><g class="arm ${seite}">
		<path class="glied" d="M0 0V${ober}"/>
		<g transform="translate(0 ${ober})"><g class="unterarm"><g class="spiel">
			<path class="glied" d="M0 0V${unter}"/>
			<g transform="translate(0 ${unter + 6})"><g class="hand">
				<g class="finger"><circle cx="-7.5" cy="6.5" r="4.4"/><circle cx="0" cy="10.5" r="4.4"/><circle cx="7.5" cy="6.5" r="4.4"/></g>
				<ellipse class="daumen" cx="9" cy="-3" rx="4.8" ry="3.6"/>
				<circle r="9.5"/>
			</g></g>
		</g></g></g>
	</g></g>`;
}

function bein(seite, x, { y = 186, lang = 35 } = {}) {
	const spiegel = seite === 'rechts' ? ' scale(-1 1)' : '';
	return `
	<g transform="translate(${x} ${y})${spiegel}"><g class="bein ${seite}">
		<path class="glied" d="M0 0V${lang}"/>
		<g transform="translate(0 ${lang}) scale(1.3)"><g class="schuh">
			<path d="M7 7V-3C7 -8 -1 -9 -5 -5C-12 -7 -23 -3 -23 7Z" fill="var(--akzent)"/>
			<path d="M-23 7C-23 0 -18 -3 -13 -3C-12 2 -13 5 -13 7Z" fill="#fff6ea"/>
			<path class="fein" d="M-9 -4l4 5M-4 -6l4 5" fill="none" stroke="#1c1340" stroke-width="2" stroke-linecap="round"/>
			<rect x="-25" y="5" width="34" height="6" rx="3" fill="#fff6ea"/>
		</g></g>
	</g></g>`;
}

const stern = (x, y, farbe, nr) =>
	`<g transform="translate(${x} ${y})"><path class="stern" style="--nr:${nr}" d="${STERN}" fill="${farbe}"/></g>`;
const blitz = (x, y, winkel, nr) =>
	`<g transform="translate(${x} ${y}) rotate(${winkel})"><path class="blitz" style="--nr:${nr}" d="${BLITZ}"/></g>`;
const schweiss = (x, y, winkel, nr) =>
	`<g transform="translate(${x} ${y}) rotate(${winkel})"><path class="schweiss" style="--nr:${nr}" d="${TROPFEN}"/></g>`;
const herz = (x, y, nr, gross = 1) =>
	`<g transform="translate(${x} ${y}) scale(${gross})"><path class="herz" style="--nr:${nr}" d="${HERZ}"/></g>`;
const fragezeichen = (x, y) => `
	<g transform="translate(${x} ${y})"><g class="frage">
		<path d="M-9 -14C-9 -28 11 -28 11 -14C11 -5 1 -5 1 5" fill="none" stroke="var(--glieder)" stroke-width="7" stroke-linecap="round"/>
		<circle cx="1" cy="18" r="4.5" fill="var(--glieder)"/>
	</g></g>`;
const zetts = (x, y) =>
	[[0, 0, 1], [16, -18, 1.4], [36, -36, 1.8]]
		.map(([dx, dy, s], nr) => `<g transform="translate(${x + dx} ${y + dy}) scale(${s})"><path class="zett" style="--nr:${nr}" d="M-5 -5H5L-5 5H5"/></g>`)
		.join('');
const sterne = () =>
	stern(6, 44, '#ffd53d', 0) + stern(216, 30, '#fff6ea', 1) + stern(-16, 122, '#ff8fa6', 2) +
	stern(236, 112, '#7ed3f2', 3) + stern(64, -22, '#fff6ea', 4) + stern(176, -26, '#ffd53d', 5);

// Der Rahmen, den jede Figur gleich hat: Schatten am Boden, Sprung, Feder, Beine, Oberteil.
function rahmen(art, id, { defs, beine, oberteil, schatten = 62, boden = '' }) {
	return `
<svg class="figur ${art}" data-stimmung="wartet" viewBox="-40 -44 300 288" aria-hidden="true">
	<defs>${defs}</defs>
	<ellipse class="bodenschatten" cx="110" cy="236" rx="${schatten}" ry="7"/>${boden}
	<g class="sprung"><g class="feder">
		<g class="beine">${beine}</g>
		<g class="oberteil"><g class="wipp">${oberteil}</g></g>
	</g></g>
</svg>`;
}

function figurZeichnen(art) {
	return FIGUREN[art].zeichnen(`${art[0]}${zaehler++}`);
}
