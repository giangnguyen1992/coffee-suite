// Wegwerf-Prototyp der Shot-Erkennung (#20). Startwerte stehen in R. Fälle: node erkennung-faelle.mjs
// Punkte [ms, g]. Läuft streng Punkt für Punkt, nur die Endwerte werden am Schluss aus der Kurve gerechnet.
export const R={tropfen:.3,pruef:2000,maxProS:10,sprung:3,ruheMs:4000,ruheG:.3,ruheFruehMs:10000,wegMs:1000,ziel:36,rueckMs:10000,start:1,max:80,mind:8};
const at=(p,t)=>{let a=0,b=p.length-1,r=p[0];while(a<=b){const m=(a+b)>>1;if(p[m][0]<=t){r=p[m];a=m+1}else b=m-1}return r[1]};
export function erkenne(p,r=R){
  const aus=[];let pause=null,z="wartet",n=null,t0=null,ab=null,grund=null,hoch=0,wegSeit=null,sauber=[];
  const reset=()=>{z="wartet";n=null;t0=null;ab=null;grund=null};
  for(let i=0;i<p.length;i++){const [t,g]=p[i];
    if(pause){
      if(t-pause.ab>r.rueckMs)pause=null;
      else if(Math.abs(g-pause.hoch)<=2&&p.filter(x=>x[0]>=t-500&&x[0]<=t).every(x=>Math.abs(x[1]-g)<=3)){
        ({n,t0,hoch,sauber}=pause);z="laeuft";wegSeit=null;pause=null;aus.push({art:"Tasse zurück, läuft weiter",t})}
    }
    if(z==="wartet"){
      const f=[];for(let k=i;k>=0&&p[k][0]>=t-1000;k--)f.push(p[k][1]);
      if(t-p[0][0]>=1000&&Math.max(...f)-Math.min(...f)<=.2&&t0===null)n=g;
      if(n===null)continue;
      if(t0===null){if(g>=n+r.tropfen){t0=t;if(i&&g-p[i-1][1]>r.sprung){grund='Sprung';ab=t}}else if(g<n-1)n=null;continue}
      // Prüfzeit: 2 s ohne Sprung, die nach Kaffee aussehen. Eine Störung fängt sie neu an, Nullpunkt und erster Tropfen bleiben.
      ab??=t0;
      const v=p[i-1],sprung=Math.abs(g-v[1])>r.sprung+(t-v[0]>300?(t-v[0])/1000*r.maxProS:0);
      const zu=g-at(p,Math.max(ab,t-1000))>r.maxProS;
      if(sprung||zu){grund=sprung?"Sprung":"zu schnell";ab=t;continue}
      // Liegt das Gewicht 1 s still, war es etwas anderes (Tasse hingestellt, Bohnen)
      if(grund&&f.length>5&&t-ab>=1000&&Math.max(...f)-Math.min(...f)<=.2||g<n-1&&t-ab>=1000){aus.push({art:"kein Shot: "+(grund??"weg"),t});reset();continue}
      if(t-t0>15000&&g-n<r.start){aus.push({art:"kein Shot: tröpfelt nur",t});reset();continue}
      if(t-ab>=r.pruef&&g-n>=r.start&&g-n<r.max&&g>at(p,t-1000)+.1){
        z="laeuft";hoch=g;wegSeit=null;sauber=p.filter(x=>x[0]>=ab&&x[0]<=t);if(ab!==t0)sauber.unshift([t0,n+r.tropfen]);aus.push({art:"läuft",t,t0});}
      continue}
    // läuft
    if(g<n-1){wegSeit??=t;if(t-wegSeit>=r.wegMs){pause={ab:t,n,t0,hoch,sauber};fertig("Tasse weg",wegSeit,t)}continue}
    wegSeit=null;
    const letzt=sauber.at(-1);
    if(g<hoch-1||g-letzt[1]>r.sprung+ (t-letzt[0])/1000*r.maxProS)continue; // Wackler: nicht mitzählen
    sauber.push([t,g]);hoch=Math.max(hoch,g);
    const ruhe=g-n>=r.ziel*.8?r.ruheMs:r.ruheFruehMs;
    if(sauber[0][0]<=t-ruhe&&g-at(sauber,t-ruhe)<=r.ruheG)fertig("Ruhe",t,t);
  }
  function fertig(art,ende,jetzt){
    let k=sauber.filter(x=>x[0]<ende);
    if(art==="Tasse weg")k=k.filter(x=>x[0]<=ende-1000);
    const ert=k.at(-1)[1]-n;
    if(ert<r.mind){aus.push({art:`unklar: nur ${ert.toFixed(1)} g (${art})`,t:jetzt});reset();return}
    const a=k.find(x=>x[1]-n>=.1*ert),b=k.find(x=>x[1]-n>=.9*ert);
    const fluss=(b[1]-a[1])/((b[0]-a[0])/1000);
    const ende1=f=>{for(const x of k)if(x[0]>=b[0]&&x[0]+500<=k.at(-1)[0]){const d=Math.min(1000,k.at(-1)[0]-x[0]);if(at(k,x[0]+d)-x[1]<f*d/1000)return x[0]};return k.at(-1)[0]};
    const v={abs1:ende1(1),rel30:ende1(.3*fluss),rel50:ende1(.5*fluss),p95:k.find(x=>x[1]-n>=.95*ert)[0]};
    const s={g03:t0,g1:k.find(x=>x[1]-n>=1)[0],g2:k.find(x=>x[1]-n>=2)[0]};
    aus.push({art:"FERTIG "+art,t:jetzt,ertrag:+ert.toFixed(1),lauf:+((v.rel30-s.g03)/1000).toFixed(1),fluss:+fluss.toFixed(1),nachEnde:+((jetzt-v.rel30)/1000).toFixed(1),v,s});reset();}
  return aus}
