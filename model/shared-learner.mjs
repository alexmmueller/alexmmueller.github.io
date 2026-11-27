import {encodeFeatures,maskFor,OUTPUT_IDS} from './features.mjs';
import {createModel,forward} from './neural-model.mjs';
import {validateArtifact} from './artifact.mjs';
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
export class SharedLearner{
 #weights=createModel();#metadata={version:'bootstrap-v1',kind:'bootstrap',training_examples:0,training_sessions:0};#revision=0;#labels=0;#counts=[1,1,1];#loss={model:0,uniform:0,popularity:0,heuristic:0};#issued=new WeakSet();#used=new WeakSet();#onLabel;#entry=null;#entryConsumed=false;#epoch=0;#epochs=new WeakMap();
 constructor({onLabel=()=>{},artifact}={}){this.#onLabel=onLabel;this.ready=artifact?this.setArtifact(artifact):Promise.resolve();}
 async setArtifact(artifact){const a=await validateArtifact(artifact);this.#weights=freeze(a.weights);this.#metadata=freeze(a.metadata);this.#revision++;}
 infer(snapshot){const copy=structuredClone(snapshot),features=encodeFeatures(copy),mask=maskFor(copy.page);const result=freeze({features,mask,trace:forward(this.#weights,features,{mask}),revision:this.#revision,snapshot:copy,model_version:this.#metadata.version});this.#issued.add(result);this.#epochs.set(result,this.#epoch);return result;}
 beginPage(snapshot){this.#epoch++;this.#entryConsumed=false;this.#entry=snapshot.cue||snapshot.cueMode||snapshot.pointer?null:this.infer(snapshot);return this.#entry;}
 get earlyForecast(){return this.#entry;}
 learn(forecast,targetId){const target=OUTPUT_IDS.indexOf(targetId);if(this.#entryConsumed||this.#epochs.get(forecast)!==this.#epoch||!this.#issued.has(forecast)||this.#used.has(forecast)||target<0||target===forecast.mask)return {accepted:false};this.#used.add(forecast);if(this.#entry)this.#entryConsumed=true;const {features,mask,trace,snapshot}=forecast;const before=trace.probs[target];const allowed=OUTPUT_IDS.filter((_,i)=>i!==mask).length,total=this.#counts.reduce((s,n,i)=>s+(i===mask?0:n),0);const cue=OUTPUT_IDS.indexOf(snapshot.cue),validCue=cue>=0&&cue!==mask;const heuristic=validCue?(target===cue?0.8:0.2/(allowed-1)):1/allowed;
 const max=Math.max(...trace.logits.filter((_,i)=>i!==mask));this.#loss.model+=(max-trace.logits[target])+Math.log(trace.logits.reduce((sum,z,i)=>sum+(i===mask?0:Math.exp(z-max)),0));
 for(const [k,p] of Object.entries({uniform:1/allowed,popularity:this.#counts[target]/total,heuristic}))this.#loss[k]+=-Math.log(p);this.#counts[target]++;this.#labels++;this.#onLabel(freeze({features,mask,target,snapshot,model_version:forecast.model_version,horizon:'latest',early_forecast:this.#entry&&this.#entry.snapshot.page===snapshot.page?{...this.#entry,horizon:'page_entry'}:null}));return {accepted:true,before};}
 resetDiagnostics(){this.#entry=null;this.#entryConsumed=false;this.#labels=0;this.#counts=[1,1,1];this.#loss={model:0,uniform:0,popularity:0,heuristic:0};this.#issued=new WeakSet();this.#used=new WeakSet();}
 summary(){return {examples:this.#labels,trainingExamples:this.#metadata.training_examples,trainingSessions:this.#metadata.training_sessions,version:this.#metadata.version,kind:this.#metadata.kind,revision:this.#revision,losses:Object.fromEntries(Object.entries(this.#loss).map(([k,v])=>[k,this.#labels?v/this.#labels:null]))};}
}
