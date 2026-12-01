import type { SchematicDiagram } from '../core/schematic.js';
import { schematicBendDragOrigin } from '../core/schematic-bend-edit.js';
import { sharedSchematicApproachLanes,sharedSchematicApproachGrip,sharedSchematicJunctionGrips } from '../core/schematic-shared-approach.js';
import { sharedSchematicHorizontalRows,sharedSchematicHorizontalGrip,sharedSchematicHorizontalJunctionGrips } from '../core/schematic-shared-row.js';
import { sharedSchematicDualJunctions } from '../core/schematic-shared-junction.js';
import { routeManualSchematic } from '../core/schematic-manual-routing.js';
import { schematicAutomaticGrip,schematicAutomaticEntryGrip,schematicAutomaticApproachGrip } from '../core/schematic-automatic-grip.js';
import { schematicSegmentGrips,constrainSchematicSegmentPoint,type SegmentAxis } from '../core/schematic-segment-grips.js';
import { schematicDragPosition } from './schematic-component-drag.js';

type Point={x:number;y:number};
type Pointer={target:Element;pointerId:number;button:number;clientX:number;clientY:number;dragged:boolean};
type Plan={position:Point;grid:number;preview(position:Point):string|null;commit(position:Point):void;reject():void};
const ns='http://www.w3.org/2000/svg';
function handleAt(target:Element):SVGRectElement|null {
 return target.closest<SVGRectElement>('.schematic-workspace .schematic-svg[data-layout-draggable] :is(.sch-bend-handle,.sch-segment-handle)');
}
export const isSchematicBendDragTarget=(target:Element)=>Boolean(handleAt(target));

/** Live-only handles for stored corners, plus creation seeds on the selected
 * component's routed escape stubs. Stale/unrouted corners remain repairable
 * through the numeric inspector. */
export function syncSchematicBendHandles(root:HTMLElement,diagram:SchematicDiagram,enabled:boolean,selectedPart='',selectedNet=''){
 const svg=root.querySelector<SVGSVGElement>('.schematic-workspace .schematic-svg');
 if(!svg)return;
 svg.querySelector('[data-schematic-bend-handles]')?.remove();
 if(!enabled||!diagram.manualLayout)return;
 const routed=new Set(Array.from(svg.querySelectorAll('[data-manual-route-layer] [data-route-terminal]'))
  .map(node=>node.getAttribute('data-route-terminal')));
 const layer=document.createElementNS(ns,'g');
 layer.setAttribute('data-schematic-bend-handles','');
 layer.setAttribute('data-shared-focus',selectedNet);
 // Existing authored handles take precedence over creation seeds in crowded gaps.
 const stored=diagram.components.flatMap(c=>c.terminals.filter(t=>t.manualBend&&routed.has(c.id+'::'+t.pinId)).flatMap(t=>[t.manualBend!,...(t.manualBend!.via??[])]));
 for(const component of diagram.components)for(const terminal of component.terminals){
  if(!routed.has(component.id+'::'+terminal.pinId))continue;
  const authored=Boolean(terminal.manualBend);
  const count=1+(terminal.manualBend?.via?.length??0);
  const limit=count+(authored&&component.id===selectedPart?1:0);
  for(let index=0;index<limit;index++){
   const isStored=authored&&index<count;
   const bend=schematicBendDragOrigin(diagram,component.id,terminal.pinId,selectedPart,index);
   if(!bend)continue;
   if(!isStored&&stored.some(p=>Math.abs(p.x-bend.x)<14&&Math.abs(p.y-bend.y)<14))continue;
   if(!isStored)stored.push(bend);
   const node=document.createElementNS(ns,'rect');
   node.setAttribute('class','sch-bend-handle'+(isStored?'':' sch-bend-seed'));
   node.setAttribute('data-bend-kind',isStored?'stored':'seed');
   node.setAttribute('data-bend-part',component.id);node.setAttribute('data-bend-pin',terminal.pinId);
   node.setAttribute('data-schematic-bend-index',String(index));
   node.setAttribute('x',String(bend.x-5));node.setAttribute('y',String(bend.y-5));
   node.setAttribute('width','10');node.setAttribute('height','10');node.setAttribute('rx','2');
   const title=document.createElementNS(ns,'title');
   title.textContent=(isStored?'拖动折点 '+(index+1)+'；双击删除此折点 ':'拖动创建折点 '+(index+1)+' ')+component.reference+' / '+terminal.pinId;
   node.append(title);layer.append(node);
  }
 }
 // Authored entry, internal and horizontal tail legs have a reversible one-axis representation. Use
 // actual routed geometry; do not offer controls on shared or unsafe strokes.
 const selected=diagram.components.find(c=>c.id===selectedPart);
 if(selected||selectedNet){
  const routing=routeManualSchematic(diagram);
  const controls=[...stored,...routing.crossings];
  const blocked=[...controls,...routing.junctions];
  if(selected)for(const terminal of selected.terminals){
   const bend=terminal.manualBend;
   const path=routing.paths.find(p=>p.componentId===selected.id&&p.pinId===terminal.pinId);
   if(!path)continue;
   const others=routing.paths.filter(p=>p!==path).map(p=>p.points);
   const automatic=bend?null:schematicAutomaticGrip(path.points,selected.x+selected.width+8,blocked,others);
   const entry=bend?null:schematicAutomaticEntryGrip(path.points,selected.x+selected.width+8,blocked,others);
   const approach=bend?null:schematicAutomaticApproachGrip(path.points,selected.x+selected.width+8,blocked,others);
   const grips=bend?schematicSegmentGrips(path.points,[bend,...(bend.via??[])],blocked,others,true):[
    ...(automatic?[{index:0,axis:'horizontal' as const,center:automatic.center,kind:'automatic' as const}]:[]),
    ...(entry?[{index:0,axis:'vertical' as const,center:entry.center,kind:'automatic-entry' as const}]:[]),
    ...(approach?[{index:-1,axis:'vertical' as const,center:approach.center,kind:'approach' as const}]:[])
   ];
   for(const grip of grips){
    const horizontal=grip.axis==='horizontal',w=horizontal?18:8,h=horizontal?8:18;
    const node=document.createElementNS(ns,'rect');
    node.setAttribute('class','sch-segment-handle');
    node.setAttribute('data-bend-part',selected.id);node.setAttribute('data-bend-pin',terminal.pinId);
    node.setAttribute('data-segment-bend-index',String(grip.index));
    node.setAttribute('data-segment-axis',grip.axis);
    if(grip.kind)node.setAttribute('data-segment-kind',grip.kind);
    node.setAttribute('x',String(grip.center.x-w/2));node.setAttribute('y',String(grip.center.y-h/2));
    node.setAttribute('width',String(w));node.setAttribute('height',String(h));node.setAttribute('rx','2');
    const title=document.createElementNS(ns,'title');
    title.textContent=grip.kind==='automatic-entry'?'左右平移自动引出线并创建折点':grip.kind==='automatic'?'上下平移自动线段并创建折点':grip.kind==='approach'?'左右平移网络标签引入线':horizontal?'上下平移水平线段':'左右平移垂直线段';
    node.append(title);layer.prepend(node);blocked.push(grip.center);controls.push(grip.center);
   }
  }
  for(const lane of sharedSchematicApproachLanes(routing.paths,selectedNet)){
   const center=sharedSchematicApproachGrip(lane,routing.paths,blocked);
   if(!center)continue;
   const node=document.createElementNS(ns,'rect');
   node.setAttribute('class','sch-segment-handle');
   node.setAttribute('data-segment-axis','vertical');
   node.setAttribute('data-segment-kind','shared-approach');
   node.setAttribute('data-shared-net',selectedNet);
   node.setAttribute('data-shared-x',String(lane.x));
   node.setAttribute('x',String(center.x-4));node.setAttribute('y',String(center.y-9));
   node.setAttribute('width','8');node.setAttribute('height','18');node.setAttribute('rx','2');
   const title=document.createElementNS(ns,'title');
   title.textContent='左右平移共享通道 · '+lane.members.length+' 个引脚';
   node.append(title);layer.prepend(node);blocked.push(center);controls.push(center);
  }
  for(const row of sharedSchematicHorizontalRows(routing.paths,selectedNet)){
   const center=sharedSchematicHorizontalGrip(row,routing.paths,blocked);
   if(!center)continue;
   const node=document.createElementNS(ns,'rect');
   node.setAttribute('class','sch-segment-handle');
   node.setAttribute('data-segment-axis','horizontal');
   node.setAttribute('data-segment-kind','shared-row');
   node.setAttribute('data-shared-net',selectedNet);
   node.setAttribute('data-shared-y',String(row.y));
   node.setAttribute('x',String(center.x-9));node.setAttribute('y',String(center.y-4));
   node.setAttribute('width','18');node.setAttribute('height','8');node.setAttribute('rx','2');
   const title=document.createElementNS(ns,'title');
   title.textContent='上下平移共享水平通道 · '+row.members.length+' 个引脚';
   node.append(title);layer.prepend(node);blocked.push(center);controls.push(center);
  }
  // Network focus gives a true shared-row junction precedence over its
  // own stored final corner, not over unrelated handles or crossings.
  for(const row of sharedSchematicHorizontalRows(routing.paths,selectedNet)){
   const replaceable=row.members.flatMap(path=>{
    const bend=diagram.components.find(c=>c.id===path.componentId)?.terminals.find(t=>t.pinId===path.pinId)?.manualBend;
    if(!bend)return [];
    const last=bend.via?.at(-1)??bend,origin=path.points.at(-4)!;
    return last.x===origin.x&&last.y===origin.y?[{point:last,path,index:bend.via?.length??0}]:[];
   });
   for(const center of sharedSchematicHorizontalJunctionGrips(row,routing.paths,routing.junctions,controls,replaceable.map(p=>p.point))){
    for(const entry of replaceable.filter(p=>p.point.x===center.x&&p.point.y===center.y)){
     for(const handle of Array.from(layer.querySelectorAll('[data-bend-kind="stored"]'))){
      if(handle.getAttribute('data-bend-part')===entry.path.componentId&&handle.getAttribute('data-bend-pin')===entry.path.pinId&&
         handle.getAttribute('data-schematic-bend-index')===String(entry.index))handle.remove();
     }
    }
    const node=document.createElementNS(ns,'rect');
    node.setAttribute('class','sch-segment-handle sch-junction-handle');
    node.setAttribute('data-segment-axis','horizontal');
    node.setAttribute('data-segment-kind','shared-row-junction');
    node.setAttribute('data-shared-net',selectedNet);
    node.setAttribute('data-shared-y',String(row.y));
    node.setAttribute('x',String(center.x-6));node.setAttribute('y',String(center.y-6));
    node.setAttribute('width','12');node.setAttribute('height','12');node.setAttribute('rx','6');
    const title=document.createElementNS(ns,'title');
    title.textContent='上下拖动连接节点 · 联动共享水平通道，不改变电气连接';
    node.append(title);layer.prepend(node);controls.push(center);blocked.push(center);
   }
  }
  // Upgrade the existing ring in place when both axes have a safe representation.
  const dualPoints=sharedSchematicDualJunctions(routing,selectedNet).map(j=>j.point);
  // Only actual, unambiguous T junctions on a shared final lane can drag.
  // Unlike a terminal picker, this is a presentation-only lane control.
  for(const lane of sharedSchematicApproachLanes(routing.paths,selectedNet)){
   for(const center of sharedSchematicJunctionGrips(lane,routing.paths,routing.junctions,controls)){
    const node=document.createElementNS(ns,'rect');
    node.setAttribute('class','sch-segment-handle sch-junction-handle');
    const dual=dualPoints.some(p=>p.x===center.x&&p.y===center.y);
    node.setAttribute('data-segment-axis',dual?'both':'vertical');
    node.setAttribute('data-segment-kind',dual?'shared-dual-junction':'shared-junction');
    node.setAttribute('data-shared-net',selectedNet);
    node.setAttribute('data-shared-x',String(lane.x));
    if(dual)node.setAttribute('data-shared-y',String(center.y));
    node.setAttribute('x',String(center.x-6));node.setAttribute('y',String(center.y-6));
    node.setAttribute('width','12');node.setAttribute('height','12');node.setAttribute('rx','6');
    const title=document.createElementNS(ns,'title');
    title.textContent=dual?'双轴拖动连接节点 · 联动共享水平与垂直通道，不改变电气连接':'左右拖动连接节点 · 联动共享通道，不改变电气连接';
    node.append(title);layer.prepend(node);controls.push(center);
   }
  }
 }
 svg.append(layer);
}

type Gesture={id:number;svg:SVGSVGElement;handle:SVGRectElement;start:Point;plan:Plan;axis:SegmentAxis|null;layer:SVGGElement|null;key:string|null;markup:string|null};
export function createSchematicBendDrag(root:HTMLElement,prepare:(id:string,pin:string,index:number,approach?:boolean,automatic?:boolean,entry?:boolean)=>Plan|null,prepareShared?:(net:string,coordinate:number,horizontal?:boolean,dualY?:number)=>Plan|null){
 let gesture:Gesture|null=null;
 const local=(svg:SVGSVGElement,e:Pointer):Point|null=>{
  const matrix=svg.getScreenCTM();if(!matrix)return null;
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
  return Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:p.x,y:p.y}:null;
 };
 const clearLayer=(g:Gesture)=>{g.layer?.remove();g.layer=null;g.svg.removeAttribute('data-bend-preview-active');};
 const cancel=()=>{
  if(gesture){const g=gesture;clearLayer(g);g.handle.removeAttribute('transform');g.handle.removeAttribute('data-bend-preview');}
  gesture=null;
 };
 const candidate=(g:Gesture,e:Pointer)=>{
  if(!g.svg.isConnected||!g.svg.hasAttribute('data-layout-draggable'))return null;
  const end=local(g.svg,e);if(!end)return null;
  const snapped=schematicDragPosition(g.plan.position,g.start,end,g.plan.grid);
  const point=g.axis?constrainSchematicSegmentPoint(g.plan.position,snapped,g.axis):snapped;
  const key=point.x+':'+point.y;
  if(g.key!==key){g.key=key;g.markup=g.plan.preview(point);}
  return {point,valid:g.markup!==null&&g.svg.contains(e.target)};
 };
 return {
  begin(e:Pointer){
   if(e.button!==0)return false;
   const handle=handleAt(e.target),svg=handle?.ownerSVGElement;
   if(!handle||!svg||!root.contains(handle))return false;
   const rawAxis=handle.getAttribute('data-segment-axis');
   const axis=rawAxis==='horizontal'||rawAxis==='vertical'?rawAxis:null;
   const dual=rawAxis==='both'&&handle.getAttribute('data-segment-kind')==='shared-dual-junction';
   if(handle.classList.contains('sch-segment-handle')&&!axis&&!dual)return false;
   const index=Number(handle.getAttribute(axis?'data-segment-bend-index':'data-schematic-bend-index')??'-1');
   const horizontal=['shared-row','shared-row-junction'].includes(handle.getAttribute('data-segment-kind')??'');
   const shared=dual||horizontal||['shared-approach','shared-junction'].includes(handle.getAttribute('data-segment-kind')??'');
   const start=local(svg,e),plan=shared?prepareShared?.(handle.getAttribute('data-shared-net')??'',Number(handle.getAttribute(horizontal?'data-shared-y':'data-shared-x')??NaN),horizontal,dual?Number(handle.getAttribute('data-shared-y')??NaN):undefined):prepare(handle.getAttribute('data-bend-part')??'',handle.getAttribute('data-bend-pin')??'',index,handle.getAttribute('data-segment-kind')==='approach',['automatic','automatic-entry'].includes(handle.getAttribute('data-segment-kind')??''),handle.getAttribute('data-segment-kind')==='automatic-entry');
   if(!start||!plan)return false;
   cancel();gesture={id:e.pointerId,svg,handle,start,plan,axis,layer:null,key:null,markup:null};return true;
  },
  move(e:Pointer){
   const g=gesture;if(!g||g.id!==e.pointerId)return false;
   if(!g.svg.isConnected){cancel();return true;}
   if(!e.dragged)return true;
   const c=candidate(g,e);if(!c)return true;
   g.handle.setAttribute('transform','translate('+(c.point.x-g.plan.position.x)+' '+(c.point.y-g.plan.position.y)+')');
   g.handle.setAttribute('data-bend-preview',c.valid?'valid':'invalid');
   if(!c.valid){clearLayer(g);return true;}
   if(!g.layer){
    const committed=g.svg.querySelector('[data-manual-route-layer]');
    if(!committed)return true;
    g.layer=document.createElementNS(ns,'g');g.layer.setAttribute('data-bend-route-preview','');
    g.layer.setAttribute('pointer-events','none');g.layer.setAttribute('aria-hidden','true');committed.after(g.layer);
   }
   if(g.layer.getAttribute('data-preview-key')!==g.key){
    g.layer.innerHTML=g.markup!;g.layer.setAttribute('data-preview-key',g.key!);
    const focus=g.svg.getAttribute('data-schematic-focus-net');
    for(const node of Array.from(g.layer.querySelectorAll('[data-schematic-net],.sch-crossover'))){
     const match=node.getAttribute('data-schematic-net')===focus||node.getAttribute('data-horizontal-net')===focus||node.getAttribute('data-vertical-net')===focus;
     node.classList.toggle('sch-dimmed',Boolean(focus)&&!match);
     node.classList.toggle('sch-focused',Boolean(focus)&&match&&node.hasAttribute('data-schematic-net'));
    }
   }
   g.svg.setAttribute('data-bend-preview-active','');return true;
  },
  end(e:Pointer){
   const g=gesture;if(!g||g.id!==e.pointerId)return false;
   const c=e.dragged?candidate(g,e):null;
   cancel();
   if(c?.valid)g.plan.commit(c.point);else if(e.dragged)g.plan.reject();
   return true;
  },
  cancel
 };
}
