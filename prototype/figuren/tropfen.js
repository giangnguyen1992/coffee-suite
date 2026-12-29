// PROTOTYP, WEGWERFEN. Der Milchtropfen: schreckhaft, naiv. Riesige Kulleraugen, kleiner Mund, wabbelt, spritzt.
{
	const RUMPF = 'M118 4C124 34 158 66 176 100C198 142 172 198 110 198C48 198 22 142 44 100C58 72 96 44 108 22C111 16 114 8 118 4Z';
	const LACHEN = 'M-14 -4Q0 2 14 -4Q12 14 0 14Q-12 14 -14 -4Z';
	const HEULEN = 'M-15 11Q-13 -9 0 -9Q13 -9 15 11Q0 4 -15 11Z';
	const wasser = (r) => `<g class="wasser gleitet"><ellipse cy="${r * 0.95}" rx="${r}" ry="${r * 0.5}"/></g>`;
	const spritzer = (x, y, winkel, nr) =>
		`<g transform="translate(${x} ${y}) rotate(${winkel})"><path class="spritzer" style="--nr:${nr}" d="${TROPFEN}"/></g>`;

	FIGUREN.tropfen = {
		name: 'Milchtropfen',
		macken: { erschrecken: 1400, umschauen: 1900, wabbeln: 1500, blubbern: 1900, winken: 1900 },
		zeichnen: (id) =>
			rahmen('tropfen', id, {
				schatten: 64,
				boden: `<ellipse class="pfuetze gleitet" cx="110" cy="235" rx="50" ry="6"/>`,
				defs: `
					<clipPath id="${id}-rumpf"><path d="${RUMPF}"/></clipPath>
					${augenclips(id, 26, 26)}
					<clipPath id="${id}-lachen"><path d="${LACHEN}"/></clipPath>
					<clipPath id="${id}-heulen"><path d="${HEULEN}"/></clipPath>`,
				beine: bein('links', 90) + bein('rechts', 130),
				oberteil: `
			<g class="extras hinten">${sterne()}</g>
			<g class="rumpf">
				<path d="${RUMPF}" fill="var(--schatten)" stroke="var(--rand)" stroke-width="3.5" stroke-linejoin="round"/>
				<g clip-path="url(#${id}-rumpf)">
					<ellipse cx="94" cy="104" rx="76" ry="104" fill="var(--haut)"/>
					<path d="M60 100Q68 74 90 54" fill="none" stroke="var(--schatten)" stroke-width="8" stroke-linecap="round" opacity=".7"/>
					<circle class="fein" cx="55" cy="118" r="4.5" fill="var(--schatten)" opacity=".7"/>
				</g>
			</g>
			<g class="gesicht">
				<ellipse class="backe" cx="56" cy="152" rx="13" ry="8"/>
				<ellipse class="backe" cx="164" cy="152" rx="13" ry="8"/>
				<path class="strom" style="--nr:0" d="M76 148C72 168 76 184 78 195"/>
				<path class="strom" style="--nr:1" d="M144 148C148 168 144 184 142 195"/>
				${auge(id, 'links', 84, 122, 26, 15, { ring: 4, glanz: 1.25, drin: wasser(26) })}
				${auge(id, 'rechts', 136, 122, 26, 15, { ring: 4, glanz: 1.25, drin: wasser(26) })}
				<g transform="translate(82 86)"><path class="braue links" d="M-9 2Q0 -4 9 0"/></g>
				<g transform="translate(138 86)"><path class="braue rechts" d="M-9 0Q0 -4 9 2"/></g>
				<g transform="translate(110 163)">
					<g class="mund m-wartet"><path class="strich" d="M-7 1q3.5 -5 7 0t7 0" stroke-width="5"/></g>
					<g class="mund m-laeuft m-schlaeft"><ellipse rx="6" ry="7" fill="#1c1340"/><ellipse cy="3.5" rx="3.5" ry="2.5" fill="#ff5f6d"/></g>
					<g class="mund m-fragt"><circle cx="-4" r="4.2" fill="#1c1340"/></g>
					<g class="mund m-sieg">
						<path d="${LACHEN}" fill="#1c1340"/>
						<ellipse cx="0" cy="13" rx="9" ry="5.5" fill="#ff5f6d" clip-path="url(#${id}-lachen)"/>
					</g>
					<g class="mund m-pech">
						<path d="${HEULEN}" fill="#1c1340"/>
						<ellipse cx="0" cy="9" rx="8" ry="5" fill="#ff5f6d" clip-path="url(#${id}-heulen)"/>
					</g>
					<g class="mund m-blubbern">
						<ellipse rx="5" ry="6" fill="#1c1340"/>
						<g transform="translate(4 -2)"><g class="blase">
							<circle cx="12" cy="-6" r="13" fill="#fff" stroke="var(--rand)" stroke-width="2.5" opacity=".95"/>
							<path d="M6 -13q4 -4 9 -3" fill="none" stroke="var(--schatten)" stroke-width="2.5" stroke-linecap="round"/>
						</g></g>
					</g>
				</g>
			</g>
			<g class="arme">${arm('links', 36, 140, { ober: 26, unter: 26 })}${arm('rechts', 184, 140, { ober: 26, unter: 26 })}</g>
			<g class="extras">
				${spritzer(20, 150, 100, 0)}${spritzer(200, 146, -100, 1)}${spritzer(26, 96, 130, 2)}${spritzer(196, 92, -130, 3)}${spritzer(84, 6, 160, 4)}${spritzer(150, 10, -160, 5)}
				<g transform="translate(196 16)"><g class="ausruf">
					<path d="M0 -22V2" stroke="var(--glieder)" stroke-width="8" stroke-linecap="round"/><circle cy="16" r="5" fill="var(--glieder)"/>
				</g></g>
				${fragezeichen(200, 14)}
				${zetts(172, 30)}
			</g>`
			})
	};
}
