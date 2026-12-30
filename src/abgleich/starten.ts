import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { ECHTE_FELLOW } from '../lib/server/environment.ts';
import { abgleichen } from './index.ts';

const { argv, env, stdin, stdout } = process;
const abbruch = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => abbruch.abort());

const istBestanden = await abgleichen({
	argumente: argv.slice(2),
	echteAdresse: ECHTE_FELLOW,
	ordner: join(homedir(), 'Desktop/fellow-test'),
	umgebung: env,
	abbruch: abbruch.signal,
	terminal: {
		istTerminal: stdin.isTTY && stdout.isTTY,
		zeigen: (zeile) => console.log(zeile),
		fragen: (frage) =>
			new Promise((antworten) => {
				const eingabe = createInterface({ input: stdin, output: stdout });
				eingabe.once('close', () => antworten(''));
				eingabe.question(frage, (antwort) => {
					antworten(antwort);
					eingabe.close();
				});
			})
	}
});
process.exitCode = istBestanden ? 0 : 1;
