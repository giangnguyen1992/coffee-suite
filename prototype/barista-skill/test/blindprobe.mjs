// PROTOTYP: baut aus einem Durchgang eine Blindprobe als einzelne HTML-Datei.
// node blindprobe.mjs <ordner mit den Fällen> <ziel.html>
import { readFileSync, writeFileSync } from 'node:fs';
import { faelle } from './faelle.mjs';
const [ordner, ziel] = process.argv.slice(2);
const auswahl = ['letzter-shot', 'komischer-shot', 'zu-sauer-96-grad', 'helena-sagt', 'was-ganz-anderes', 'zwei-sekunden', 'neue-bohne'];
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[(.+?)\]\(.+?\)/g, '<u>$1</u>').replace(/https?:\/\/\S+/g, '<u>Link</u>').replace(/`(.+?)`/g, '$1');
const md = (t) => t.split(/\n\s*\n/).map((b) => {
  const z = b.trim().split('\n');
  if (z[0].startsWith('|')) return '<table>' + z.filter((x) => !/^\|[\s:|-]+\|$/.test(x)).map((x) => '<tr>' + x.split('|').slice(1, -1).map((c) => `<td>${inline(c.trim())}</td>`).join('') + '</tr>').join('') + '</table>';
  return '<p>' + z.map((x) => inline(x.replace(/^\s*[-*] /, '• ').replace(/^#+ /, ''))).join('<br>') + '</p>';
}).join('');
const daten = auswahl.map((name) => {
  const lies = (art) => JSON.parse(readFileSync(`${ordner}/${name}/${art}/runden.json`, 'utf8')).map((r) => `<div class="ich">${esc(r.giang)}</div><div class="er">${md(r.claude)}</div>`).join('');
  const paar = [{ s: 1, h: lies('with_skill') }, { s: 0, h: lies('without_skill') }];
  if (Math.random() < 0.5) paar.reverse();
  return { name, titel: faelle[name].titel, paar };
});
writeFileSync(ziel, `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Blindprobe: Welcher Barista?</title>
<style>
:root{color-scheme:light dark;--r:light-dark(#c2185b,#ff6f9f);--f:light-dark(#fff7f4,#1d1416);--k:light-dark(#fff,#2a1e21);--l:light-dark(#ead9d5,#4a373c)}
body{font:16px/1.5 system-ui;background:var(--f);margin:0 auto;padding:24px;max-width:1200px}
h1{margin:0 0 4px;font-size:26px}h2{margin:48px 0 12px;font-size:20px}
.paar{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}@media(max-width:760px){.paar{grid-template-columns:1fr}}
.karte{background:var(--k);border:2px solid var(--l);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:10px}
.karte.gewaehlt{border-color:var(--r)}.karte h3{margin:0;font-size:15px;opacity:.7}
.ich{align-self:flex-end;background:var(--r);color:light-dark(#fff,#1d1416);padding:8px 14px;border-radius:16px 16px 4px;max-width:80%}
.er p{margin:0 0 8px}table{border-collapse:collapse;margin:0 0 8px;font-size:14px}td{border:1px solid var(--l);padding:4px 8px}
.wahl{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}button{font:inherit;padding:10px 18px;border-radius:999px;border:2px solid var(--l);background:var(--k);color:inherit;cursor:pointer}
button[aria-pressed=true],#fertig{background:var(--r);border-color:var(--r);color:light-dark(#fff,#1d1416)}
input{font:inherit;flex:1;min-width:220px;padding:10px 14px;border-radius:12px;border:2px solid var(--l);background:var(--k);color:inherit}
textarea{width:100%;height:200px;font:14px/1.4 ui-monospace,monospace;box-sizing:border-box;margin-top:12px}
</style>
<h1>Welcher ist der bessere Barista?</h1><p>Die Shots sind erfunden. Links und rechts sind bei jedem Fall neu gemischt. Aufgelöst wird am Ende.</p>
<main></main><h2>Fertig?</h2><button id="fertig">Auflösen und kopieren</button><div id="aus"></div>
<script>
const daten=${JSON.stringify(daten).replace(/</g, '\\u003c')};const wahl={};
document.querySelector('main').innerHTML=daten.map((d,i)=>'<h2>'+(i+1)+'. '+d.titel+'</h2><div class="paar">'+d.paar.map((p,j)=>'<div class="karte" id="k'+i+j+'"><h3>Barista '+'AB'[j]+'</h3>'+p.h+'</div>').join('')+'</div><div class="wahl">'+['A ist besser','B ist besser','gleich gut'].map((t,j)=>'<button data-i="'+i+'" data-j="'+j+'" aria-pressed="false">'+t+'</button>').join('')+'<input id="n'+i+'" placeholder="Was stört dich oder gefällt dir? (freiwillig)" aria-label="Notiz zu Fall '+(i+1)+'"></div>').join('');
document.querySelector('main').onclick=e=>{const b=e.target.closest('button');if(!b)return;const{i,j}=b.dataset;wahl[i]=+j;b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));[0,1].forEach(k=>document.getElementById('k'+i+k).classList.toggle('gewaehlt',k==j))};
document.getElementById('fertig').onclick=()=>{const z=daten.map((d,i)=>{const w=wahl[i];const u=w===undefined?'offen':w===2?'gleich gut':d.paar[w].s?'mit Skill':'ohne Skill';const n=document.getElementById('n'+i).value.trim();return (i+1)+'. '+d.titel+': '+u+(n?' | '+n+' (A war '+(d.paar[0].s?'mit':'ohne')+' Skill)':'')}).join('\\n');
document.getElementById('aus').innerHTML='<textarea readonly></textarea>';const t=document.querySelector('textarea');t.value=z;t.select();navigator.clipboard?.writeText(z).catch(()=>{})};
</script></html>`);
