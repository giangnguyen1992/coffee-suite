// PROTOTYP, WEGWERFEN. Seite zum Anschauen der Probefigur.
const STIMMUNGEN = [
	['wartet', 'wartet'],
	['laeuft', 'Shot läuft'],
	['fragt', 'fragt'],
	['sieg', 'Sieg'],
	['pech', 'Pech'],
	['schlaeft', 'schläft']
];
const MACKEN = { umschauen: 1800, zucken: 900, tippeln: 2100, winken: 2300, augenzucken: 1000, huepfer: 650 };
const ANSICHTEN = [
	['buehne', 'Bühne'],
	['alle', 'Alle sechs'],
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

const frage = new URLSearchParams(location.search);
const zustand = {
	ansicht: frage.get('ansicht') ?? 'buehne',
	stimmung: frage.get('stimmung') ?? 'wartet',
	thema: frage.get('thema') ?? 'light',
	still: frage.get('still') === '1',
	macke: null
};
const buehne = document.querySelector('#buehne');

function figur({ stimmung = 'wartet', still = zustand.still, klein = false, lebt = true } = {}) {
	const halter = document.createElement('span');
	halter.className = 'halter';
	halter.innerHTML = bohne();
	const svg = halter.firstElementChild;
	svg.dataset.stimmung = stimmung;
	svg.style.setProperty('--takt', (Math.random() * 4).toFixed(2));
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
	for (const name of Object.keys(MACKEN)) svg.classList.remove(`macke-${name}`);
	clearTimeout(svg.mackenuhr);
	if (svg === document.querySelector('#held svg')) melden(null);
}

function mackeSpielen(svg, name) {
	if (svg.dataset.stimmung !== 'wartet' || svg.classList.contains('still')) return;
	mackeBeenden(svg);
	svg.classList.add(`macke-${name}`);
	svg.letzteMacke = name;
	if (svg === document.querySelector('#held svg')) melden(name);
	svg.mackenuhr = setTimeout(() => mackeBeenden(svg), MACKEN[name]);
}

// Jede lebende Figur macht beim Warten alle paar Sekunden von selbst eine Macke.
function mackenStarten(svg) {
	const warten = () => 2400 + Math.random() * 2600;
	const naechste = () => {
		if (!svg.isConnected) return;
		const frei = Object.keys(MACKEN).filter((name) => name !== svg.letzteMacke);
		const laeuft = Object.keys(MACKEN).some((name) => svg.classList.contains(`macke-${name}`));
		if (!laeuft) mackeSpielen(svg, frei[Math.floor(Math.random() * frei.length)]);
		setTimeout(naechste, warten() + 1500);
	};
	setTimeout(naechste, warten());
}

function melden(macke) {
	zustand.macke = macke;
	const stand = document.querySelector('#stand');
	if (stand) stand.textContent = `Stimmung: ${zustand.stimmung} · Macke: ${macke ?? 'keine'} · ${zustand.still ? 'ruhig' : 'bewegt'}`;
}

function knopf(text, tun, gedrueckt = false) {
	const k = document.createElement('button');
	k.textContent = text;
	k.setAttribute('aria-pressed', String(gedrueckt));
	k.addEventListener('click', tun);
	return k;
}

const BAUEN = {
	buehne() {
		const held = figur({ stimmung: zustand.stimmung });
		held.id = 'held';
		const boden = document.createElement('div');
		boden.className = 'boden';
		boden.append(held);
		const stimmungen = document.createElement('div');
		stimmungen.className = 'reihe';
		for (const [stimmung, name] of STIMMUNGEN) {
			stimmungen.append(
				knopf(name, () => {
					zustand.stimmung = stimmung;
					stimmungSetzen(held.firstElementChild, stimmung);
					for (const k of stimmungen.children) k.setAttribute('aria-pressed', String(k.textContent === name));
					melden(null);
					adresseSchreiben();
				}, stimmung === zustand.stimmung)
			);
		}
		const macken = document.createElement('div');
		macken.className = 'reihe klein';
		macken.append('Macken beim Warten: ');
		for (const name of Object.keys(MACKEN)) macken.append(knopf(name, () => mackeSpielen(held.firstElementChild, name)));
		const stand = document.createElement('p');
		stand.id = 'stand';
		buehne.append(boden, stimmungen, macken, stand);
		melden(null);
	},
	alle() {
		const raster = document.createElement('div');
		raster.className = 'raster';
		for (const [stimmung, name] of STIMMUNGEN) {
			const karte = document.createElement('figure');
			karte.append(figur({ stimmung }));
			karte.insertAdjacentHTML('beforeend', `<figcaption>${name}</figcaption>`);
			raster.append(karte);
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
			paar.append(figur({ stimmung }));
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
				for (const [stimmung] of STIMMUNGEN) zeile.append(figur({ stimmung, still: true, klein: true }));
				streifen.append(zeile);
			}
			buehne.append(streifen);
		}
	}
};

function adresseSchreiben() {
	const neu = new URLSearchParams({ ansicht: zustand.ansicht, stimmung: zustand.stimmung, thema: zustand.thema });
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

// Für den Film: ?film=1 spielt alle Stimmungen der Reihe nach, mit zwei Macken am Anfang.
if (frage.get('film') === '1') {
	document.querySelector('#leiste').hidden = true;
	document.documentElement.classList.add('film');
}
window.filmSpielen = async (pause = 2600) => {
	const held = document.querySelector('#held svg');
	const warte = (ms) => new Promise((fertig) => setTimeout(fertig, ms));
	const tippe = (name) => [...document.querySelectorAll('.reihe button')].find((k) => k.textContent === name).click();
	await warte(900);
	mackeSpielen(held, 'winken');
	await warte(2500);
	mackeSpielen(held, 'zucken');
	await warte(1500);
	for (const [, name] of STIMMUNGEN.slice(1)) {
		tippe(name);
		await warte(pause);
	}
	tippe('wartet');
	await warte(1200);
};

zeigen();
