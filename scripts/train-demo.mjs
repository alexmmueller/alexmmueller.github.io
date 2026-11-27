import {encodeFeatures,OUTPUT_IDS} from '../model/features.mjs';
import {trainExport} from '../model/train.mjs';
import {makeArtifact} from '../model/artifact.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
// Explicit SYNTHETIC demonstration, not recorded users or a visitor predictor.
// Generator rule: cue/near-link examples usually lead to that link; entry labels
// are balanced. The resulting confidence is not calibrated to human behavior.
export function generateDemoRows({start=0}={}){
 let seed=491;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const rows=[];
 for(let s=0;s<120;s++)for(let j=0;j<6;j++){
  const target=s%3,page=random()<.65?'home':OUTPUT_IDS[(target+1+Math.floor(random()*2))%3];
  const mobile=s%4===0,width=mobile?390:1360,height=mobile?844:950;
  const cx=mobile?[.17,.5,.83]:[.81,.88,.95],cy=mobile?.13:.05;
  const near=j>=2,x=near?cx[target]+(random()-.5)*.015:random(),y=near?cy+(random()-.5)*.015:.4+random()*.5;
  const affinity=cx.map(c=>Math.exp(-6*((x-c)**2+(y-cy)**2)));
  const snapshot={page,visited:[page],viewportWidth:width,viewportHeight:height,visible:true,pageAgeSeconds:random()*40,
   cue:j>=3?OUTPUT_IDS[target]:null,cueMode:j>=3?(j===4?'keyboard':'pointer'):null,
   pointer:j===0||j===4||random()<.3?null:{x:x*100,y:y*100,type:'mouse',affinity},
   experiment:{browser:['Chrome','Safari','Firefox','unknown'][Math.floor(random()*4)],os:['macOS','Windows','unknown'][Math.floor(random()*3)],language:['de','en','unknown'][Math.floor(random()*3)]}};
  rows.push({session_id:`synthetic-demo-${s}`,mode:'test',created_at:start+s*1000+j,target,mask:OUTPUT_IDS.indexOf(page),cue_mode:snapshot.cueMode||'none',horizon:'latest',features:encodeFeatures(snapshot)});
 }
 return rows;
}
export async function trainDemo({rows=generateDemoRows()}={}){
 const a=await trainExport({schema_version:1,rows},{diagnostic:true,includeTest:true,epochs:180});
 return makeArtifact(a.weights,{...a.metadata,version:'demo-pointer-v1',kind:'diagnostic',eligible:false,provenance:'synthetic cue/proximity examples; not visitor evidence',generator:'balanced-pointer-v1',generated_examples:rows.length});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const a=await trainDemo();await mkdir('public',{recursive:true});await writeFile('public/model.demo.json',JSON.stringify(a)+'\n');
 console.log(JSON.stringify({kind:a.metadata.kind,version:a.metadata.version,synthetic:true,examples:a.metadata.generated_examples,output:'public/model.demo.json',visitor_evidence:false}));
}
