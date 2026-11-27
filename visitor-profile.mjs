export const HISTORY_KEY='nav-experiment.history.v1';
export const IDLE_MS=30*60*1000;

// Parse categories transiently. Never return or persist the raw UA/platform.
export function detectBrowserContext({userAgent='',language='',maxTouchPoints=0}={}){
 const ua=String(userAgent);
 const browser=!ua?'unknown':/Edg(?:e|A|iOS)?\//.test(ua)?'Edge':/(Firefox|FxiOS)\//.test(ua)?'Firefox':/(Chrome|CriOS)\//.test(ua)?'Chrome':/Safari\//.test(ua)?'Safari':'other';
 const os=!ua?'unknown':/(iPhone|iPad|iPod)/.test(ua)||(/Macintosh/.test(ua)&&maxTouchPoints>1)?'iOS':/Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':/(Macintosh|Mac OS)/.test(ua)?'macOS':/Linux/.test(ua)?'Linux':'other';
 const lang=String(language).toLowerCase().split('-')[0];
 return {browser,os,language:!lang?'unknown':['en','de','fr','es'].includes(lang)?lang:'other'};
}

export class BrowserVisits{
 constructor({storage,locks=globalThis.navigator?.locks,clock=Date.now}={}){this.storage=storage;this.locks=locks;this.clock=clock;this.active=false;this.generation=0;this.context=unknownVisit();}
 async begin(participating=false){this.active=participating;return this._update();}
 async touch(page){return this._update(page);}
 async _update(page){
  if(!this.active){this.context=unknownVisit();return this.context;}
  const generation=this.generation;
  try{
   if(!this.locks?.request)throw Error('Safe cross-tab persistence unavailable');
   return await this.locks.request('nav-experiment.visit.v1',()=>{
    if(!this.active||generation!==this.generation)return unknownVisit();
    const storage=this.storage??globalThis.localStorage;
    const raw=storage.getItem(HISTORY_KEY),previous=raw===null?null:JSON.parse(raw);
    const next=advanceVisit(previous,this.clock());
    if(PAGES.includes(page)&&!next.record.pages.includes(page))next.record.pages.push(page);
    storage.setItem(HISTORY_KEY,JSON.stringify(next.record));
    this.context=next.context;return {...this.context,prior_pages:[...this.context.prior_pages]};
   });
  }catch{this.context=unknownVisit();return this.context;}
 }
 async forget(){
  this.active=false;this.generation++;this.context=unknownVisit();
  try{(this.storage??globalThis.localStorage).removeItem(HISTORY_KEY);}catch{}
 }
}
const PAGES=['about','writing','contact'];
const pageList=x=>PAGES.filter(id=>Array.isArray(x)&&x.includes(id));
export const unknownVisit=()=>({cohort:'unknown',visit_bucket:0,recency_bucket:0,prior_pages:[],history_known:false});
export function advanceVisit(previous,now){
 if(!Number.isFinite(now)||now<0)throw Error('Invalid clock');
 let record;
 if(previous===null){
  record={v:1,count:1,started_at:now,last_activity:now,pages:[],prior_pages:[],cohort:'first_observed',recency_bucket:0};
 }else{
  if(previous.v!==1||!Number.isInteger(previous.count)||previous.count<1||!Number.isFinite(previous.last_activity)||!Number.isFinite(previous.started_at)||!Array.isArray(previous.pages)||!Array.isArray(previous.prior_pages)||!['first_observed','returning'].includes(previous.cohort)||!Number.isInteger(previous.recency_bucket)||previous.recency_bucket<0||previous.recency_bucket>4||now<previous.last_activity)throw Error('Unusable browser history');
  const elapsed=now-previous.last_activity,newVisit=elapsed>=IDLE_MS;
  record={...previous,pages:pageList(previous.pages),prior_pages:pageList(previous.prior_pages),last_activity:now};
  if(newVisit){record.count=Math.min(1000,record.count+1);record.started_at=now;record.cohort='returning';record.prior_pages=[...record.pages];record.recency_bucket=elapsed<86400000?1:elapsed<604800000?2:elapsed<2592000000?3:4;}
 }
 const count=record.count;
 return {record,context:{cohort:record.cohort,visit_bucket:count===1?0:count===2?1:count<6?2:3,recency_bucket:record.recency_bucket,prior_pages:[...record.prior_pages],history_known:true}};
}
