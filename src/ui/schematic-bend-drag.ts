import type { SchematicDiagram } from '../core/schematic.js';
import { schematicBendDragOrigin } from '../core/schematic-bend-edit.js';
import { schematicDragPosition } from './schematic-component-drag.js';

type Point={x:number;y:number};
type Pointer={target:Element;pointerId:number;button:number;clientX:number;clientY:number;dragged:boolean};
type Plan={position:Point;grid:number;preview(position:Point):string|null;commit(position:Point):void;reject():void};
const ns='http://www.w3.org/2000/svg';
function handleAt(target:Element):SVGRectElement|null {
 return target.closest<SVGRectElement>('.schematic-workspace .schematic-svg[data-layout-draggable] .sch-bend-handle');
}
export const isSchematicBendDragTarget=(target:Element)=>Boolean(handleAt(target));

/** Live-only handles for stored corners, plus creation seeds on the selected
 * component's routed escape stubs. Stale/unrouted corners remain repairable
 * through the numeric inspector. */
export function syncSchematicBendHandles(root:HTMLElement,diagram:SchematicDiagram,enabled:boolean,selectedPart=''){
 const svg=root.querySelector<SVGSVGElement>('.schematic-workspace .schematic-svg');
 if(!svg)return;
 svg.querySelector('[data-schematic-bend-handles]')?.remove();
 if(!enabled||!diagram.manualLayout)return;
 const routed=new Set(Array.from(svg.querySelectorAll('[data-manual-route-layer] [data-route-terminal]'))
  .map(node=>node.getAttribute('data-route-terminal')));
 const layer=document.createElementNS(ns,'g');
 layer.setAttribute('data-schematic-bend-handles','');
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
 svg.append(layer);
}

type Gesture={id:number;svg:SVGSVGElement;handle:SVGRectElement;start:Point;plan:Plan;layer:SVGGElement|null;key:string|null;markup:string|null};
export function createSchematicBendDrag(root:HTMLElement,prepare:(id:string,pin:string,index:number)=>Plan|null){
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
  const point=schematicDragPosition(g.plan.position,g.start,end,g.plan.grid);
  const key=point.x+':'+point.y;
  if(g.key!==key){g.key=key;g.markup=g.plan.preview(point);}
  return {point,valid:g.markup!==null&&g.svg.contains(e.target)};
 };
 return {
  begin(e:Pointer){
   if(e.button!==0)return false;
   const handle=handleAt(e.target),svg=handle?.ownerSVGElement;
   if(!handle||!svg||!root.contains(handle))return false;
   const start=local(svg,e),plan=prepare(handle.getAttribute('data-bend-part')??'',handle.getAttribute('data-bend-pin')??'',Number(handle.getAttribute('data-schematic-bend-index')??'-1'));
   if(!start||!plan)return false;
   cancel();gesture={id:e.pointerId,svg,handle,start,plan,layer:null,key:null,markup:null};return true;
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
