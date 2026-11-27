// Pure encoding of observations available BEFORE navigation. No labels, dates,
// identifiers, geography, raw user agents or inferred personal attributes.
export const OUTPUT_IDS=Object.freeze(['about','writing','contact']);
const contextIds=['home',...OUTPUT_IDS];
export const FEATURE_NAMES=Object.freeze([
 ...contextIds.map(id=>'current.'+id),
 ...OUTPUT_IDS.map(id=>'visited.'+id),
 ...contextIds.map(id=>'previous.'+id),
 ...OUTPUT_IDS.map(id=>'cue.'+id),
 'cue.pointer','cue.keyboard',
 'pointer.known','pointer.x','pointer.y','pointer.touch',
 'viewport.width','viewport.height','viewport.aspect',
 ...OUTPUT_IDS.map(id=>'proximity.'+id),
 'visited.count','transitions','scroll','page.age','page.visible','input.coarse'
]);
const unit=value=>Math.max(0,Math.min(1,Number.isFinite(value)?value:0));
const sign=value=>Math.max(-1,Math.min(1,Number.isFinite(value)?value:0));
export function encodeFeatures(s){
 const visited=new Set(s.visited||[]),p=s.pointer;
 const width=Number.isFinite(s.viewportWidth)?Math.max(0,s.viewportWidth):0;
 const height=Number.isFinite(s.viewportHeight)?Math.max(0,s.viewportHeight):0;
 const x=[
  ...contextIds.map(id=>Number(s.page===id)),
  ...OUTPUT_IDS.map(id=>Number(visited.has(id))),
  ...contextIds.map(id=>Number(s.previousPage===id)),
  ...OUTPUT_IDS.map(id=>Number(s.cue===id)),
  Number(s.cueMode==='pointer'),Number(s.cueMode==='keyboard'),
  Number(!!p),p?sign(p.x/50-1):0,p?sign(p.y/50-1):0,Number(p?.type==='touch'),
  unit(width/2560),unit(height/1600),unit(height?width/height/3:0),
  ...OUTPUT_IDS.map((_,i)=>unit(p?.affinity?.[i])),
  OUTPUT_IDS.filter(id=>visited.has(id)).length/OUTPUT_IDS.length,
  unit((s.transitionCount||0)/20),unit(s.scrollFraction),unit((s.pageAgeSeconds||0)/60),
  Number(s.visible===true),Number(s.coarseInput===true)
 ];
 if(x.length!==32||!x.every(Number.isFinite))throw Error('Feature encoder contract violation');
 return x;
}
export function maskFor(page){return OUTPUT_IDS.indexOf(page)}
