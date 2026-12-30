import {
	envDateiLaden,
	freienPortVerlangen,
	simulierteFellowLesen
} from '../lib/server/environment.ts';
import { simulierteFellowStarten } from './index.ts';

envDateiLaden();
const adresse = simulierteFellowLesen();
if (adresse === null) {
	throw new Error('FELLOW_HOST fehlt, etwa FELLOW_HOST=http://localhost:4573');
}
const port = Number(adresse.slice(adresse.lastIndexOf(':') + 1));
await freienPortVerlangen(port);
await simulierteFellowStarten({ port, tempo: 'gemessen', uhr: Date.now });
console.log(`Die simulierte Fellow läuft auf ${adresse}`);
