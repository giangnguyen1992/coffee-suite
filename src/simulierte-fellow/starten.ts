import { loadEnvFile, readSimulatedFellow, requireFreePort } from '../lib/server/environment.ts';
import { simulierteFellowStarten } from './index.ts';

loadEnvFile();
const adresse = readSimulatedFellow();
if (adresse === null) {
	throw new Error('FELLOW_HOST fehlt, etwa FELLOW_HOST=http://localhost:4573');
}
const port = Number(adresse.slice(adresse.lastIndexOf(':') + 1));
await requireFreePort(port);
await simulierteFellowStarten({ port, tempo: 'gemessen', uhr: Date.now });
console.log(`Die simulierte Fellow läuft auf ${adresse}`);
