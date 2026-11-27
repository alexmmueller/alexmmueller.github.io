// Canonical navigation plus the OLD heuristic for evaluation only.
// The real model output is produced by neural-model.mjs, never this baseline.
export const pages = [
  {id:'about', label:'About me'},
  {id:'writing', label:'Writing & reading'},
  {id:'contact', label:'Contact'}
];
export function resolvePage(id){
 const aliases={update:'about',consulting:'about',offline:'about',talks:'writing',reading:'writing'};
 if(typeof id!=='string')return 'home';
 return Object.hasOwn(aliases,id)?aliases[id]:(pages.some(p=>p.id===id)?id:'home');
}
export function normalize(weights) {
  if (!weights.length || weights.some(x=>!Number.isFinite(x)||x<0)) throw Error('Invalid weights');
  const total=weights.reduce((a,b)=>a+b,0);
  if (total===0) throw Error('Empty distribution');
  return weights.map(x=>x/total);
}
export function heuristicBaseline(snapshot) {
  if (snapshot.page!=='home'&&!pages.some(p=>p.id===snapshot.page)) throw Error('Unknown page');
  return normalize(pages.map((p,i)=> {
    if(p.id===snapshot.page) return 0; // next DIFFERENT internal page
    let w=1;
    // A modest, explicitly illustrative viewed-page penalty; not an empirical finding.
    if(snapshot.visited.includes(p.id)) w*=.8;
    if(snapshot.cue===p.id) w*=3.4;
    if(snapshot.pointer?.affinity) w*=1+.75*(snapshot.pointer.affinity[i]||0);
    return w;
  }));
}
export function percentages(distribution) {
  const raw=normalize(distribution).map(x=>x*1000);
  const rounded=raw.map(Math.floor);
  const remaining=1000-rounded.reduce((a,b)=>a+b,0);
  const order=raw.map((x,i)=>({i,f:x-rounded[i]})).sort((a,b)=>b.f-a.f||a.i-b.i);
  for(let k=0;k<remaining;k++) rounded[order[k].i]++;
  return rounded.map(x=>(x/10).toFixed(1));
}
export function freezeSnapshot(s) {
  return Object.freeze({...s,visited:Object.freeze([...s.visited])});
}
