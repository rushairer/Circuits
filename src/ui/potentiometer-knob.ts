/** Runtime-only rotary control. Pointer coordinates are transformed into
 * the rotated/scaled part's local space, not the browser's screen axes.
 * Capture on the stable root because every changed snapshot replaces SVG. */
export function knobPosition(x:number,y:number):number|null {
 const dx=x-60,dy=y-54;
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.hypot(dx,dy)<8)return null;
 const degrees=Math.atan2(dx,-dy)*180/Math.PI;
 // The bottom 90-degree mechanical gap is intentionally inactive.
 if(Math.abs(degrees)>135)return null;
 return Math.round((degrees+135)*100/270);
}
export function bindPotentiometerKnob(root:HTMLElement,hooks:{
 canStart(id:string):boolean;
 position(id:string):number;
 change(id:string,position:number):void;
}){
 let hold:{id:string;pointerId:number;inverse:DOMMatrix}|null=null;
 let suppressed:{x:number;y:number;until:number}|null=null;
 const control=(target:EventTarget|null)=>{
  const node=target instanceof Element?target.closest('[data-pot-knob]'):null;
  return node instanceof SVGGraphicsElement&&root.contains(node)?node:null;
 };
 const consume=(e:Event)=>{e.preventDefault();e.stopImmediatePropagation();};
 const clear=()=>{
  const previous=hold;hold=null;
  if(previous&&root.hasPointerCapture(previous.pointerId)){
   try{root.releasePointerCapture(previous.pointerId)}catch{/* Already lost. */}
  }
 };
 const update=(e:PointerEvent)=>{
  if(!hold)return;
  const p=hold.inverse.transformPoint({x:e.clientX,y:e.clientY});
  const value=knobPosition(p.x,p.y);
  if(value!==null&&value!==hooks.position(hold.id))hooks.change(hold.id,value);
 };
 window.addEventListener('pointerdown',e=>{
  suppressed=null;
  if(hold){consume(e);clear();return;}
  const node=control(e.target),id=node?.getAttribute('data-pot-knob');
  if(!node||!id||e.button!==0||!e.isPrimary||e.shiftKey||e.ctrlKey||e.metaKey||e.altKey||!hooks.canStart(id))return;
  const ctm=node.getScreenCTM();if(!ctm)return;
  consume(e);hold={id,pointerId:e.pointerId,inverse:ctm.inverse()};
  try{root.setPointerCapture(e.pointerId)}catch{/* Synthetic events. */}
  update(e);
 },true);
 window.addEventListener('pointermove',e=>{
  if(hold?.pointerId!==e.pointerId)return;
  consume(e);update(e);
 },true);
 const finish=(e:PointerEvent)=>{
  if(hold?.pointerId!==e.pointerId)return;
  consume(e);suppressed={x:e.clientX,y:e.clientY,until:e.timeStamp+800};
  if(e.type==='pointerup')update(e);
  clear();
 };
 window.addEventListener('pointerup',finish,true);
 window.addEventListener('pointercancel',finish,true);
 root.addEventListener('lostpointercapture',finish);
 root.addEventListener('click',e=>{
  if(e.detail!==0&&suppressed&&e.timeStamp<=suppressed.until&&Math.hypot(e.clientX-suppressed.x,e.clientY-suppressed.y)<25)consume(e);
 },true);
 window.addEventListener('keydown',e=>{
  if(hold&&e.key==='Escape'){consume(e);clear();return;}
  const id=control(e.target)?.getAttribute('data-pot-knob');
  if(!id||e.ctrlKey||e.metaKey||e.altKey||!hooks.canStart(id))return;
  const before=hooks.position(id);
  const delta=e.shiftKey?10:1;
  const next=e.key==='Home'?0:e.key==='End'?100:
   ['ArrowUp','ArrowRight'].includes(e.key)?Math.min(100,before+delta):
   ['ArrowDown','ArrowLeft'].includes(e.key)?Math.max(0,before-delta):null;
  if(next===null)return;
  consume(e);if(next!==before)hooks.change(id,next);
 },true);
 window.addEventListener('blur',clear);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
 return {clear};
}
