/** Live SVG affordances for the explicit connection editor. Never exported. */
function controls(root:HTMLElement){
 const editor=root.querySelector<HTMLDetailsElement>('.schematic-workspace .schematic-connect');
 const from=editor?.querySelector<HTMLSelectElement>('#schematic-connect-from');
 const to=editor?.querySelector<HTMLSelectElement>('#schematic-connect-to');
 const status=editor?.querySelector<HTMLElement>('#schematic-connect-status');
 const svg=root.querySelector<SVGSVGElement>('.schematic-workspace .schematic-svg');
 return editor&&from&&to&&status&&svg?{editor,from,to,status,svg}:null;
}
const hasOption=(select:HTMLSelectElement,key:string)=>Array.from(select.options).some(o=>o.value===key);

export function syncSchematicTerminalPicker(root:HTMLElement):void {
 const ui=controls(root);if(!ui)return;
 const {editor,from,to,svg}=ui;
 const active=editor.open&&!from.disabled&&!to.disabled;
 svg.toggleAttribute('data-schematic-picking',active);
 for(const group of Array.from(svg.querySelectorAll<SVGGElement>('.sch-terminal[data-terminal]'))){
  const key=group.getAttribute('data-terminal')??'';
  let marker=group.querySelector<SVGCircleElement>('.sch-terminal-picker');
  if(!active||!key||!hasOption(from,key)){marker?.remove();continue;}
  if(!marker){
   const contact=group.querySelector<SVGCircleElement>('circle');
   const lead=group.querySelector<SVGPathElement>('.sch-pin-lead');
   let point:{x:number;y:number}|null=contact?{x:contact.cx.baseVal.value,y:contact.cy.baseVal.value}:null;
   if(!point&&lead){
    const length=lead.getTotalLength();
    if(length>0)point=lead.getPointAtLength(length/2);
   }
   if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y))continue;
   marker=document.createElementNS('http://www.w3.org/2000/svg','circle');
   marker.setAttribute('class','sch-terminal-picker');
   marker.setAttribute('cx',String(point.x));marker.setAttribute('cy',String(point.y));
   marker.setAttribute('r','7');
   const title=document.createElementNS('http://www.w3.org/2000/svg','title');
   title.textContent=Array.from(from.options).find(o=>o.value===key)?.textContent??key;
   marker.append(title);group.append(marker);
  }
  marker.setAttribute('data-pick-state',key===from.value?'from':key===to.value?'to':'idle');
 }
}

/** Only select a real terminal, never a projected rail or crossover. The
 * the explicit form and direct drag share the canonical commit handler. */
export function pickSchematicTerminal(root:HTMLElement,target:Element):boolean {
 const ui=controls(root);
 if(!ui||!ui.editor.open||ui.from.disabled||ui.to.disabled)return false;
 const group=target.closest('.sch-terminal[data-terminal]');
 if(!group||!ui.svg.contains(group))return false;
 const key=group.getAttribute('data-terminal')??'';
 if(!key||!hasOption(ui.from,key))return false;
 if(!ui.from.value||ui.to.value){ui.from.value=key;ui.to.value='';}
 else if(ui.from.value===key){ui.from.value='';}
 else ui.to.value=key;
 ui.status.textContent=ui.to.value?'已选起点和终点，请确认接线。':ui.from.value?'请选择另一个器件引脚。':'';
 syncSchematicTerminalPicker(root);
 return true;
}
export function clearSchematicTerminalPicker(root:HTMLElement):void {
 const ui=controls(root);if(!ui||ui.from.disabled)return;
 ui.from.value='';ui.to.value='';ui.status.textContent='';
 syncSchematicTerminalPicker(root);
}
export function snapshotSchematicTerminalPicker(root:HTMLElement){
 const ui=controls(root);
 return ui?.editor.open?{from:ui.from.value,to:ui.to.value,status:ui.status.textContent??''}:null;
}
export function restoreSchematicTerminalPicker(root:HTMLElement,draft:ReturnType<typeof snapshotSchematicTerminalPicker>):void {
 const ui=controls(root);if(!ui||!draft)return;
 ui.editor.open=true;
 if(!ui.from.disabled&&!ui.to.disabled){
  if(hasOption(ui.from,draft.from))ui.from.value=draft.from;
  if(hasOption(ui.to,draft.to))ui.to.value=draft.to;
  ui.status.textContent=draft.status;
 }
 syncSchematicTerminalPicker(root);
}

/** A drag is preview-only until a valid terminal release, then delegates
 * to the same canonical mutation handler as the form. The stable canvas
 * pointer session owns cancellation and compatibility clicks. */
type TerminalPointer={target:Element;pointerId:number;button:number;clientX:number;clientY:number;dragged:boolean};
type DragPoint={x:number;y:number};
export function createSchematicTerminalDrag(root:HTMLElement,connect:(from:string,to:string)=>void){
 let gesture:{id:number;svg:SVGSVGElement;key:string;start:DragPoint;path:SVGPathElement|null;hover:SVGCircleElement|null}|null=null;
 const markerAt=(target:Element,svg:SVGSVGElement)=> {
  const marker=target.closest<SVGCircleElement>('.sch-terminal-picker');
  return marker&&svg.contains(marker)?marker:null;
 };
 const keyOf=(marker:SVGCircleElement)=>marker.closest('.sch-terminal[data-terminal]')?.getAttribute('data-terminal')??'';
 const local=(svg:SVGSVGElement,x:number,y:number):DragPoint|null=>{
  const matrix=svg.getScreenCTM();if(!matrix)return null;
  const p=new DOMPoint(x,y).matrixTransform(matrix.inverse());
  return Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:p.x,y:p.y}:null;
 };
 const anchor=(svg:SVGSVGElement,marker:SVGCircleElement)=>{
  const matrix=marker.getScreenCTM();if(!matrix)return null;
  const p=new DOMPoint(marker.cx.baseVal.value,marker.cy.baseVal.value).matrixTransform(matrix);
  return local(svg,p.x,p.y);
 };
 const cancel=()=>{
  gesture?.path?.remove();gesture?.hover?.removeAttribute('data-drag-target');gesture=null;
 };
 const destination=(target:Element)=>{
  const ui=controls(root),g=gesture;
  if(!g||!ui||ui.svg!==g.svg||!ui.editor.open||ui.from.disabled||ui.to.disabled)return null;
  const marker=markerAt(target,g.svg),key=marker?keyOf(marker):'';
  return marker&&key&&key!==g.key&&hasOption(ui.to,key)?{marker,key,ui}:null;
 };
 return {
  begin(e:TerminalPointer):boolean{
   const ui=controls(root);
   if(e.button!==0||!ui||!ui.editor.open||ui.from.disabled||ui.to.disabled)return false;
   const marker=markerAt(e.target,ui.svg),key=marker?keyOf(marker):'';
   if(!marker||!key||!hasOption(ui.from,key))return false;
   const start=anchor(ui.svg,marker);if(!start)return false;
   cancel();gesture={id:e.pointerId,svg:ui.svg,key,start,path:null,hover:null};return true;
  },
  move(e:TerminalPointer):boolean{
   const g=gesture;if(!g||g.id!==e.pointerId)return false;
   if(!g.svg.isConnected){cancel();return true;}
   if(!e.dragged)return true;
   const target=destination(e.target);
   const end=target?anchor(g.svg,target.marker):local(g.svg,e.clientX,e.clientY);
   if(!end)return true;
   if(!g.path){
    g.path=document.createElementNS('http://www.w3.org/2000/svg','path');
    g.path.setAttribute('class','sch-terminal-drag-preview');
    g.path.setAttribute('aria-hidden','true');g.path.setAttribute('pointer-events','none');
    g.svg.append(g.path);
   }
   g.path.setAttribute('d','M'+g.start.x+' '+g.start.y+' H'+end.x+' V'+end.y);
   g.path.toggleAttribute('data-target-acquired',!!target);
   g.hover?.removeAttribute('data-drag-target');
   g.hover=target?.marker??null;g.hover?.setAttribute('data-drag-target','true');
   return true;
  },
  end(e:TerminalPointer):boolean{
   const g=gesture;if(!g||g.id!==e.pointerId)return false;
   const target=e.dragged?destination(e.target):null;
   cancel();
   // Cancel preview before the callback, which may replace the entire SVG.
   // Short taps still use the ordinary click picker. Invalid drops never
   // change the prior form draft; the canonical validator handles duplicates.
   if(target)connect(g.key,target.key);
   return true;
  },
  cancel
 };
}
