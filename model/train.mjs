import {createModel,forward,gradients,loss} from './neural-model.mjs';
import {makeArtifact} from './artifact.mjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const time=r=>typeof r.created_at==='number'?r.created_at:Date.parse(r.created_at);
export function splitSessions(rows,{includeTest=false}={}){
 if(!Array.isArray(rows))throw Error('rows must be an array');const groups=new Map();
 for(const source of rows){
  let r=source;
  if(Array.isArray(source?.mask)){const mask=source.mask;if(mask.length!==3||!Array.from(mask).every(v=>v===0||v===1)||mask.filter(v=>v===0).length>1)throw Error('invalid API mask');r={...source,mask:mask.indexOf(0)};}
  if(!r||typeof r.session_id!=='string'||!r.session_id||!['production','test'].includes(r.mode)||!Number.isFinite(time(r))||!Array.isArray(r.features)||r.features.length!==72||!Array.from(r.features).every(x=>typeof x==='number'&&Number.isFinite(x)&&x>=-1&&x<=1)||!Number.isInteger(r.target)||r.target<0||r.target>2||!Number.isInteger(r.mask)||r.mask < -1||r.mask>2||r.target===r.mask||!['none','pointer','keyboard'].includes(r.cue_mode))throw Error('invalid export row');
  if(r.horizon!==undefined&&!['latest','legacy_latest'].includes(r.horizon))throw Error('invalid horizon');
  if(r.early_forecast!=null){const e=r.early_forecast;if(r.horizon!=='latest'||e.horizon!=='page_entry'||!Array.isArray(e.features)||e.features.length!==72||!e.features.every(x=>typeof x==='number'&&Number.isFinite(x)&&x>=-1&&x<=1)||e.features.slice(0,4).some((x,i)=>x!==r.features[i])||e.features.slice(11,20).some(x=>x!==0)||e.features.slice(23,26).some(x=>x!==0)||typeof e.model_version!=='string'||!/^[A-Za-z0-9._:-]{1,128}$/.test(e.model_version)||!Number.isFinite(e.elapsed_ms)||e.elapsed_ms<0||e.elapsed_ms>1800000)throw Error('invalid early forecast');}
  const current=r.features.slice(0,4);if(current.filter(x=>x===1).length!==1||current.some(x=>x!==0&&x!==1)||current.indexOf(1)-1!==r.mask)throw Error('source page/mask mismatch');
  if(!groups.has(r.session_id))groups.set(r.session_id,[]);const g=groups.get(r.session_id);if(g.length&&g[0].mode!==r.mode)throw Error('mixed session modes');g.push(structuredClone(r));
 }
 const ordered=[...groups.values()].filter(g=>includeTest||g[0].mode==='production').sort((a,b)=>Math.min(...a.map(time))-Math.min(...b.map(time))||a[0].session_id.localeCompare(b[0].session_id));
 if(ordered.length<2)throw Error('insufficient sessions for independent holdout');const holdouts=Math.max(1,Math.ceil(ordered.length/4));const boundary=ordered.length-holdouts;
 const train=ordered.slice(0,boundary).flat().sort((a,b)=>time(a)-time(b)),heldout=ordered.slice(boundary).flat().sort((a,b)=>time(a)-time(b));
 if(Math.max(...train.map(time))>=Math.min(...heldout.map(time)))throw Error('chronological session boundary overlaps; collect nonoverlapping sessions');
 return {train,heldout,split:{train:ordered.slice(0,boundary).map(g=>g[0].session_id),heldout:ordered.slice(boundary).map(g=>g[0].session_id)}};
}
export function evaluate(weights,train,heldout){
 const metric=(rows,training=train)=>{const counts=[1,1,1];training.forEach(r=>counts[r.target]++);if(!rows.length)return {rows:0,model:null,uniform:null,popularity:null,accuracy:null};let model=0,uniform=0,popularity=0,correct=0;for(const r of rows){model+=loss(weights,r.features,r.target,{mask:r.mask});uniform+=Math.log(r.mask===-1?3:2);const total=counts.reduce((s,n,i)=>s+(i===r.mask?0:n),0);popularity-=Math.log(counts[r.target]/total);const p=forward(weights,r.features,{mask:r.mask}).probs;correct+=Number(p.indexOf(Math.max(...p))===r.target);}return {rows:rows.length,model:model/rows.length,uniform:uniform/rows.length,popularity:popularity/rows.length,accuracy:correct/rows.length};};
 const early=rows=>rows.filter(r=>r.early_forecast?.horizon==='page_entry').map(r=>({...r,features:r.early_forecast.features}));
 return {overall:metric(heldout),latest:metric(heldout.filter(r=>r.horizon==='latest')),legacy:metric(heldout.filter(r=>!r.horizon||r.horizon==='legacy_latest')),page_entry:metric(early(heldout),early(train)),pre_hover:metric(heldout.filter(r=>r.cue_mode==='none')),hover_assisted:metric(heldout.filter(r=>r.cue_mode!=='none'))};
}
export function enoughData(s){return s.split.train.length+s.split.heldout.length>=20&&s.train.length+s.heldout.length>=60&&s.split.heldout.length>=5;}
export function beatsBaselines(e){const m=e.overall;return [m.model,m.uniform,m.popularity,m.accuracy].every(Number.isFinite)&&m.model<m.uniform&&m.model<m.popularity;}
export async function trainExport(input,{diagnostic=false,includeTest=false,epochs=80,learningRate=0.12}={}){
 if(input?.schema_version!==1)throw Error('unsupported export schema');if(includeTest&&!diagnostic)throw Error('include-test requires diagnostic mode');if(!Number.isInteger(epochs)||epochs<1||epochs>10000||!Number.isFinite(learningRate)||learningRate<=0||learningRate>1)throw Error('invalid optimizer options');
 const s=splitSessions(input.rows,{includeTest});if(!diagnostic&&!enoughData(s))throw Error('insufficient production data: need 20 sessions, 60 rows, 5 holdouts');
 const model=createModel();const keys=['W1','b1','W2','b2','W3','b3'];
 // Deterministic CPU mini-batches. No holdout gradients or early stopping.
 for(let epoch=0;epoch<epochs;epoch++)for(let start=0;start<s.train.length;start+=16){const batch=s.train.slice(start,start+16);const sum=Object.fromEntries(keys.map(k=>[k,model[k].map(v=>Array.isArray(v)?v.map(()=>0):0)]));for(const r of batch){const g=gradients(model,r.features,r.target,{mask:r.mask});for(const k of keys)sum[k].forEach((v,i)=>{if(Array.isArray(v))v.forEach((_,j)=>v[j]+=g[k][i][j]);else sum[k][i]+=g[k][i];});}for(const k of keys)model[k].forEach((v,i)=>{if(Array.isArray(v))v.forEach((w,j)=>v[j]=w-learningRate*(sum[k][i][j]/batch.length+0.0005*w));else model[k][i]-=learningRate*sum[k][i]/batch.length;});}
 const evaluation=evaluate(model,s.train,s.heldout);const artifact=await makeArtifact(model,{version:`mlp-v1-${Date.now()}`,kind:diagnostic?'diagnostic':'production',training_examples:s.train.length,training_sessions:s.split.train.length,evaluation,eligible:!diagnostic&&enoughData(s)&&beatsBaselines(evaluation),optimizer:{epochs,learningRate,batchSize:16},split_policy:'chronological-session-75/25-v1',dataset_rows:s.train.length+s.heldout.length,dataset_sessions:s.split.train.length+s.split.heldout.length});
 // PRIVATE candidate audit is needed for independent promotion checks. Never publish it.
 artifact.audit={schema_version:1,rows:[...s.train,...s.heldout],split:s.split};return artifact;
}
export function parseArgs(args,allowed){const result={};for(let i=0;i<args.length;i++){const name=args[i];if(!allowed.includes(name)||name in result)throw Error('unknown/duplicate option '+name);if(['--diagnostic','--include-test'].includes(name))result[name]=true;else {if(!args[i+1]||args[i+1].startsWith('--'))throw Error('missing option value');result[name]=args[++i];}}return result;}
async function main(){const a=parseArgs(process.argv.slice(2),['--input','--out','--diagnostic','--include-test','--epochs']);if(!a['--input']||!a['--out'])throw Error('--input and --out required');if(resolve(a['--input'])===resolve(a['--out']))throw Error('output must not overwrite source export');const artifact=await trainExport(JSON.parse(await readFile(a['--input'],'utf8')),{diagnostic:!!a['--diagnostic'],includeTest:!!a['--include-test'],epochs:a['--epochs']===undefined?80:Number(a['--epochs'])});await mkdir(dirname(resolve(a['--out'])),{recursive:true});await writeFile(a['--out'],JSON.stringify(artifact,null,2)+'\n',{mode:0o600});console.log(JSON.stringify(artifact.metadata));}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
