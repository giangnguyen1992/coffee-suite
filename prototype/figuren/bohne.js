// PROTOTYP, WEGWERFEN. Die neue Bohne als SVG. Alles, was sich einzeln bewegt, ist eine eigene Gruppe.
// Koordinaten wie in der App: Körpermitte bei x=110, Boden bei y=235.

const RUMPF = 'M112 12C160 12 190 58 188 110C186 162 154 198 108 198C62 198 32 160 32 108C32 56 64 12 112 12Z';
const LACHEN = 'M-36 -12Q0 -2 36 -12Q34 34 0 34Q-34 34 -36 -12Z';
const GRINSEN = 'M-34 -8Q0 6 36 -15Q30 28 -4 26Q-28 23 -34 -8Z';
const STERN = 'M0 -10L2.8 -2.8L10 0L2.8 2.8L0 10L-2.8 2.8L-10 0L-2.8 -2.8Z';
const BLITZ = 'M2 -11L-6 1H0L-2 11L7 -2H1Z';
const TROPFEN = 'M0 -9C6 0 5 7 0 7C-5 7 -6 0 0 -9Z';

let zaehler = 0;

function auge(id, seite, x, y, r, pupille) {
	const lid = r * 1.6;
	return `
	<g transform="translate(${x} ${y})"><g class="auge ${seite}" style="--r:${r}">
		<circle r="${r + 5}" fill="var(--kerbe)"/>
		<g clip-path="url(#${id}-a${seite[0]})">
			<circle r="${r}" fill="#fff"/>
			<g class="blick"><g class="irr"><g class="pupille">
				<circle r="${pupille}" fill="#1c1340"/>
				<circle class="fein" cx="${-pupille * 0.35}" cy="${-pupille * 0.4}" r="${pupille * 0.34}" fill="#fff"/>
				<circle class="fein" cx="${pupille * 0.36}" cy="${pupille * 0.36}" r="${pupille * 0.16}" fill="#fff"/>
			</g></g></g>
			<g class="blinzel"><g class="lid oben">
				<circle cy="${-(r + lid + 4)}" r="${lid}"/>
				<path class="schlafstrich" d="M${-r * 0.62} ${-(2 * r + 5) + r * 0.1}Q0 ${-(2 * r + 5) + r * 0.66} ${r * 0.62} ${-(2 * r + 5) + r * 0.1}"/>
			</g></g>
			<circle class="lid unten" cy="${r + lid + 4}" r="${lid}"/>
		</g>
	</g></g>`;
}

function arm(seite, x, y) {
	const spiegel = seite === 'rechts' ? ' scale(-1 1)' : '';
	return `
	<g transform="translate(${x} ${y})${spiegel}"><g class="arm ${seite}">
		<path class="glied" d="M0 0V26"/>
		<g transform="translate(0 26)"><g class="unterarm"><g class="spiel">
			<path class="glied" d="M0 0V24"/>
			<g transform="translate(0 30)"><g class="hand">
				<g class="finger"><circle cx="-7.5" cy="6.5" r="4.4"/><circle cx="0" cy="10.5" r="4.4"/><circle cx="7.5" cy="6.5" r="4.4"/></g>
				<ellipse class="daumen" cx="9" cy="-3" rx="4.8" ry="3.6"/>
				<circle r="9.5"/>
			</g></g>
		</g></g></g>
	</g></g>`;
}

function bein(seite, x) {
	const spiegel = seite === 'rechts' ? ' scale(-1 1)' : '';
	return `
	<g transform="translate(${x} 186)${spiegel}"><g class="bein ${seite}">
		<path class="glied" d="M0 0V35"/>
		<g transform="translate(0 35) scale(1.3)"><g class="schuh">
			<path d="M7 7V-3C7 -8 -1 -9 -5 -5C-12 -7 -23 -3 -23 7Z" fill="var(--schuh)"/>
			<path d="M-23 7C-23 0 -18 -3 -13 -3C-12 2 -13 5 -13 7Z" fill="#fff6ea"/>
			<path class="fein" d="M-9 -4l4 5M-4 -6l4 5" fill="none" stroke="#1c1340" stroke-width="2" stroke-linecap="round"/>
			<rect x="-25" y="5" width="34" height="6" rx="3" fill="#fff6ea"/>
		</g></g>
	</g></g>`;
}

function stern(x, y, farbe, nr) {
	return `<g transform="translate(${x} ${y})"><path class="stern" style="--nr:${nr}" d="${STERN}" fill="${farbe}"/></g>`;
}

function blitz(x, y, winkel, nr) {
	return `<g transform="translate(${x} ${y}) rotate(${winkel})"><path class="blitz" style="--nr:${nr}" d="${BLITZ}"/></g>`;
}

function bohne() {
	const id = `b${zaehler++}`;
	return `
<svg class="figur bohne" data-stimmung="wartet" viewBox="-40 -44 300 288" aria-hidden="true">
	<defs>
		<clipPath id="${id}-rumpf"><path d="${RUMPF}"/></clipPath>
		<clipPath id="${id}-al"><circle r="24"/></clipPath>
		<clipPath id="${id}-ar"><circle r="30"/></clipPath>
		<clipPath id="${id}-lachen"><path d="${LACHEN}"/></clipPath>
		<clipPath id="${id}-grinsen"><path d="${GRINSEN}"/></clipPath>
	</defs>
	<ellipse class="bodenschatten" cx="110" cy="236" rx="62" ry="7"/>
	<g class="sprung"><g class="feder">
		<g class="beine">${bein('links', 86)}${bein('rechts', 134)}</g>
		<g class="oberteil"><g class="wipp">
			<g class="extras hinten">
				${stern(6, 44, '#ffd53d', 0)}${stern(216, 30, '#fff6ea', 1)}${stern(-16, 122, '#ff8fa6', 2)}
				${stern(236, 112, '#7ed3f2', 3)}${stern(64, -22, '#fff6ea', 4)}${stern(176, -26, '#ffd53d', 5)}
			</g>
			<g class="rumpf">
				<path d="${RUMPF}" fill="var(--schatten)"/>
				<g clip-path="url(#${id}-rumpf)">
					<ellipse cx="95" cy="95" rx="80" ry="98" fill="var(--haut)"/>
					<g class="fein" fill="var(--schatten)" opacity=".55">
						<circle cx="58" cy="152" r="4"/><circle cx="76" cy="174" r="3"/><circle cx="142" cy="172" r="4"/>
						<circle cx="48" cy="128" r="2.5"/><circle cx="122" cy="186" r="3"/><circle cx="96" cy="166" r="2"/>
					</g>
					<path d="M52 80Q58 46 86 31" fill="none" stroke="#fff6ea" stroke-width="9" stroke-linecap="round" opacity=".4"/>
					<circle class="fein" cx="47" cy="100" r="5" fill="#fff6ea" opacity=".4"/>
				</g>
				<path d="M117 12C101 26 124 38 108 54" fill="none" stroke="var(--kerbe)" stroke-width="9" stroke-linecap="round"/>
				<path class="fein" d="M123 15C109 27 130 38 115 52" fill="none" stroke="#fff6ea" stroke-width="2.5" stroke-linecap="round" opacity=".3"/>
			</g>
			<g transform="translate(116 14)"><g class="tolle">
				<path d="M0 0C-4 -19 16 -29 22 -17C26 -7 12 -5 12 -13" fill="none" stroke="var(--kerbe)" stroke-width="7" stroke-linecap="round"/>
			</g></g>
			<g class="gesicht">
				<ellipse class="backe" cx="50" cy="126" rx="12" ry="7.5"/>
				<ellipse class="backe" cx="172" cy="122" rx="12" ry="7.5"/>
				${auge(id, 'links', 80, 86, 24, 10)}
				${auge(id, 'rechts', 135, 80, 30, 12.5)}
				<g transform="translate(78 50)"><path class="braue links" d="M-17 2Q-2 -9 16 -1"/></g>
				<g transform="translate(138 37)"><path class="braue rechts" d="M-18 -1Q2 -10 20 3"/></g>
				<g transform="translate(108 140)">
					<g class="mund m-grinsen">
						<path d="${GRINSEN}" fill="#1c1340"/>
						<ellipse cx="2" cy="27" rx="17" ry="11" fill="#ff5f6d" clip-path="url(#${id}-grinsen)"/>
					</g>
					<g class="mund m-staunen">
						<ellipse cx="2" cy="6" rx="11" ry="14" fill="#1c1340"/>
						<ellipse cx="2" cy="14" rx="6" ry="4.5" fill="#ff5f6d"/>
					</g>
					<g class="mund m-schief">
						<path class="strich" d="M-12 8Q4 -5 22 3"/><path class="strich" d="M22 3q5 -1 5 -7" stroke-width="5"/>
					</g>
					<g class="mund m-lachen">
						<path d="${LACHEN}" fill="#1c1340"/>
						<ellipse cx="0" cy="30" rx="20" ry="13" fill="#ff5f6d" clip-path="url(#${id}-lachen)"/>
					</g>
					<g class="mund m-wellig">
						<path class="strich" d="M-26 6q6.5 -11 13 0t13 0t13 0t13 0" stroke-width="6.5"/>
					</g>
					<g class="mund m-schlaf">
						<ellipse cx="0" cy="4" rx="6.5" ry="7.5" fill="#1c1340"/>
						<g transform="translate(5 2)"><g class="blase">
							<circle cx="12" cy="-6" r="13" fill="#bfe3f5" stroke="#fff" stroke-width="2" opacity=".9"/>
							<path d="M6 -13q4 -4 9 -3" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
						</g></g>
					</g>
				</g>
			</g>
			<g class="arme">${arm('links', 40, 118)}${arm('rechts', 181, 116)}</g>
			<g class="extras">
				${blitz(12, 34, -24, 0)}${blitz(208, 20, 26, 1)}${blitz(226, 98, 12, 2)}${blitz(-8, 104, -12, 3)}
				<g transform="translate(200 -4)"><g class="frage">
					<path d="M-9 -14C-9 -28 11 -28 11 -14C11 -5 1 -5 1 5" fill="none" stroke="var(--glieder)" stroke-width="7" stroke-linecap="round"/>
					<circle cx="1" cy="18" r="4.5" fill="var(--glieder)"/>
				</g></g>
				<g transform="translate(26 44) rotate(135)"><path class="schweiss" style="--nr:0" d="${TROPFEN}"/></g>
				<g transform="translate(198 36) rotate(-135)"><path class="schweiss" style="--nr:1" d="${TROPFEN}"/></g>
				<g transform="translate(12 78) rotate(100)"><path class="schweiss" style="--nr:2" d="${TROPFEN}"/></g>
				<g transform="translate(178 8)"><path class="zett" style="--nr:0" d="M-5 -5H5L-5 5H5"/></g>
				<g transform="translate(194 -10) scale(1.4)"><path class="zett" style="--nr:1" d="M-5 -5H5L-5 5H5"/></g>
				<g transform="translate(214 -28) scale(1.8)"><path class="zett" style="--nr:2" d="M-5 -5H5L-5 5H5"/></g>
			</g>
		</g></g>
	</g></g>
</svg>`;
}
