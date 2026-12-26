import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout } from 'node:timers/promises';
import { expect, test } from 'vite-plus/test';
import { freienPortVerlangen } from '../src/lib/server/umgebung';
import { sperreNehmen } from './sperre';

test.each(['abgeschossen', 'fertig'])(
	'eine zweite Messung wartet, bis die erste %s ist',
	async (ende) => {
		const sperrport = await freienPortFinden();
		const erste = { ordner: '/erfunden/nebenan', port: 4999 };
		const halter = spawn(
			process.execPath,
			[
				'--input-type=module',
				'--eval',
				`import { sperreNehmen } from './messen/sperre.ts';
				await sperreNehmen(${JSON.stringify(erste)}, console.log, ${sperrport});
				console.log('hält');
				process.stdin.resume();`
			],
			{ stdio: ['pipe', 'pipe', 'inherit'] }
		);
		expect(String(await once(halter.stdout, 'data'))).toBe('hält\n');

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

async function freienPortFinden() {
	const server = createServer().listen(0, '127.0.0.1');
	await once(server, 'listening');
	const adresse = server.address();
	server.close();
	if (adresse === null || typeof adresse === 'string') throw new Error('Kein Port');
	return adresse.port;
}
