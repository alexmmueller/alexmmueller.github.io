import {SharedLearner} from './model/shared-learner.mjs';
import {FEATURE_NAMES} from './model/features.mjs';
import {BrowserVisits,detectBrowserContext} from './visitor-profile.mjs';
import {ExperimentClient} from './experiment-client.mjs';
import {modelURL,modelStatus} from './model-source.mjs';
import {outputBus} from './output-connectors.mjs';
import {EventPass} from './event-pass.mjs';
import {ME,INTRO,TALKS,HOBBIES,BOOKS,CONSULTING_INTRO,CONSULTING_HELP,CONSULTING_BUILT,IMPRINT} from './content.mjs';
import {pages,percentages,freezeSnapshot,resolvePage} from './navigation.mjs';
import {validateSiteConfig,collectionAllowed,artifactAllowed} from './site-mode.mjs';
// Configuration is mandatory: absent, malformed or contradictory deployments
// never consult consent storage and never enable the collection boundaries.
let siteConfig=null;
try{
 const response=await fetch('./site-config.json',{cache:'no-store',credentials:'omit',redirect:'error'});
 if(response.ok)siteConfig=validateSiteConfig(await response.json());
}catch{}
const canCollect=collectionAllowed(siteConfig),isDemo=siteConfig?.mode==='demo';
const $=id=>document.getElementById(id);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function rich(t){return escape(t).replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/_(.+?)_/g,'<span class="dim">$1</span>').replace(/\{(\w+)\}/g,(_,p)=>`<a href="#${resolvePage(p)}" data-go="${resolvePage(p)}">${p}</a>`)}
const flow=t=>t.trim().split(/\n\s*\n/).map(p=>`<p>${rich(p.replace(/\s*\n\s*/g,' '))}</p>`).join('');
const name=id=>id==='home'?'Home':pages.find(p=>p.id===id)?.label||id;
function book([title,author,why,url,language]){return `<li>${url?`<a href="${escape(url)}" lang="${language==='Deutsch'?'de':'en'}" target="_blank" rel="noopener">${escape(title)}</a>`:escape(title)}<span class="meta">${escape(author)} · ${escape(language||'')}</span></li>`}
function contact(){const address=IMPRINT.addressLines.length?`<h2>Impressum</h2><p>${escape(IMPRINT.name)}<br>${IMPRINT.addressLines.map(escape).join('<br>')}</p>`:`<h2>Site operator</h2><p>${escape(IMPRINT.name)} · ${escape(ME.where)}</p>`;return `<p><a href="mailto:${ME.mailUser}@${ME.mailHost}">${ME.mailUser} (at) ${ME.mailHost}</a></p><p class="small"><a href="https://github.com/alexmmueller" target="_blank" rel="noopener">GitHub</a><br><a href="https://${ME.li}" target="_blank" rel="noopener">LinkedIn</a></p>${address}`}
const sections={
 update:()=>`<h1 id="page-title">${escape(ME.tagline)}.</h1>${flow(INTRO)}`,
 talks:()=>`<h1 id="page-title">Talks & writing</h1><ul>${TALKS.filter(([, , ,u])=>!u.includes('blog.sprinter.tech/building-economic-trust')).map(([t,w,y,u])=>`<li><a href="${escape(u)}" target="_blank" rel="noopener">${escape(t)}</a><span class="meta">${escape(w)} · ${y}</span></li>`).join('')}</ul>`,
 reading:()=>`<h1 id="page-title">Reading</h1>${Object.entries(BOOKS.nonfiction).map(([g,v])=>`<h2>${escape(g)}</h2><ul>${v.map(book).join('')}</ul>`).join('')}<h2>fiction</h2><ul>${BOOKS.fiction.map(book).join('')}</ul>`,
 offline:()=>`<h1 id="page-title">Offline</h1><ul>${HOBBIES.map(([k,v])=>k==='reading'?`<li>${rich('{reading}')}</li>`:`<li>${escape(k)}<span class="annotation">${rich(v)}</span></li>`).join('')}</ul>`,
 consulting:()=>`<h1 id="page-title">Consulting</h1>${flow(CONSULTING_INTRO.trim().split(/\n\s*\n/)[0]).replace('</p>',' <a href="#contact" data-go="contact">Contact</a></p>')}`,
 contact:()=>`<h1 id="page-title">Contact</h1>${contact()}`
};
const sectionBody=id=>sections[id]().replace(/<h1 id="page-title">.*?<\/h1>/s,'');
const subsection=id=>sectionBody(id).replaceAll('<h2>','<h3>').replaceAll('</h2>','</h3>');
const copies={
 about:()=>`<h1 id="page-title">About me</h1><p class="lead">${escape(ME.tagline)}.</p>${sectionBody('update')}<section id="consulting-content"><h2 class="section-title">Consulting</h2>${subsection('consulting')}</section><section id="offline-content"><h2 class="section-title">Offline</h2>${sectionBody('offline')}</section>`,
 writing:()=>`<h1 id="page-title">Writing & reading</h1><section id="writing-content" aria-label="Writing"><p class="series-title">Building Economic Trust in Solver-Based Networks<span class="meta">Three-part series · originally published on Sprinter · 2025</span></p><ol class="series-parts"><li><a href="./writing/economic-trust-part-1/">What is economic trust?</a></li><li><a href="./writing/economic-trust-part-2/">The state of competition</a></li><li><a href="./writing/economic-trust-part-3/">Reclaiming efficient markets</a></li></ol></section><section id="talks-content"><h2 class="section-title">Talks</h2>${sectionBody('talks')}</section><section id="reading-content"><h2 class="section-title">Reading</h2>${subsection('reading')}</section>`,
 contact:sections.contact
};
$('pages').innerHTML=pages.map(p=>`<a class="nav-link" href="#${p.id}" data-go="${p.id}"><span>${escape(p.label)}</span><span class="prob">—</span><i class="track" aria-hidden="true"></i></a>`).join('');
const canvas=$('scene'),ctx=canvas.getContext('2d');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let paused=reduced.matches,palette=0,frame=0,raf=0,last=0,version=0;
let page=resolvePage(location.hash.slice(1));
if(location.hash&&location.hash!=='#'+page)history.replaceState(null,'','#'+page);
let visited=new Set([page]),cue=null,cueMode=null,exhibit='model';
let pointer=null,pointerQueued=null,pointerTimer=0,lastEvent='Page opened';
const visits=new BrowserVisits();
const browserContext=detectBrowserContext(navigator);
const client=new ExperimentClient({base:siteConfig?.collector_base||'',onState:updateCollectionUI,fetcher:(...args)=>canCollect?fetch(...args):Promise.reject(Error('Collection disabled by site configuration'))});
let activeArtifact;
let learner=new SharedLearner({onLabel:row=>{if(canCollect)client.record(row)}}),lastInferenceMs=0;
let lastVisitTouch=0,participationGeneration=0;
const preferenceKey='nav-experiment.consent.v1';
const localHost=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
function experimentContext(){const d=new Date();return {...browserContext,...visits.context,continent:client.state.continent,local_hour:d.getHours(),weekday:d.getDay()};}
let navigationPending=false;
let pageLoaded=false,previousPage=null,transitionCount=0,pageEnteredAt=performance.now();
const isModelVisible=()=>page==='home'&&exhibit==='model';
let live,score,pass,age=0,passCount=0,completedPasses=0,packetCount=0;
const DURATION=1.8,CELL=20;
const planes=[
 {label:'INPUT',rows:9,cols:8,cell:14,axis:'72 features',key:'input'},
 {label:'DENSE 24',rows:6,cols:4,axis:'24 activations',key:'h1'},
 {label:'DENSE 12',rows:4,cols:3,axis:'12 activations',key:'h2'},
 {label:'NEXT PAGE',rows:1,cols:3,axis:'3 probabilities',key:'probs'}
];
let layout={width:1,height:1,art:{x:0,y:0,w:1,h:1},nav:[],inputs:[],centers:[],scale:1,mobile:false};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>1-Math.pow(1-clamp(x),3);
function snapshot(){
 const scrollRange=Math.max(0,document.documentElement.scrollHeight-innerHeight);
 return freezeSnapshot({page,visited:[...visited],previousPage,transitionCount,cue,cueMode,pointer,lastEvent,experiment:experimentContext(),
  viewport:`${innerWidth} × ${innerHeight}`,viewportWidth:innerWidth,viewportHeight:innerHeight,
  scrollFraction:scrollRange?Math.max(0,Math.min(1,scrollY/scrollRange)):0,
  pageAgeSeconds:Math.max(0,(performance.now()-pageEnteredAt)/1000),visible:!document.hidden,
  coarseInput:matchMedia('(pointer:coarse)').matches,version,context:innerWidth>760?'Wide viewport':'Compact viewport'});
}
function inference(s){
 const started=performance.now(),result=learner.infer(s);lastInferenceMs=performance.now()-started;
 return result;
}
function updateLearningUI(){
 const summary=learner.summary(),n=summary.examples;
 $('model-state').textContent=modelStatus(summary);
 $('model-examples').textContent=String(n);
 for(const key of ['model','uniform','popularity','heuristic'])$('nll-'+key).textContent=summary.losses[key]===null?'—':summary.losses[key].toFixed(3);
 $('inference-time').textContent=lastInferenceMs>0?lastInferenceMs.toFixed(2)+' ms (latest measured pass)':'below browser timer resolution';
 const synthetic=summary.kind==='diagnostic'&&summary.version==='demo-pointer-v1';
 const provenance=synthetic?'Synthetic-trained demo · uncalibrated; not visitor evidence':summary.kind==='bootstrap'?'Neutral bootstrap · uncalibrated; no training labels':summary.kind==='diagnostic'?'QA diagnostic · uncalibrated; not visitor evidence':'Shared experimental model · uncalibrated';
 if(exhibit==='model')$('exhibit-caption').textContent=provenance;
 $('model-provenance').textContent=synthetic?'Synthetic training · uncalibrated; not visitor evidence.':summary.kind==='bootstrap'?'Neutral fallback · no trained model active.':provenance+'. Weights are fixed in this tab.';
 if(pass?.inference){$('feature-values').innerHTML=FEATURE_NAMES.map((name,i)=>`<div><span>${name}</span><code>${pass.inference.features[i].toFixed(3)}</code></div>`).join('')}
}
function paintScores(dist){
 score=[...dist];const values=percentages(score),max=Math.max(...score);
 document.querySelectorAll('.nav-link').forEach((a,i)=>{
  const current=pages[i].id===page;
  if(current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  a.querySelector('.prob').textContent=current?'You are here':values[i]+'%';
  a.style.setProperty('--p',current?'0%':values[i]+'%');
  a.dataset.leading=String(!current&&score[i]===max&&max>.21);
 });
}
function updateLiveReport(stage,s){
 $('input-delta').textContent=s.lastEvent;
 $('input-status').textContent=stage==='processing'?'forward pass →':stage==='queued'?'queued →':'applied · idle';
 $('live-input').dataset.stage=stage;
}
function updateFacts(){
 $('fact-page').textContent=name(page);
 $('fact-history').textContent=visited.size+' in this tab';
 $('fact-cue').textContent=cue?name(cue)+' · '+cueMode:'None yet';
 $('fact-context').textContent=live.context+' · '+live.viewport;
 $('input-context').textContent=`${live.viewport} · ${visited.size} pages explored · ${visits.context.cohort.replaceAll('_',' ')} · ${client.state.participating?client.state.mode+' collection':'no sharing'}`;
}
const eventPass=new EventPass({
 duration:DURATION,
 onStart(next){
  age=0;passCount++;updateLiveReport('processing',next);
  const computed=inference(next);
  pass={fresh:true,old:pass?.next||next,next,from:[...score],to:computed.trace.probs,inference:computed,oldTrace:pass?.inference.trace||computed.trace};
  updateLearningUI();
  $('pass-state').textContent=`UPDATE ${String(passCount).padStart(3,'0')} / NEW INPUT → FORWARD PASS`;
 },
 onProgress(progress){
  age=progress*DURATION;
  // Canvas replay is deliberately slowed; live percentages are not.
  // observe() displays the actual newest forward pass immediately.
 },
 onFinish(){
  age=DURATION;completedPasses++;updateLearningUI();updateLiveReport('applied',pass.next);
  $('pass-state').textContent='UP TO DATE / WAITING FOR NEW INPUT';
 }
});
function settle(){while(eventPass.active)eventPass.advance(DURATION)}
function kick(){
 if(!paused&&isModelVisible()&&eventPass.active&&!raf&&!document.hidden){last=performance.now();raf=requestAnimationFrame(animate)}
}
function observe(){
 version++;live=snapshot();updateFacts();paintScores(inference(live).trace.probs);eventPass.push(live);
 if(canCollect&&client.state.participating&&performance.now()-lastVisitTouch>60000){lastVisitTouch=performance.now();void visits.touch(page);}
 if(eventPass.pending!==undefined)updateLiveReport('queued',live);
 if(paused||!isModelVisible())settle();
 draw();kick();
}
function setCue(id,mode){
 if(id===page||!pages.some(p=>p.id===id)||(cue===id&&cueMode===mode))return;
 cue=id;cueMode=mode;lastEvent=`${mode==='keyboard'?'Focus':'Pointer over'} · ${name(id)}`;observe();
}
function renderPage(id,focus=false){
 id=resolvePage(id);navigationPending=false;
 if(pageLoaded&&id===page)return;
 if(pageLoaded&&id!==page){previousPage=page;transitionCount++}
 pageLoaded=true;pageEnteredAt=performance.now();
 clearTimeout(pointerTimer);pointerTimer=0;pointerQueued=null;pointer=null;page=id;visited.add(id);cue=null;cueMode=null;lastEvent=`Page · ${name(id)}`;
 const pos=pages.findIndex(p=>p.id===page)+1;
 $('copy').hidden=page==='home';
 $('copy').dataset.page=page;
 $('gallery').hidden=page!=='home';
 $('copy').innerHTML=page==='home'?'':copies[page]();
 applyExhibit();
 document.title=name(page)+' — Alexander Müller';
 version++;live=snapshot();learner.beginPage(live);updateFacts();
 // A route change explicitly starts a new context, cancelling the previous pass.
 // Ordinary cue arrivals are queued and do not mutate the pass in progress.
 eventPass.cancel();
 paintScores(inference(live).trace.probs);eventPass.push(live);
 if(paused||!isModelVisible())settle();
 $('announce').textContent=name(page)+' page opened. '+(canCollect?'Shared model predictions; optional navigation contribution.':'Local-only model diagnostics; application navigation collection disabled.');
 if(canCollect&&client.state.participating)void visits.touch(page);
 if(focus&&page!=='home'){$('page-title').setAttribute('tabindex','-1');$('page-title').focus({preventScroll:true});window.scrollTo(0,0)}
 resize();draw();kick();
}
function colors(value){
 const neutral=[247,247,245],ends=palette?[[103,103,101],[103,103,101]]:[[159,159,157],[159,159,157]];
 const end=ends[value<0?0:1],a=Math.pow(clamp(Math.abs(value)),.8);
 return `rgb(${neutral.map((v,i)=>Math.round(v+(end[i]-v)*a)).join(',')})`;
}
function activation(layer,row,col){
 const key=planes[layer].key,index=row*planes[layer].cols+col;
 // Both sources are recorded tensors from real forward passes. The animation
 // reveals the new layer as a whole; its timing is slowed, not measured latency.
 const showNew=age/DURATION>=[.14,.36,.58,.86][layer];
 return (showNew?pass.inference.trace:pass.oldTrace)[key][index];
}
function point(c,x,y){return{x:c.x+x*layout.scale*.84,y:c.y+y*layout.scale+x*layout.scale*.34}}
function stroke(points,color,width=.6){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke()}
function plane(c,def,layer){
 const cell=def.cell||CELL,w=def.cols*cell,h=def.rows*cell;
 const corners=[point(c,-w/2,-h/2),point(c,w/2,-h/2),point(c,w/2,h/2),point(c,-w/2,h/2)];
 ctx.fillStyle='rgba(250,251,248,.97)';ctx.beginPath();corners.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fill();
 for(let r=0;r<def.rows;r++)for(let col=0;col<def.cols;col++){
  const x=-w/2+col*cell+cell*.12,y=-h/2+r*cell+cell*.12;
  const pts=[[x,y],[x+cell*.7,y],[x+cell*.7,y+cell*.7],[x,y+cell*.7]].map(([a,b])=>point(c,a,b));
  const value=activation(layer,r,col);
  ctx.fillStyle=colors(value);ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fill();
  // Sign remains distinguishable without hue; darkness alone encodes magnitude.
  if(value<-.04){ctx.strokeStyle='rgba(83,92,76,.36)';ctx.lineWidth=.45;ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);ctx.lineTo(pts[2].x,pts[2].y);ctx.stroke()}
 }
 const active=eventPass.active&&!paused&&layer===Math.min(3,Math.floor(age/DURATION*4.5));
 stroke([...corners,corners[0]],active?'#8a927f':'#bfc5b7',active?1.1:.5);
 const top=point(c,0,-h/2),bottom=point(c,0,h/2);
 ctx.textAlign='center';ctx.fillStyle='#61695b';ctx.font=`${layout.mobile?8:10}px "Commit Mono",monospace`;
 ctx.fillText(def.label,top.x,layer===3?bottom.y+23:top.y-22);
 ctx.font=`${layout.mobile?7:9}px "Commit Mono",monospace`;ctx.fillStyle='#61695b';
 ctx.fillText(def.axis,bottom.x,bottom.y+(layer===3?38:23));
 return {left:point(c,-w/2,0),right:point(c,w/2,0)};
}
function connector(a,b,route,progress){
 const spread=(Math.sin(route*4.71)+1)/2,dx=b.x-a.x;
 const bend=Math.sin(route*1.39)*Math.min(Math.abs(dx)*.16,26);
 const c1={x:a.x+dx*(.22+.2*spread),y:a.y+bend},c2={x:a.x+dx*(.65+.19*spread),y:b.y-bend};
 const at=u=>{const v=1-u;return{x:v*v*v*a.x+3*v*v*u*c1.x+3*v*u*u*c2.x+u*u*u*b.x,y:v*v*v*a.y+3*v*v*u*c1.y+3*v*u*u*c2.y+u*u*u*b.y}};
 ctx.strokeStyle=`rgba(110,117,102,${.07+spread*.09})`;ctx.lineWidth=.4+spread*.4;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.bezierCurveTo(c1.x,c1.y,c2.x,c2.y,b.x,b.y);ctx.stroke();
 if(!eventPass.active||paused||progress<=0||progress>=1)return;
 const u=clamp((progress-spread*.06)/.94);
 if(u<=0||u>=1)return;
 packetCount++;
 const p=at(u),q=at(clamp(u+.01));
 ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.atan2(q.y-p.y,q.x-p.x));ctx.strokeStyle='rgba(96,107,85,.30)';ctx.fillStyle='rgba(96,107,85,.42)';ctx.lineWidth=.7;
 const sz=(layout.mobile?1:1.35)+spread*.6;
 ctx.beginPath();if(route%3===0){ctx.moveTo(sz*1.5,0);ctx.lineTo(-sz,-sz*.7);ctx.lineTo(-sz,sz*.7);ctx.closePath()}else if(route%3===1){ctx.moveTo(sz,0);ctx.lineTo(0,sz*.7);ctx.lineTo(-sz,0);ctx.lineTo(0,-sz*.7);ctx.closePath()}else ctx.rect(-sz*1.3,-sz*.4,sz*2.6,sz*.8);
 ctx.fill();ctx.restore();
}
function draw(){
 packetCount=0;if(!pass||!isModelVisible())return;ctx.clearRect(0,0,layout.width,layout.height);
 const {art,centers,scale,mobile}=layout,p=clamp(age/DURATION);
 // Try measured connections at every width; reject only genuinely blocked paths.
 // The output vector continues right, matching the activation flow.
 const source=point(centers[3],planes[3].cols*CELL/2,0);
 const connectorKey=JSON.stringify([source,layout.width,layout.height,mobile,[...document.querySelectorAll(".nav-link .prob")].map(el=>el.textContent)]);
 if(layout.outputKey!==connectorKey){
  const shellRect=document.querySelector('.shell').getBoundingClientRect();
  const relative=r=>({x:r.left-shellRect.left,y:r.top-shellRect.top,w:r.width,h:r.height});
  const visible=el=>{
   if(!el.getClientRects().length||getComputedStyle(el).visibility==='hidden')return false;
   for(let ancestor=el;ancestor;ancestor=ancestor.parentElement){
    if(ancestor.matches('details:not([open])')&&!ancestor.querySelector(':scope > summary')?.contains(el))return false;
   }
   return true;
  };
  const textRects=[];
  // Measure actual text lines, not a full-width intro wrapper's empty space.
  const root=document.querySelector('.shell'),walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
   const node=walker.currentNode,el=node.parentElement;
   if(!node.textContent.trim()||!visible(el)||el.closest('script,style,canvas,.sr,[hidden]'))continue;
   const range=document.createRange();range.selectNodeContents(node);
   for(const r of range.getClientRects())if(r.width&&r.height)textRects.push(relative(r));
  }
  // Canvas labels are text planes too; match plane()'s actual fonts/baselines.
  ctx.save();centers.forEach((c,i)=>{
   const def=planes[i],h=def.rows*(def.cell||CELL),top=point(c,0,-h/2),bottom=point(c,0,h/2);
   for(const [text,anchor,size] of [[def.label,{x:top.x,y:i===3?bottom.y+23:top.y-22},mobile?8:10],[def.axis,{x:bottom.x,y:bottom.y+(i===3?38:23)},mobile?7:9]]){
    ctx.font=`${size}px "Commit Mono",monospace`;const m=ctx.measureText(text);
    textRects.push({x:anchor.x-m.width/2,y:anchor.y-size,w:m.width,h:size+2});
   }
  });ctx.restore();
  const ends=[...document.querySelectorAll('.nav-link .prob')].map(el=>{
   const range=document.createRange();range.selectNodeContents(el);
   const r=relative([...range.getClientRects()].find(r=>r.width>0)||el.getBoundingClientRect());
   return{x:r.x+r.w/2,y:r.y+r.h+8};
  });
  // Intersect the canvas with the visible viewport in the same shell space.
  const x=Math.max(0,-shellRect.left),y=Math.max(0,-shellRect.top);
  const bounds={x,y,w:Math.max(0,Math.min(layout.width,innerWidth-shellRect.left)-x),h:Math.max(0,Math.min(layout.height,innerHeight-shellRect.top)-y)};
  layout.outputFan=outputBus({source,ends,bounds,obstacles:textRects});
  canvas.dataset.outputTargets=JSON.stringify(ends);
  canvas.dataset.outputTrunks=String(layout.outputFan.trunk?1:0);
  layout.outputKey=connectorKey;
  canvas.dataset.outputFan=layout.outputFan.reason||'shown';
  canvas.dataset.outputPaths=String(layout.outputFan.paths.length);
 }
 if(layout.outputFan.trunk){
  const t=layout.outputFan.trunk;
  ctx.strokeStyle="rgba(113,122,103,.25)";ctx.lineWidth=.85;
  ctx.beginPath();ctx.moveTo(t.start.x,t.start.y);ctx.bezierCurveTo(t.c1.x,t.c1.y,t.c2.x,t.c2.y,t.turn.x,t.turn.y);ctx.lineTo(t.fork.x,t.fork.y);ctx.stroke();
 }
 layout.outputFan.paths.forEach(({start,c1,c2,end},i)=>{
  const probability=score[i];
  ctx.strokeStyle=`rgba(113,122,103,${.16+probability*.22})`;ctx.lineWidth=.65+probability*.45;
  ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.bezierCurveTo(c1.x,c1.y,c2.x,c2.y,end.x,end.y);ctx.stroke();
  ctx.strokeStyle=`rgba(105,116,94,${.35+probability*.35})`;ctx.beginPath();ctx.moveTo(end.x-2.5,end.y+4);ctx.lineTo(end.x,end.y);ctx.lineTo(end.x+2.5,end.y+4);ctx.stroke();
 });
 // Output labels sit below their cells to leave the upward fan unobstructed.
 const bounds=centers.map((c,i)=>plane(c,planes[i],i));
 for(let layer=0;layer<3;layer++)for(let lane=0;lane<8;lane++){
  const offset=(lane-3.5)*scale*CELL*.3;
  const a={x:bounds[layer].right.x,y:bounds[layer].right.y+offset};
  const b=layer===2?point(centers[3],((lane%3)-1)*CELL,0):{x:bounds[layer+1].left.x,y:bounds[layer+1].left.y+Math.sin(lane*1.71+layer)*Math.abs(offset)};
  connector(a,b,lane+layer*3,clamp(p*4.5-layer-.25));
 }

}
function resize(){
 if(!isModelVisible())return;
 const shell=document.querySelector('.shell'),s=shell.getBoundingClientRect(),a=$('art').getBoundingClientRect();
 const relative=r=>({x:r.left-s.left,y:r.top-s.top,w:r.width,h:r.height});
 const art=relative(a),mobile=innerWidth<=760;
 const scale=Math.min(.62,(art.w-54)/650)*.94,left=art.x+50*scale,right=art.x+art.w-52*scale,cy=art.y+(mobile?135:145);
 layout={width:s.width,height:art.y+art.h,art,mobile,scale,
  centers:planes.map((p,i)=>({x:left+(right-left)*i/3,y:cy-(i%2?8:0)})),
  nav:[...document.querySelectorAll('.nav-link')].map(el=>{const r=relative(el.getBoundingClientRect());return{x:r.x+r.w/2,y:r.y+r.h}}),
  inputs:[...document.querySelectorAll('.input')].filter(el=>el.getBoundingClientRect().width>0&&el.getBoundingClientRect().height>0).map(el=>{const r=relative(el.getBoundingClientRect());return{x:r.x+14,y:r.y}})
 };
 const dpr=Math.min(devicePixelRatio||1,2);canvas.width=layout.width*dpr;canvas.height=layout.height*dpr;canvas.style.width=layout.width+'px';canvas.style.height=layout.height+'px';ctx.setTransform(dpr,0,0,dpr,0,0);
}
// Relevant DOM reflow invalidates cached geometry, never model inference.
// Coalesce ResizeObserver bursts; unchanged/hidden layouts do not redraw.
let connectorLayoutFrame=0,connectorLayoutSignature='';
const connectorLayoutTargets=[document.querySelector('.shell'),$('art'),$('details'),...document.querySelectorAll('nav,.model-intro,.model-info,#model-intro,#model-info')].filter(Boolean);
const queueConnectorLayout=()=>{
 if(!isModelVisible()||document.hidden||!$('art').getClientRects().length)return;
 const signature=connectorLayoutTargets.map(el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height].join(',')}).join('|');
 if(signature===connectorLayoutSignature)return;
 connectorLayoutSignature=signature;
 if(connectorLayoutFrame)return;
 connectorLayoutFrame=requestAnimationFrame(()=>{
  connectorLayoutFrame=0;
  if(!isModelVisible()||document.hidden||!$('art').getClientRects().length)return;
  resize();draw();
 });
};
const connectorLayoutObserver=new ResizeObserver(queueConnectorLayout);
connectorLayoutTargets.forEach(el=>connectorLayoutObserver.observe(el));
// Scrolling changes viewport clipping, not model inputs or event replay.
addEventListener('scroll',queueConnectorLayout,{passive:true});
for(const disclosure of [$('details'),$('experiment')].filter(Boolean))disclosure.addEventListener('toggle',()=>{connectorLayoutSignature='';queueConnectorLayout()});
addEventListener('visibilitychange',()=>{if(!document.hidden){connectorLayoutSignature='';queueConnectorLayout()}});
function advance(dt){eventPass.advance(dt)}
function animate(now){
 raf=0;
 const dt=Math.min(.08,Math.max(0,(now-last)/1000));last=now;frame++;
 if(!document.hidden)advance(dt);draw();
 if(!paused&&isModelVisible()&&eventPass.active&&!document.hidden)raf=requestAnimationFrame(animate);
}
function motionLabel(){
 $('motion').textContent=paused?'Enable motion':'Disable motion';
 $('motion').setAttribute('aria-pressed',String(paused));
}
function setPaused(value){
 paused=value;motionLabel();
 if(paused){cancelAnimationFrame(raf);raf=0;settle();draw()}
 else kick(); // Enabling motion never manufactures an event or replays a completed pass.
}

function samplePointer(){
 pointerTimer=0;
 const e=pointerQueued;pointerQueued=null;if(!e)return;
 const x=Math.max(0,Math.min(100,Math.round(e.x/Math.max(1,innerWidth)*20)*5));
 const y=Math.max(0,Math.min(100,Math.round(e.y/Math.max(1,innerHeight)*20)*5));
 const key=`${e.type}:${x}:${y}:${innerWidth}:${innerHeight}`;
 if(pointer?.key===key)return;
 const affinity=pages.map(p=>{
  const b=document.querySelector(`.nav-link[data-go="${p.id}"]`).getBoundingClientRect();
  const dx=x/100-(b.left+b.width/2)/innerWidth,dy=y/100-(b.top+b.height/2)/innerHeight;
  return Math.exp(-6*(dx*dx+dy*dy));
 });
 pointer=Object.freeze({x,y,type:e.type,key,affinity:Object.freeze(affinity)});
 if(cueMode==='pointer'&&!e.nav){cue=null;cueMode=null}
 lastEvent=`${e.type==='touch'?'Touch':'Pointer'} · ${x}% / ${y}%`;
 observe();
}
function collectPointer(e){
 if(!isModelVisible()||e.target.closest('#details,#switcher'))return;
 pointerQueued={x:e.clientX,y:e.clientY,type:e.pointerType||'mouse',nav:e.target.closest('a[data-go]')?.dataset.go||null};
 if(!pointerTimer)pointerTimer=setTimeout(samplePointer,180);
}
document.addEventListener('pointermove',collectPointer,{passive:true});
document.addEventListener('pointerdown',collectPointer,{passive:true});

document.addEventListener('pointerover',e=>{const link=e.target.closest('a[data-go]');if(link)setCue(link.dataset.go,'pointer')});
document.addEventListener('focusin',e=>{const link=e.target.closest('a[data-go]');if(link)setCue(link.dataset.go,'keyboard')});
document.addEventListener('click',e=>{
 const link=e.target.closest('a[data-go],a.brand');
 if(!link||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 if(navigationPending){e.preventDefault();return;}
 const id=link.dataset.go||'home';
 if(id==='home'||pages.some(p=>p.id===id)){
  e.preventDefault();
  // Capture only the ALREADY observed pre-click state. The selected label is a
  // separate argument and never enters the input vector. Test/scripted .click()
  // navigation does not populate the visitor-learning buffer.
  if(e.isTrusted&&id!=='home'&&id!==page){
   const beforeClick=inference(live);learner.learn(beforeClick,id);updateLearningUI();
  }
  if(location.hash!==`#${id}`){navigationPending=true;location.hash=id;}else renderPage(id);
 }
});
addEventListener('hashchange',()=>{const id=resolvePage(location.hash.slice(1));if(location.hash!=='#'+id)history.replaceState(null,'','#'+id);renderPage(id,true)});
$('motion').addEventListener('click',()=>setPaused(!paused));
$('reset').addEventListener('click',()=>{eventPass.cancel();learner.resetDiagnostics();visited=new Set([page]);cue=null;cueMode=null;previousPage=null;transitionCount=0;pageEnteredAt=performance.now();version=0;pointer=null;clearTimeout(pointerTimer);pointerTimer=0;pointerQueued=null;lastEvent='Tab diagnostics reset; published weights unchanged';live=snapshot();paintScores(inference(live).trace.probs);updateFacts();eventPass.push(live);if(paused||!isModelVisible())settle();updateLearningUI();draw();kick()});
$('palette').addEventListener('click',()=>{palette=1-palette;$('palette').textContent=palette?'Soft contrast':'More contrast';draw()});
addEventListener('resize',()=>{if(live&&(live.viewportWidth!==innerWidth||live.viewportHeight!==innerHeight)){lastEvent=`Viewport · ${innerWidth} × ${innerHeight}`;observe()}resize();draw()});
reduced.addEventListener('change',()=>setPaused(reduced.matches));
addEventListener('visibilitychange',()=>{last=performance.now();if(document.hidden){cancelAnimationFrame(raf);raf=0}else kick()});
window.websiteStudy={
 get state(){return {page,exhibit,pointer,lastEvent,visited:[...visited],cue,score:[...score],pending:eventPass.pending!==undefined,active:eventPass.active,scheduled:!!raf,paused,passCount,completedPasses,packetCount,frame,pass:{fresh:pass.fresh,version:pass.next.version,from:[...pass.from],to:[...pass.to]},liveVersion:live.version,localOnly:!client.state.participating,siteMode:siteConfig?.mode||'unavailable',collectionEnabled:canCollect,collection:{...client.state},cohort:{...visits.context},realModel:true,validated:false,model:learner.summary(),inferenceMs:lastInferenceMs}},
 pause:()=>setPaused(true),resume:()=>setPaused(false),
 tick(seconds){if(!Number.isFinite(seconds)||seconds<0||seconds>60)throw Error('Invalid time');for(let t=0;t<seconds;){const dt=Math.min(.04,seconds-t);advance(dt);t+=dt}draw()},
 cue:setCue,
 activationAt:activation,
 get earlyForecast(){return learner.earlyForecast},
 get trace(){return pass.inference.trace},
 get weights(){return activeArtifact?structuredClone(activeArtifact.weights):null},
 get inputSnapshot(){return pass.next}
};

function applyExhibit(){
 const home=page==='home',model=home&&exhibit==='model';
 document.body.dataset.exhibit=home?exhibit:'content';
 $('exhibit-caption').hidden=!home||model;
 $('pages').setAttribute('aria-label',model?'Main navigation; experimental next-page predictions':'Main navigation');
 $('art').hidden=!model;$('scene').hidden=!model;$('model-intro').hidden=!model;
 if(!model)$('details').open=false;
 $('ethereum-panel').hidden=!(home&&exhibit==='ethereum');
 $('switcher').hidden=true;
 document.querySelectorAll('[data-exhibit]').forEach(b=>{const active=b.dataset.exhibit===exhibit;b.setAttribute('aria-pressed',String(active))});
 $('exhibit-caption').textContent=exhibit==='model'?'Neural model · cold start':'Ethereum network & consensus · planned';
 updateLearningUI();
}
function selectExhibit(id){
 if(!['model','ethereum'].includes(id)||id===exhibit)return;
 exhibit=id;clearTimeout(pointerTimer);pointerTimer=0;pointerQueued=null;
 if(!isModelVisible()){cancelAnimationFrame(raf);raf=0;settle()}
 applyExhibit();resize();draw();
}
document.querySelectorAll('[data-exhibit]').forEach(b=>b.addEventListener('click',()=>selectExhibit(b.dataset.exhibit)));

function updateCollectionUI(state=client.state){
 const label=$('collection-state');if(!label)return;
 for(const id of ['participate','withdraw','retry-collection','exclude-visits'])$(id).disabled=!canCollect;
 $('collection-controls').hidden=!canCollect;
 $('demo-privacy').hidden=canCollect;
 if(!canCollect){
  label.textContent=isDemo?'no collection':'collection unavailable';
  $('participate').hidden=true;$('withdraw').hidden=true;$('retry-collection').hidden=true;
  $('collection-message').textContent='No application navigation collection. Browser-local diagnostics only; prior consent is ignored.';
  return;
 }
 label.textContent=state.error?'paused':!state.participating?'off':client.session?state.mode:'connecting';
 $('experiment').dataset.error=String(!!state.error);
 $('participate').hidden=state.participating;$('withdraw').hidden=!state.participating;
 $('retry-collection').hidden=!state.participating||!state.pending;
 $('collection-message').textContent=state.error||(!state.participating?'Sharing off. No session or navigation events are sent.':!client.session?'Connecting to the local collector…':`${state.mode==='test'?'Test data only; excluded from production training.':'Contributing navigation data.'} ${state.sent} labels sent · ${state.pending} pending · location ${state.country||'unknown'}.`);
 $('cohort-message').textContent='Returning-browser context: '+visits.context.cohort.replaceAll('_',' ')+'. Storage/browser history is not person identity.';
 $('retention-days').textContent=String(client.session?.retention_days||30);
}
function savePreference(participating){if(!canCollect)return;try{localStorage.setItem(preferenceKey,JSON.stringify({participating,exclude:$('exclude-visits').checked}));}catch{}}
async function startParticipation(){
 if(!canCollect)return;
 const generation=++participationGeneration;savePreference(true);
 await visits.begin(true);if(generation!==participationGeneration)return;
 await visits.touch(page);if(generation!==participationGeneration)return;
 const {continent,...context}=experimentContext();
 await client.start(context,{exclude:$('exclude-visits').checked});
 if(generation!==participationGeneration)return;
 lastEvent='Participation context updated';observe();updateCollectionUI();
}
async function stopParticipation(){
 if(!canCollect)return;
 participationGeneration++;savePreference(false);
 const deletion=client.withdraw();await visits.forget();
 lastEvent='Sharing stopped; browser history forgotten';observe();updateCollectionUI();
 await deletion;updateCollectionUI();
}
$('participate').addEventListener('click',()=>void startParticipation());
$('withdraw').addEventListener('click',()=>void stopParticipation());
$('retry-collection').addEventListener('click',()=>{if(canCollect)void client.retry()});
$('exclude-visits').addEventListener('change',async()=>{if(!canCollect)return;savePreference(client.state.participating);if(client.state.participating){await client.withdraw();await startParticipation();}});
$('experiment').addEventListener('toggle',()=>{if($('experiment').open)$('details').open=false;});
$('details').addEventListener('toggle',()=>{if($('details').open)$('experiment').open=false;});
function closeModelExplanation(restoreFocus=false){
 $('details').open=false;
 if(restoreFocus)$('details').querySelector('summary').focus({preventScroll:true});
}
$('close-details').addEventListener('click',()=>closeModelExplanation(true));
addEventListener('keydown',event=>{
 if(event.key==='Escape'&&$('details').open){event.preventDefault();closeModelExplanation(true);}
});
addEventListener('click',event=>{
 if($('details').open&&!$('details').contains(event.target))closeModelExplanation();
});
let savedPreference={};if(canCollect)try{savedPreference=JSON.parse(localStorage.getItem(preferenceKey)||'{}')||{};}catch{}
$('exclude-visits').checked=typeof savedPreference.exclude==='boolean'?savedPreference.exclude:localHost;

renderPage(page);motionLabel();updateCollectionUI();
void (async()=>{
 try{
  const response=await fetch(modelURL(location,siteConfig),{cache:'no-store',credentials:'omit',redirect:'error'});
  if(!response.ok)throw Error('Published artifact unavailable');
  const artifact=await response.json();
  if(!artifactAllowed(artifact,location,siteConfig))throw Error('Artifact not approved for this site mode');
  await learner.setArtifact(artifact);activeArtifact=artifact;lastEvent=artifact.metadata.version.startsWith('demo-pointer-')?'Demo-trained weights loaded · synthetic examples':'Published shared weights loaded';updateLearningUI();observe();
 }catch(error){$('model-state').textContent='Neutral bootstrap fallback · published model unavailable';}
 if(canCollect&&savedPreference.participating===true)await startParticipation();
})();
document.fonts.ready.then(()=>dispatchEvent(new Event("resize")));
