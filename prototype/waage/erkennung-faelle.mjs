import {readFileSync} from "node:fs";import {erkenne} from "./erkennung.mjs";
const L=n=>JSON.parse(readFileSync(new URL(`aufnahmen/shot-${n}.json`,import.meta.url))).punkte.map(x=>[x[0],x[1]]);
const probe=L("2026-12-23T14-58-09"),bohnen=L("2026-12-24T09-02-45"),s1=L("2026-12-24T09-19-27"),s2=L("2026-12-24T09-28-44"),s3=L("2026-12-24T09-36-50");
const zeig=(n,p)=>console.log(n.padEnd(38),erkenne(p).map(e=>e.art+(e.ertrag!==undefined?` ${e.ertrag} g, ${e.lauf} s, ${e.fluss} g/s, Meldung +${e.nachEnde}s`:"")).join(" | ")||"nichts");
const at=(p,t)=>p.findLast(x=>x[0]<=t)[1];
const kette=(...ks)=>{let o=0,a=[];for(const k of ks){const d=o-k[0][0]+100;a.push(...k.map(x=>[x[0]+d,x[1]]));o=a.at(-1)[0]}return a};
const nullen=(ms,g=0)=>Array.from({length:ms/100},(_,i)=>[i*100,g]);
// Tasse weg wie bei Shot 3 (ab 33245), an beliebiger Stelle
const weg=s3.filter(x=>x[0]>=33245).map(x=>[x[0]-33245,x[1]-44.1]);
const abheben=(p,t)=>{const g=at(p,t);const v=p.filter(x=>x[0]<t);return [...v,...weg.map(([m,d])=>[t+m,d<-200?d+44.1:g+d])]};
const dip=s2.filter(x=>x[0]>=26231&&x[0]<=27100).map(x=>[x[0]-26231,x[1]-36.8]);
const wackel=(p,t,f=1)=>p.map(([m,g])=>{if(m<t||m>t+870)return [m,g];const d=dip.findLast(x=>x[0]<=m-t);return [m,+(g+d[1]*f).toFixed(1)]});
console.log("— echt —");zeig("Schreibtisch 23.12.",probe);zeig("Bohnen",bohnen);zeig("Shot 1",s1);zeig("Shot 2 (berührt)",s2);zeig("Shot 3",s3);
for(const [n,p] of [["1",s1],["2",s2],["3",s3]]){const e=erkenne(p).find(x=>x.v);const o={};for(const a in e.s)for(const b in e.v)o[a+"→"+b]=+((e.v[b]-e.s[a])/1000).toFixed(1);console.log("  Laufzeit Shot",n,JSON.stringify(o))}
console.log("— Tasse früh weg —");
zeig("Shot 1, 0,5 s nach Ende",abheben(s1,25900));zeig("Shot 1, 2 s nach Ende",abheben(s1,27400));zeig("Shot 2, 1 s nach Ende",abheben(s2,23700));zeig("Shot 1, mitten im Fluss (30 g)",abheben(s1,23800));
console.log("— Wackler —");
for(const t of [14500,18000,24000])zeig("Shot 1, Wackler bei "+t/1000,wackel(s1,t));zeig("Shot 1, starker Wackler unter null",wackel(s1,18000,4));zeig("Shot 3, Wackler im Fluss",wackel(s3,17000));
console.log("— ohne Tara, Vorgeschichte —");
zeig("Tasse 248,6 g nicht tariert",[...nullen(5000).map(([m,g])=>[m-15000,g]),...s1.map(([m,g])=>[m,g+248.6])]);
zeig("Bohnen, dann Tasse, dann Shot 1",kette(bohnen,nullen(4000,-169.6),s1.map(([m,g])=>[m,g+79])));
const lang=(g,s,st=.5)=>Array.from({length:s*10},(_,i)=>[i*100,+(Math.floor(g*i/(s*10)/st)*st).toFixed(1)]);
zeig("Bohnen langsam, 17 g in 6 s",kette(nullen(3000),lang(17,6),nullen(5000,17),nullen(3000,-169.6),s1));
zeig("Bohnen langsam, 17 g in 12 s",kette(nullen(3000),lang(17,12),nullen(12000,17),nullen(3000,-169.6),s1));
zeig("Bohnen in 3 Löffeln",kette(nullen(3000),nullen(2000,7),nullen(2000,13),nullen(3000,17),nullen(3000,-169.6),s1));
console.log("— andere Shots —");
const dehn=(p,f,h=1)=>{const a=[];const e=p.at(-1)[0];for(let t=-3000;t<13000;t+=100)a.push([t,0]);for(let t=0;t<(e-13000)*f;t+=100)a.push([13000+t,+(at(p,13000+t/f)*h).toFixed(1)]);const l=a.at(-1);for(let i=1;i<120;i++)a.push([l[0]+i*100,l[1]]);return a};
zeig("Shot 1, 3× langsamer",dehn(s1,3));zeig("Shot 1, 5× langsamer",dehn(s1,5));zeig("verstopft, 12 g in 60 s",dehn(s1,5,1/3));zeig("Ristretto, 20 g",dehn(s1,1,.56));
const pause=(p,t,ms)=>[...p.filter(x=>x[0]<t),...nullen(ms,at(p,t)).map(([m,g])=>[t+m,g]),...p.filter(x=>x[0]>=t).map(([m,g])=>[m+ms,g])];
zeig("6 s Pause bei 4 g",pause(s1,14400,6000));zeig("6 s Pause bei 25 g",pause(s1,22400,6000));
zeig("1 Tropfen, 8 s Pause, Shot",pause(s1,13484,8000));
zeig("Verbindung 5 s weg im Fluss",s1.filter(x=>x[0]<16000||x[0]>21000));

console.log("— Laufzeit: Regel-Vergleich (ab 0,3 g) —");
const vgl=(n,p)=>{const e=erkenne(p).find(x=>x.v);console.log(n.padEnd(30),e?Object.entries(e.v).map(([k,v])=>k+" "+((v-e.s.g03)/1000).toFixed(1)).join("  "):"–")};
vgl("Shot 1",s1);vgl("  Tasse weg 0,5 s nach Ende",abheben(s1,25900));vgl("  2 s nach Ende",abheben(s1,27400));vgl("  5 s nach Ende",abheben(s1,30400));
vgl("Shot 2",s2);vgl("  1 s nach Ende",abheben(s2,23700));vgl("Shot 3",s3);vgl("5x langsamer (soll ~59)",dehn(s1,5));vgl("3x langsamer (soll ~35)",dehn(s1,3));
console.log("Shot 3 wegnehmen mitten im Nachtropfen:");zeig("Shot 3, 1,5 s nach Ende",abheben(s3,22800));

console.log("— Tasse kommt zurück —");
const fort=(p,t,ms)=>p.map(([m,g])=>m>=t&&m<t+ms?[m,-248.6]:[m,m>=t+ms?g-(at(p,t+ms)-at(p,t)):g]);
zeig("Shot 1, 3 s weg im Fluss",fort(s1,18000,3000));zeig("Shot 1, 4 s weg nach Ende",fort(s1,27000,4000));zeig("Shot 3 ohne Rückkehr",s3);
