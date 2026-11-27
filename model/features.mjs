import {encodeFeatures as base, FEATURE_NAMES as BASE, OUTPUT_IDS, maskFor} from './base-features.mjs';
export {OUTPUT_IDS,maskFor};
const B=['Chrome','Safari','Firefox','Edge','other','unknown'],O=['Windows','macOS','Linux','Android','iOS','other','unknown'],C=['first_observed','returning','unknown'],G=['AF','AN','AS','EU','NA','OC','SA','unknown'],L=['en','de','fr','es','other','unknown'];
export const FEATURE_NAMES=Object.freeze([...BASE,...B.map(x=>'browser.'+x),...O.map(x=>'os.'+x),...C.map(x=>'cohort.'+x),'visit_bucket','recency_bucket','hour.sin','hour.cos','weekday.sin','weekday.cos',...OUTPUT_IDS.map(x=>'prior.'+x),...G.map(x=>'continent.'+x),...L.map(x=>'language.'+x),'history_known']);
const one=(values,value)=>values.map(x=>Number(x===(values.includes(value)?value:'unknown')));
const bucket=(value,max)=>Number.isInteger(value)&&value>=0&&value<=max?value/max:0;
const cycle=(value,max)=>Number.isInteger(value)&&value>=0&&value<max?[Math.sin(value/max*2*Math.PI),Math.cos(value/max*2*Math.PI)]:[0,0];
export function encodeFeatures(snapshot={}){const e=snapshot.experiment||{};return [...base(snapshot),...one(B,e.browser),...one(O,e.os),...one(C,e.cohort),bucket(e.visit_bucket,3),bucket(e.recency_bucket,4),...cycle(e.local_hour,24),...cycle(e.weekday,7),...OUTPUT_IDS.map(x=>Number(Array.isArray(e.prior_pages)&&e.prior_pages.includes(x))),...one(G,e.continent),...one(L,e.language),Number(e.history_known===true)];}
