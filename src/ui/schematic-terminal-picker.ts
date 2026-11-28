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
 * existing confirmation handler remains the sole topology mutation path. */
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
