// Illustrative output-to-label mapping, not individual learned weights.
// All y controls are ordered: no vertical reversal, return bus or cusp.
// A cubic lies in its control hull. Subdivision proves separation from each
// padded rectangle; unresolved contact is rejected, never sampled away.
function clears(points,r,depth=0){
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
 if(Math.max(...xs)<r.x||Math.min(...xs)>r.x+r.w||Math.max(...ys)<r.y||Math.min(...ys)>r.y+r.h)return true;
 if(depth===14)return false;
 const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
 const [a,b,c,d]=points,ab=mid(a,b),bc=mid(b,c),cd=mid(c,d),abc=mid(ab,bc),bcd=mid(bc,cd),m=mid(abc,bcd);
 return clears([a,ab,abc,m],r,depth+1)&&clears([m,bcd,cd,d],r,depth+1);
}

export function outputConnectors({starts,ends,bounds,mobile=false,clearance=6,obstacles=[]}){
 const omit=reason=>({paths:[],reason});
 const finitePoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 if(!Number.isFinite(clearance)||clearance<0||!bounds||![bounds.x,bounds.y,bounds.w,bounds.h].every(Number.isFinite)||bounds.w<=0||bounds.h<=0)return omit('invalid-scene');
 if(starts?.length!==3||ends?.length!==3||![...starts,...ends].every(finitePoint))return omit('invalid-anchors');
 if(new Set(starts.map(p=>`${p.x},${p.y}`)).size!==3)return omit('shared-origin');
 if(starts.some((p,i)=>i&&p.x<=starts[i-1].x)||ends.some((p,i)=>i&&p.x<=ends[i-1].x))return omit('lane-order');
 if([...starts,...ends].some(p=>p.x<bounds.x||p.y<bounds.y||p.x>bounds.x+bounds.w||p.y>bounds.y+bounds.h))return omit('outside-bounds');
 if(starts.some((p,i)=>p.y-ends[i].y<Math.max(24,clearance*4)))return omit('no-corridor');
 if(!Array.isArray(obstacles)||obstacles.some(r=>!r||![r.x,r.y,r.w,r.h].every(Number.isFinite)||r.w<0||r.h<0))return omit('invalid-obstacles');
 const padded=obstacles.filter(r=>r.w&&r.h).map(r=>({x:r.x-clearance,y:r.y-clearance,w:r.w+clearance*2,h:r.h+clearance*2}));
 const inBounds=p=>p.x>=bounds.x&&p.x<=bounds.x+bounds.w&&p.y>=bounds.y&&p.y<=bounds.y+bounds.h;
 // Test one shared routing family for all three lanes; never mix a tight
 // direct path with a neighboring shoulder that could swap lane order.
 for(const shoulder of [0,40,80,120,'vertical']){
  const paths=starts.map((start,i)=>{
   const end=ends[i],dx=end.x-start.x,dy=start.y-end.y;
   // A vertical departure clears neighboring labels before spreading left.
   if(shoulder==='vertical')return {start:{...start},c1:{x:start.x,y:start.y-dy*.65},c2:{x:end.x,y:end.y+dy*.2},end:{...end}};
   return {start:{...start},c1:{x:shoulder ? start.x+shoulder : start.x+dx*.65,y:start.y-dy*(shoulder ? .01 : .12)},c2:{x:end.x,y:end.y+dy*(shoulder ? .9 : .35)},end:{...end}};
  });
  if(paths.every(p=>[p.start,p.c1,p.c2,p.end].every(inBounds)&&padded.every(r=>clears([p.start,p.c1,p.c2,p.end],r))))return {paths,reason:null};
 }
 return omit('text-clearance');
}

// One output-vector exit, rounded right-hand trunk, then a short nav fan.
export function outputBus({source,ends,bounds,obstacles=[],clearance=6}){
 const omit=reason=>({trunk:null,paths:[],reason});
 const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 if(!point(source)||ends?.length!==3||!ends.every(point))return omit('invalid-anchors');
 if(!bounds||![bounds.x,bounds.y,bounds.w,bounds.h,clearance].every(Number.isFinite)||bounds.w<=0||bounds.h<=0||clearance<0)return omit('invalid-scene');
 if(ends.some((p,i)=>i&&p.x<=ends[i-1].x))return omit('lane-order');
 if(!Array.isArray(obstacles)||obstacles.some(r=>!r||![r.x,r.y,r.w,r.h].every(Number.isFinite)||r.w<0||r.h<0))return omit('invalid-obstacles');
 const inside=p=>p.x>=bounds.x&&p.y>=bounds.y&&p.x<=bounds.x+bounds.w&&p.y<=bounds.y+bounds.h;
 if(![source,...ends].every(inside))return omit('outside-bounds');
 const endY=Math.max(...ends.map(p=>p.y)),rise=source.y-endY;
 if(rise<70)return omit('no-corridor');
 const forkY=endY+Math.min(56,rise*.35);
 const padded=obstacles.filter(r=>r.w&&r.h).map(r=>({x:r.x-clearance,y:r.y-clearance,w:r.w+2*clearance,h:r.h+2*clearance}));
 for(const offset of [48,32,20,12]){
  const x=Math.min(source.x+offset,bounds.x+bounds.w-12),dx=x-source.x;
  if(dx<8)continue;
  const radius=Math.min(18,dx*.6,(source.y-forkY)*.2);
  const turn={x,y:source.y-radius},fork={x,y:forkY};
  const trunk={start:{...source},c1:{x:source.x+dx*.55,y:source.y},c2:{x,y:source.y},turn,fork};
  const paths=ends.map(end=>{const dy=fork.y-end.y;return {start:{...fork},c1:{x,y:fork.y-dy*.45},c2:{x:end.x,y:end.y+dy*.25},end:{...end}};});
  const curves=[[trunk.start,trunk.c1,trunk.c2,turn],[turn,turn,fork,fork],...paths.map(p=>[p.start,p.c1,p.c2,p.end])];
  if(curves.every(c=>c.every(inside)&&padded.every(r=>clears(c,r))))return {trunk,paths,reason:null};
 }
 return omit('text-clearance');
}
