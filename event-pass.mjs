// A clock that has no idle ticks: one finite pass per submitted context.
export class EventPass {
 constructor({duration,onStart=()=>{},onProgress=()=>{},onFinish=()=>{}}){
  this.duration=duration;this.onStart=onStart;this.onProgress=onProgress;this.onFinish=onFinish;
  this.active=false;this.progress=1;this.current=null;
 }
 push(snapshot){
  if(this.active){this.pending=snapshot;return}
  this.current=snapshot;this.active=true;this.progress=0;
  this.onStart(snapshot);this.onProgress(0);
 }
 cancel(){this.active=false;this.progress=1;this.pending=undefined}
 advance(seconds){
  if(!this.active)return;
  this.progress=Math.min(1,this.progress+seconds/this.duration);
  this.onProgress(this.progress);
  if(this.progress>=1){
   this.active=false;this.onFinish(this.current);
   if(this.pending!==undefined){const next=this.pending;this.pending=undefined;this.push(next)}
  }
 }
}
