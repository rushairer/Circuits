/** A held button is a runtime contact, never a Project edit.
 * Capture on the stable app root because preview rendering replaces children.
 * Both the physical cap and inspector share the same contact ownership. */
type Surface='panel'|'canvas';
type Control={id:string;surface:Surface};
type Hold=Control&({pointerId:number}|{key:string});
export function bindUnoMomentaryButtons(root:HTMLElement,hooks:{
 canStart(id:string,surface:Surface):boolean;
 change(focusId?:string,surface?:Surface):void;
}){
 let hold:Hold|null=null;
 let suppressed:{x:number;y:number;until:number}|null=null;
 const pressed=new Set<string>();
 const button=(target:EventTarget|null):Control|null=>{
  const node=target instanceof Element?target.closest('[data-uno-momentary]'):null;
  if(!node||!root.contains(node))return null;
  const id=node.getAttribute('data-uno-momentary');
  if(!id)return null;
  return {id,surface:node instanceof SVGElement?'canvas':'panel'};
 };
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
  const previous=hold;
  if(clear())hooks.change(restoreFocus?previous?.id:undefined,previous?.surface);
 };
 const consume=(e:Event)=>{e.preventDefault();e.stopImmediatePropagation();};
 const suppress=(e:PointerEvent)=>{suppressed={x:e.clientX,y:e.clientY,until:e.timeStamp+800};};
 window.addEventListener('pointerdown',e=>{
  suppressed=null;
  const control=button(e.target);
  if(hold){consume(e);suppress(e);release();return;}
  if(!control||e.button!==0||!e.isPrimary||e.shiftKey||e.ctrlKey||e.metaKey||e.altKey)return;
  if(!hooks.canStart(control.id,control.surface))return;
  consume(e);hold={...control,pointerId:e.pointerId};pressed.add(control.id);
  try{root.setPointerCapture(e.pointerId)}catch{/* Synthetic events have no active native pointer. */}
  hooks.change(control.id,control.surface);
 },true);
 const pointerEnd=(e:PointerEvent)=>{
  if(hold&&'pointerId' in hold&&hold.pointerId===e.pointerId){
   consume(e);suppress(e);release(e.type==='pointerup');
  }
 };
 window.addEventListener('pointerup',pointerEnd,true);
 window.addEventListener('pointercancel',pointerEnd,true);
 root.addEventListener('lostpointercapture',pointerEnd);
 root.addEventListener('click',e=>{
  // A native compatibility click must not select a newly rendered part
  // after the contact's pointerup already completed the interaction.
  if(e.detail!==0&&suppressed&&e.timeStamp<=suppressed.until&&
    Math.hypot(e.clientX-suppressed.x,e.clientY-suppressed.y)<25)consume(e);
 },true);
 window.addEventListener('keydown',e=>{
  if(hold&&e.key==='Escape'){consume(e);release(true);return;}
  if(hold&&e.key==='Tab'){release(true);return;}
  const control=button(e.target);
  if(!control||![' ','Enter'].includes(e.key)||e.shiftKey||e.ctrlKey||e.metaKey||e.altKey)return;
  if(!hooks.canStart(control.id,control.surface))return;
  consume(e);
  if(hold||e.repeat)return;
  hold={...control,key:e.key};pressed.add(control.id);hooks.change(control.id,control.surface);
 },true);
 window.addEventListener('keyup',e=>{
  if(hold&&'key' in hold&&hold.key===e.key){consume(e);release(true);}
 },true);
 root.addEventListener('focusin',e=>{
  const control=button(e.target);
  if(hold&&'key' in hold&&(control?.id!==hold.id||control?.surface!==hold.surface))release();
 });
 window.addEventListener('blur',()=>release());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
 return {pressed:pressed as ReadonlySet<string>,clear};
}
