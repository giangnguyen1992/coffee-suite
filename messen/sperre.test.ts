import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout } from 'node:timers/promises';
import { expect, test } from 'vite-plus/test';
import { freienPortVerlangen } from '../src/lib/server/environment';
import { sperreNehmen } from './sperre';

const AUCH_UNTER_LAST = { timeout: 60_000 };

test.each(['abgeschossen', 'fertig'])(
	'eine zweite Messung wartet, bis die erste %s ist',
	AUCH_UNTER_LAST,
	async (ende) => {
		const erste = { ordner: '/erfunden/nebenan', port: 4999 };
		const halter = spawn(
			process.execPath,
			[
				'--input-type=module',
				'--eval',
				`import { once } from 'node:events';
				import { createServer } from 'node:net';
				import { sperreNehmen } from './messen/sperre.ts';
				const sucher = createServer().listen(0, '127.0.0.1');
				await once(sucher, 'listening');
				const { port } = sucher.address();
				sucher.close();
				await once(sucher, 'close');
				await sperreNehmen(${JSON.stringify(erste)}, console.log, port);
				console.log(port);
				process.stdin.resume();`
			],
			{ stdio: ['pipe', 'pipe', 'inherit'] }
		);
		const sperrport = Number(String(await once(halter.stdout, 'data')));
		expect(sperrport).toBeGreaterThan(0);

		const meldung = Promise.withResolvers<string>();
		const genommen = sperreNehmen(
			{ ordner: '/erfunden/hier', port: 5999 },
			meldung.resolve,
			sperrport
		);
		expect(await meldung.promise).toBe('Warte auf die Messung in /erfunden/nebenan auf Port 4999');
		expect(await Promise.race([genommen, setTimeout(100, 'wartet noch')])).toBe('wartet noch');

		if (ende === 'fertig') halter.stdin.end();
		else halter.kill('SIGKILL');
		await genommen;
		await expect(freienPortVerlangen(sperrport)).rejects.toThrow('ist belegt');
	}
);
