// PROTOTYP, WEGWERFEN. Seite zum Anschauen der fünf Figuren.
const STIMMUNGEN = [
	['wartet', 'wartet'],
	['laeuft', 'Shot läuft'],
	['fragt', 'fragt'],
	['sieg', 'Sieg'],
	['pech', 'Pech'],
	['schlaeft', 'schläft']
];
const ANSICHTEN = [
	['bande', 'Alle fünf'],
	['buehne', 'Bühne'],
	['alle', 'Alle Stimmungen'],
	['vergleich', 'Vorher und nachher'],
	['klein', 'Kleine Größen']
];
const FEDERN = [
	{ transform: 'none' },
	{ transform: 'scale(1.06, 0.91)', offset: 0.26 },
	{ transform: 'scale(0.95, 1.07)', offset: 0.6 },
	{ transform: 'scale(1.02, 0.98)', offset: 0.82 },
	{ transform: 'none' }
];
const ARTEN = Object.keys(FIGUREN);

const frage = new URLSearchParams(location.search);
const zustand = {
	ansicht: frage.get('ansicht') ?? 'bande',
	figur: frage.get('figur') ?? ARTEN[0],
	stimmung: frage.get('stimmung') ?? 'wartet',
	thema: frage.get('thema') ?? 'light',
	still: frage.get('still') === '1'
};
const buehne = document.querySelector('#buehne');

function figur({ art = zustand.figur, stimmung = 'wartet', still = zustand.still, klein = false, lebt = true } = {}) {
	const halter = document.createElement('span');
	halter.className = 'halter';
	halter.innerHTML = figurZeichnen(art);
	const svg = halter.firstElementChild;
	svg.art = art;
	svg.dataset.stimmung = stimmung;
	svg.classList.toggle('still', still);
	svg.classList.toggle('klein', klein);
	svg.classList.toggle('lebt', lebt && !still);
	return halter;
}

function stimmungSetzen(svg, stimmung) {
	if (svg.dataset.stimmung === stimmung) return;
	mackeBeenden(svg);
	svg.dataset.stimmung = stimmung;
	if (!svg.classList.contains('still')) svg.querySelector('.feder').animate(FEDERN, { duration: 420, easing: 'ease-out' });
}

function mackeBeenden(svg) {
	for (const klasse of [...svg.classList]) if (klasse.startsWith('macke-')) svg.classList.remove(klasse);
	clearTimeout(svg.mackenuhr);
	if (svg === document.querySelector('#held svg')) melden(null);
}

function mackeSpielen(svg, name) {
	if (svg.dataset.stimmung !== 'wartet' || svg.classList.contains('still')) return;
	mackeBeenden(svg);
	svg.classList.add(`macke-${name}`);
	svg.letzteMacke = name;
	if (svg === document.querySelector('#held svg')) melden(name);
	svg.mackenuhr = setTimeout(() => mackeBeenden(svg), FIGUREN[svg.art].macken[name]);
}

// Jede lebende Figur macht beim Warten alle paar Sekunden von selbst eine Macke.
function mackenStarten(svg) {
	const warten = () => 2600 + Math.random() * 3200;
	const naechste = () => {
		if (!svg.isConnected || svg.stumm) return;
		const frei = Object.keys(FIGUREN[svg.art].macken).filter((name) => name !== svg.letzteMacke);
		const laeuft = [...svg.classList].some((klasse) => klasse.startsWith('macke-'));
		if (!laeuft && frei.length) mackeSpielen(svg, frei[Math.floor(Math.random() * frei.length)]);
		setTimeout(naechste, warten() + 1500);
	};
	setTimeout(naechste, warten());
}

function melden(macke) {
	const stand = document.querySelector('#stand');
	if (stand) stand.textContent = `${FIGUREN[zustand.figur].name} · Stimmung: ${zustand.stimmung} · Macke: ${macke ?? 'keine'} · ${zustand.still ? 'ruhig' : 'bewegt'}`;
}

function knopf(text, tun, gedrueckt = false) {
	const k = document.createElement('button');
	k.textContent = text;
	k.setAttribute('aria-pressed', String(gedrueckt));
	k.addEventListener('click', tun);
	return k;
}

function stimmungsknoepfe(figuren) {
	const reihe = document.createElement('div');
	reihe.className = 'reihe stimmungen';
	for (const [stimmung, name] of STIMMUNGEN) {
		reihe.append(
			knopf(name, () => {
				zustand.stimmung = stimmung;
				for (const svg of figuren()) stimmungSetzen(svg, stimmung);
				for (const k of reihe.children) k.setAttribute('aria-pressed', String(k.textContent === name));
				melden(null);
				adresseSchreiben();
			}, stimmung === zustand.stimmung)
		);
	}
	return reihe;
}

const BAUEN = {
	bande() {
		const boden = document.createElement('div');
		boden.className = 'boden breit';
		for (const art of ARTEN) {
			const platz = document.createElement('figure');
			platz.className = 'platz';
			platz.append(figur({ art, stimmung: zustand.stimmung }));
			platz.insertAdjacentHTML('beforeend', `<figcaption>${FIGUREN[art].name}</figcaption>`);
			boden.append(platz);
		}
		buehne.append(boden, stimmungsknoepfe(() => boden.querySelectorAll('svg')));
	},
	buehne() {
		const held = figur({ stimmung: zustand.stimmung });
		held.id = 'held';
		const boden = document.createElement('div');
		boden.className = 'boden';
		boden.append(held);
		const wahl = document.createElement('div');
		wahl.className = 'reihe';
		for (const art of ARTEN) wahl.append(knopf(FIGUREN[art].name, () => ((zustand.figur = art), zeigen()), art === zustand.figur));
		const macken = document.createElement('div');
		macken.className = 'reihe klein';
		macken.append('Macken beim Warten: ');
		for (const name of Object.keys(FIGUREN[zustand.figur].macken)) macken.append(knopf(name, () => mackeSpielen(held.firstElementChild, name)));
		const stand = document.createElement('p');
		stand.id = 'stand';
		buehne.append(wahl, boden, stimmungsknoepfe(() => [held.firstElementChild]), macken, stand);
		melden(null);
	},
	alle() {
		const raster = document.createElement('div');
		const nur = frage.get('nur');
		raster.className = nur ? 'raster' : 'raster sechs';
		for (const art of ARTEN.filter((art) => !nur || art === nur)) {
			for (const [stimmung, name] of STIMMUNGEN) {
				const karte = document.createElement('figure');
				karte.append(figur({ art, stimmung, lebt: false }));
				karte.insertAdjacentHTML('beforeend', `<figcaption>${name}</figcaption>`);
				raster.append(karte);
			}
		}
		buehne.append(raster);
	},
	vergleich() {
		const raster = document.createElement('div');
		raster.className = 'raster paare';
		for (const [stimmung, name] of STIMMUNGEN) {
			const karte = document.createElement('figure');
			const paar = document.createElement('div');
			paar.className = 'paar';
			paar.innerHTML = `<span class="halter">${alteBohne(stimmung)}</span>`;
			paar.append(figur({ art: 'bohne', stimmung }));
			karte.append(paar);
			karte.insertAdjacentHTML('beforeend', `<figcaption>${name}: heute · neu</figcaption>`);
			raster.append(karte);
		}
		buehne.append(raster);
	},
	klein() {
		for (const [flaeche, name] of [['tafel', 'Auf der Tafel'], ['haupt', 'Auf Gelb'], ['grund', 'Auf dem Grund']]) {
			const streifen = document.createElement('section');
			streifen.className = `streifen ${flaeche}`;
			streifen.insertAdjacentHTML('beforeend', `<h2>${name}</h2>`);
			for (const groesse of [28, 40, 56, 88]) {
				const zeile = document.createElement('div');
				zeile.className = 'zeile';
				zeile.style.setProperty('--groesse', `${groesse}px`);
				zeile.insertAdjacentHTML('beforeend', `<small>${groesse} px</small>`);
				for (const art of ARTEN) for (const stimmung of ['wartet', 'sieg', 'pech']) zeile.append(figur({ art, stimmung, still: true, klein: true }));
				streifen.append(zeile);
			}
			buehne.append(streifen);
		}
	}
};

function adresseSchreiben() {
	const neu = new URLSearchParams({ ansicht: zustand.ansicht, figur: zustand.figur, stimmung: zustand.stimmung, thema: zustand.thema });
	if (zustand.still) neu.set('still', '1');
	history.replaceState(null, '', `?${neu}`);
}

function zeigen() {
	document.documentElement.style.colorScheme = zustand.thema;
	buehne.replaceChildren();
	buehne.className = `buehne ${zustand.ansicht}`;
	BAUEN[zustand.ansicht]();
	for (const svg of buehne.querySelectorAll('.figur.lebt')) mackenStarten(svg);
	document.querySelector('#name').textContent = ANSICHTEN.find(([kurz]) => kurz === zustand.ansicht)[1];
	document.querySelector('[data-tun=thema]').textContent = zustand.thema === 'light' ? 'Hell' : 'Dunkel';
	document.querySelector('[data-tun=bewegung]').textContent = zustand.still ? 'Ruhig' : 'Bewegt';
	adresseSchreiben();
}

function blaettern(schritt) {
	const i = ANSICHTEN.findIndex(([kurz]) => kurz === zustand.ansicht);
	zustand.ansicht = ANSICHTEN[(i + schritt + ANSICHTEN.length) % ANSICHTEN.length][0];
	zeigen();
}

const TUN = {
	zurueck: () => blaettern(-1),
	vor: () => blaettern(1),
	thema: () => ((zustand.thema = zustand.thema === 'light' ? 'dark' : 'light'), zeigen()),
	bewegung: () => ((zustand.still = !zustand.still), zeigen())
};
document.querySelector('#leiste').addEventListener('click', (e) => TUN[e.target.dataset.tun]?.());
addEventListener('keydown', (e) => {
	if (e.key === 'ArrowLeft') blaettern(-1);
	if (e.key === 'ArrowRight') blaettern(1);
	if (e.key === 'h') document.querySelector('#leiste').hidden ^= true;
});

// Für den Film: ?film=1 blendet die Leiste aus. filmSpielen() zeigt Macken und dann alle Stimmungen.
if (frage.get('film') === '1') {
	document.querySelector('#leiste').hidden = true;
	document.documentElement.classList.add('film');
}
window.filmSpielen = async (macken = [], pause = 2800) => {
	const warte = (ms) => new Promise((fertig) => setTimeout(fertig, ms));
	const tippe = (name) => [...document.querySelectorAll('.stimmungen button')].find((k) => k.textContent === name).click();
	const figuren = [...buehne.querySelectorAll('.figur')];
	for (const svg of figuren) svg.stumm = true;
	await warte(700);
	for (const runde of macken) {
		figuren.forEach((svg, i) => runde[i % runde.length] && mackeSpielen(svg, runde[i % runde.length]));
		await warte(2600);
	}
	for (const [, name] of STIMMUNGEN.slice(1)) {
		tippe(name);
		await warte(pause);
	}
	tippe('wartet');
	await warte(1000);
};

zeigen();
