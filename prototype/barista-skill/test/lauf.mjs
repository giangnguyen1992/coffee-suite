// PROTOTYP: spielt jeden Fall mit und ohne Skill durch.
// node lauf.mjs <ausgabeordner> [mit|ohne|beide] [fall ...]
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { mkdtempSync } from 'node:fs';
import { faelle } from './faelle.mjs';

const hier = dirname(fileURLToPath(import.meta.url));
const [aus, welche = 'beide', ...nur] = process.argv.slice(2);
const modell = process.env.MODELL ?? 'claude-sonnet-5-6';
const leer = mkdtempSync(resolve(tmpdir(), 'bohnzo-'));

const grund = `Du bist Claude, der Assistent von Anthropic, in der Claude-App auf dem Handy. Heute ist der 23. Dezember 2026. Du sprichst mit Giang. Verbunden ist der Connector "bohnzo": Giangs private App für Espresso-Rezepte zu Hause (Fellow Espresso Series 1, Mühle DF64V). Seine Tools heißen mcp__bohnzo__*.`;

const claude = (args) => new Promise((ok, fehler) => {
  const p = execFile('claude', args, { cwd: leer, maxBuffer: 1e8 }, (e, out, err) => e ? fehler(new Error(err || out || e.message)) : ok(JSON.parse(out)));
  p.stdin.end();
});

async function lauf(name, mit) {
  const fall = faelle[name];
  const ziel = resolve(aus, name, mit ? 'with_skill' : 'without_skill');
  mkdirSync(resolve(ziel, 'outputs'), { recursive: true });
  const log = resolve(ziel, 'aufrufe.jsonl');
  if (existsSync(log)) rmSync(log);
  const skill = fall.skill ?? 'barista';
  const system = mit ? `${grund}\n\nDu hast den Skill "${skill}" geladen:\n\n${readFileSync(resolve(hier, '../skills', skill, 'SKILL.md'), 'utf8').replace(/^---[\s\S]*?---\n/, '')}` : grund;
  const mcp = JSON.stringify({ mcpServers: { bohnzo: { command: process.execPath, args: [resolve(hier, 'server.mjs')], env: { FALL: name, LOG: log } } } });
  const runden = []; let sitzung, text = '', tokens = 0, ms = 0;
  for (const satz of fall.gespraech) {
    const vorher = existsSync(log) ? readFileSync(log, 'utf8').split('\n').length - 1 : 0;
    const r = await claude(['-p', satz, '--model', modell, '--system-prompt', system, '--setting-sources', '', '--strict-mcp-config', '--mcp-config', mcp,
      '--tools', skill === 'bohne-anlegen' ? 'WebSearch,WebFetch' : '', '--allowedTools', 'mcp__bohnzo', 'WebSearch', 'WebFetch', '--output-format', 'json', ...(sitzung ? ['--resume', sitzung] : [])]);
    sitzung = r.session_id; ms += r.duration_ms; tokens += r.usage.output_tokens;
    const neu = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').slice(vorher).map((z) => JSON.parse(z)) : [];
    runden.push({ giang: satz, aufrufe: neu, claude: r.result });
    text += `**Giang:** ${satz}\n\n` + neu.map((a) => `> \`${a.tool}\` ${JSON.stringify(a.args)}${a.antwort.startsWith('Abgelehnt') ? ' → ' + a.antwort : ''}\n`).join('') + `\n**Claude:** ${r.result}\n\n---\n\n`;
  }
  writeFileSync(resolve(ziel, 'outputs/gespraech.md'), text);
  writeFileSync(resolve(ziel, 'runden.json'), JSON.stringify(runden, null, 2));
  writeFileSync(resolve(ziel, 'timing.json'), JSON.stringify({ total_tokens: tokens, duration_ms: ms, total_duration_seconds: ms / 1000 }));
  console.log('fertig', name, mit ? 'mit' : 'ohne', `${Math.round(ms / 1000)} s`);
}

const namen = nur.length ? nur : Object.keys(faelle);
const jobs = namen.flatMap((n) => [...(welche !== 'ohne' ? [[n, true]] : []), ...(welche !== 'mit' ? [[n, false]] : [])]);
for (const n of namen) {
  mkdirSync(resolve(aus, n), { recursive: true });
  writeFileSync(resolve(aus, n, 'eval_metadata.json'), JSON.stringify({ eval_name: n, prompt: faelle[n].titel + '\n\n' + faelle[n].gespraech.join('\n→ '), assertions: [] }, null, 2));
}
const arbeiter = async () => { for (let j; (j = jobs.shift()); ) await lauf(...j).catch((e) => console.log('FEHLER', j.join(' '), e.message.slice(0, 400))); };
await Promise.all(Array.from({ length: Number(process.env.PARALLEL ?? 8) }, arbeiter));
