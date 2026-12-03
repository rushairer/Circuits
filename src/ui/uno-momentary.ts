/** A held button is a runtime contact, never a Project edit.
 * Capture on the stable app root because preview rendering replaces children. */
type Hold={id:string;pointerId:number}|{id:string;key:string};
export function bindUnoMomentaryButtons(root:HTMLElement,hooks:{
 canStart(id:string):boolean;
 change(focusId?:string):void;
}){
 let hold:Hold|null=null;
 const pressed=new Set<string>();
 const button=(target:EventTarget|null)=>target instanceof Element?
  target.closest<HTMLButtonElement>('button[data-uno-momentary]'):null;
 const clear=()=>{
  const previous=hold;
  if(!previous)return false;
  hold=null;pressed.clear();
  if('pointerId' in previous&&root.hasPointerCapture(previous.pointerId)){
   try{root.releasePointerCapture(previous.pointerId)}catch{/* Capture may already be lost. */}
  }
  return true;
 };
 const release=(restoreFocus=false)=>{
  const id=hold?.id;
  if(clear())hooks.change(restoreFocus?id:undefined);
 };
 const consume=(e:Event)=>{e.preventDefault();e.stopImmediatePropagation();};
 window.addEventListener('pointerdown',e=>{
  const control=button(e.target);
  if(hold){consume(e);release();return;}
  if(!control||!root.contains(control)||e.button!==0||!e.isPrimary)return;
  const id=control.dataset.unoMomentary!;
  if(!hooks.canStart(id))return;
  consume(e);hold={id,pointerId:e.pointerId};pressed.add(id);
  try{root.setPointerCapture(e.pointerId)}catch{/* Synthetic events have no active native pointer. */}
  hooks.change(id);
 },true);
 const pointerEnd=(e:PointerEvent)=>{
  if(hold&&'pointerId' in hold&&hold.pointerId===e.pointerId){
   consume(e);release(e.type==='pointerup');
  }
 };
 window.addEventListener('pointerup',pointerEnd,true);
 window.addEventListener('pointercancel',pointerEnd,true);
 root.addEventListener('lostpointercapture',pointerEnd);
 window.addEventListener('keydown',e=>{
  if(hold&&e.key==='Escape'){consume(e);release(true);return;}
  if(hold&&e.key==='Tab'){release(true);return;}
  const control=button(e.target);
  if(!control||!root.contains(control)||![' ','Enter'].includes(e.key))return;
  consume(e);
  const id=control.dataset.unoMomentary!;
  if(hold||e.repeat||!hooks.canStart(id))return;
  hold={id,key:e.key};pressed.add(id);hooks.change(id);
 },true);
 window.addEventListener('keyup',e=>{
  if(hold&&'key' in hold&&hold.key===e.key){consume(e);release(true);}
 },true);
 root.addEventListener('focusin',e=>{
  if(hold&&'key' in hold&&button(e.target)?.dataset.unoMomentary!==hold.id)release();
 });
 window.addEventListener('blur',()=>release());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
 return {pressed:pressed as ReadonlySet<string>,clear};
}
