// Anonymous participation-scoped tokens only; never a Cloudflare/GitHub credential.
export class ExperimentClient{
 constructor({fetcher=(...args)=>globalThis.fetch(...args),onState=()=>{},base='',retryDelays=[200,800]}={}){
  this.retryDelays=retryDelays;this.attempts=new Map();
  this.fetcher=fetcher;this.onState=onState;this.base=base.replace(/\/$/,'');this.queue=[];this.session=null;this.generation=0;this.flushing=null;
  this.state={participating:false,mode:'local_only',sent:0,pending:0,error:null,country:null,continent:'unknown'};
 }
 _emit(){this.state.pending=this.queue.length;this.onState({...this.state});}
 async start(context,{exclude=false}={}){
  this.generation++;const generation=this.generation;this.state.participating=true;this.state.error=null;this._emit();
  try{
   const response=await this.fetcher(this.base+'/api/sessions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({consent_version:'v1',participate:true,exclude_from_training:exclude,context})});
   if(!response.ok)throw Error('Session unavailable ('+response.status+')');
   const session=await response.json();
   if(!session.session_id||!session.token||!['test','production'].includes(session.mode))throw Error('Invalid session response');
   if(generation!==this.generation||!this.state.participating){await this._delete(session);return {...this.state};}
   this.session=session;this.state={...this.state,mode:session.mode,country:session.country??null,continent:session.continent??'unknown'};this._emit();
   return {...this.state};
  }catch(error){if(generation===this.generation){this.state.error=error.message;this._emit();}return {...this.state};}
 }
 record(row){
  if(!this.state.participating||!this.session)return false;
  if(this.queue.length>=20){this.state.error='Local queue full; navigation still works';this._emit();return false;}
  this.queue.push({session_id:this.session.session_id,event_id:crypto.randomUUID(),source_page:row.snapshot.page,target:row.target,features:[...row.features],model_version:row.model_version,cue_mode:row.snapshot.cue?row.snapshot.cueMode:'none',horizon:'latest',early_forecast:row.early_forecast?{horizon:'page_entry',features:[...row.early_forecast.features],model_version:row.early_forecast.model_version,elapsed_ms:Math.max(0,Math.round((row.early_forecast.snapshot.pageAgeSeconds||0)*1000))}:null,elapsed_ms:Math.max(0,Math.round((row.snapshot.pageAgeSeconds||0)*1000))});
  this._emit();void this.flush();return true;
 }
 async flush(){
  if(this.flushing)return this.flushing;
  if(!this.state.participating||!this.session||!this.queue.length)return;
  this.flushing=this._flush();try{await this.flushing;}finally{this.flushing=null;}
 }
 async _flush(){
  const generation=this.generation;
  while(this.state.participating&&this.session&&this.queue.length&&generation===this.generation){
   const row=this.queue[0],attempt=this.attempts.get(row.event_id)||0;
   if(attempt>=3)break;
   this.attempts.set(row.event_id,attempt+1);
   try{
    const response=await this.fetcher(this.base+'/api/transitions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+this.session.token},body:JSON.stringify(row)});
    if(!response.ok){const error=Error('Collection paused ('+response.status+')');error.retryable=response.status>=500||response.status===429;throw error;}
    if(generation!==this.generation)return;
    this.queue.shift();this.attempts.delete(row.event_id);this.state.sent++;this.state.error=null;this._emit();
   }catch(error){
    if(generation!==this.generation)return;
    this.state.error=error.message;this._emit();
    if(error.retryable===false||attempt>=2)break;
    await new Promise(resolve=>setTimeout(resolve,this.retryDelays[attempt]??800));
   }
  }
 }
 async retry(){this.attempts.clear();return this.flush();}
 async _delete(session){const r=await this.fetcher(this.base+'/api/sessions/'+encodeURIComponent(session.session_id),{method:'DELETE',headers:{Authorization:'Bearer '+session.token}});if(!r.ok)throw Error('Deletion not confirmed ('+r.status+')');}
 async withdraw(){
  const session=this.session;this.generation++;this.session=null;this.queue=[];this.attempts.clear();this.state.participating=false;this.state.mode='local_only';this.state.country=null;this.state.continent='unknown';this.state.error=null;this._emit();
  if(session)try{await this._delete(session);}catch(error){this.state.error='Collection stopped; '+error.message;this._emit();}
 }
}
