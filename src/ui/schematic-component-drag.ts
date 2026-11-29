type Point={x:number;y:number};
type DragPointer={target:Element;pointerId:number;button:number;clientX:number;clientY:number;dragged:boolean};
type Preview={routes:string;nets:string;mode:string};
type Plan={position:Point;grid:number;valid(position:Point):boolean;preview(position:Point):Preview|null;commit(position:Point):void;reject():void};
type Gesture={id:number;group:SVGGElement;svg:SVGSVGElement;start:Point;plan:Plan;transform:string|null;previewKey:string|null;routeLayer:SVGGElement|null;netLayer:SVGGElement|null};

/** The committed groups remain untouched; discard temporary layers on every exit. */
function clearPreview(g:Gesture){
 g.routeLayer?.remove();g.netLayer?.remove();
 g.routeLayer=null;g.netLayer=null;g.previewKey=null;
 g.svg.removeAttribute('data-layout-preview-mode');
}
function updatePreview(g:Gesture,position:Point,valid:boolean){
 if(!valid){clearPreview(g);return;}
 const key=position.x+':'+position.y;
 if(g.previewKey===key)return;
 const preview=g.plan.preview(position);
 const routes=g.svg.querySelector('[data-manual-route-layer]'),nets=g.svg.querySelector('[data-manual-net-layer]');
 if(!preview||!routes||!nets){clearPreview(g);return;}
 const layer=(attribute:string,after:Element)=>{
  const node=document.createElementNS('http://www.w3.org/2000/svg','g');
  node.setAttribute(attribute,'');node.setAttribute('pointer-events','none');node.setAttribute('aria-hidden','true');
  after.after(node);return node;
 };
 g.routeLayer??=layer('data-layout-route-preview',routes);
 g.netLayer??=layer('data-layout-net-preview',nets);
 g.routeLayer.innerHTML=preview.routes;g.netLayer.innerHTML=preview.nets;
 const focus=g.svg.getAttribute('data-schematic-focus-net');
 for(const group of [g.routeLayer,g.netLayer]){
  for(const node of Array.from(group.querySelectorAll('[data-schematic-net]'))){
   const match=node.getAttribute('data-schematic-net')===focus;
   node.classList.toggle('sch-focused',Boolean(focus)&&match);
   node.classList.toggle('sch-dimmed',Boolean(focus)&&!match);
  }
  for(const node of Array.from(group.querySelectorAll('.sch-crossover'))){
   const relevant=node.getAttribute('data-horizontal-net')===focus||node.getAttribute('data-vertical-net')===focus;
   node.classList.toggle('sch-dimmed',Boolean(focus)&&!relevant);
  }
 }
 g.svg.setAttribute('data-layout-preview-mode',preview.mode);
 g.previewKey=key;
}

/** Only manual inline component bodies own layout drags. Pin picking keeps priority. */
function componentAt(target:Element):SVGGElement|null {
 if(target.closest('.sch-terminal'))return null;
 return target.closest<SVGGElement>('.schematic-workspace .schematic-svg[data-layout-draggable] .sch-component[data-schematic-part]');
}
export const isSchematicComponentDragTarget=(target:Element)=>Boolean(componentAt(target));

/** Quantize displacement, not the initial absolute position (no initial grid jump). */
export function schematicDragPosition(origin:Point,start:Point,end:Point,grid:number):Point {
 return {x:origin.x+Math.round((end.x-start.x)/grid)*grid,
  y:origin.y+Math.round((end.y-start.y)/grid)*grid};
}

/** Preview modifies only the live group transform and temporary route/label layers. The shared pointer session
 * owns native capture, final sampling, cancellation and compatibility clicks. */
export function createSchematicComponentDrag(root:HTMLElement,prepare:(id:string)=>Plan|null){
 let gesture:Gesture|null=null;
 const local=(svg:SVGSVGElement,e:DragPointer):Point|null=>{
  const matrix=svg.getScreenCTM();if(!matrix)return null;
  const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
  return Number.isFinite(point.x)&&Number.isFinite(point.y)?{x:point.x,y:point.y}:null;
 };
 const cancel=()=>{
  if(gesture){
   const {group,transform}=gesture;
   if(transform===null)group.removeAttribute('transform');else group.setAttribute('transform',transform);
   group.removeAttribute('data-layout-preview');
   gesture.svg.removeAttribute('data-layout-preview-active');
   clearPreview(gesture);
  }
  gesture=null;
 };
 const candidate=(e:DragPointer)=>{
  const g=gesture;if(!g||!g.svg.isConnected||!g.svg.hasAttribute('data-layout-draggable'))return null;
  const end=local(g.svg,e);if(!end)return null;
  const position=schematicDragPosition(g.plan.position,g.start,end,g.plan.grid);
  return {position,valid:g.svg.contains(e.target)&&g.plan.valid(position)};
 };
 return {
  begin(e:DragPointer):boolean{
   if(e.button!==0)return false;
   const group=componentAt(e.target),svg=group?.ownerSVGElement;
   if(!group||!svg||!root.contains(group))return false;
   const start=local(svg,e),plan=prepare(group.getAttribute('data-schematic-part')??'');
   if(!start||!plan)return false;
   cancel();gesture={id:e.pointerId,group,svg,start,plan,transform:group.getAttribute('transform'),previewKey:null,routeLayer:null,netLayer:null};return true;
  },
  move(e:DragPointer):boolean{
   const g=gesture;if(!g||g.id!==e.pointerId)return false;
   if(!g.svg.isConnected){cancel();return true;}
   if(!e.dragged)return true;
   const c=candidate(e);if(!c)return true;
   const dx=c.position.x-g.plan.position.x,dy=c.position.y-g.plan.position.y;
   g.group.setAttribute('transform','translate('+dx+' '+dy+')'+(g.transform?' '+g.transform:''));
   g.group.setAttribute('data-layout-preview',c.valid?'valid':'invalid');
   g.svg.setAttribute('data-layout-preview-active','');
   updatePreview(g,c.position,c.valid);return true;
  },
  end(e:DragPointer):boolean{
   const g=gesture;if(!g||g.id!==e.pointerId)return false;
   const c=e.dragged?candidate(e):null;
   cancel();
   if(c?.valid)g.plan.commit(c.position);
   else if(e.dragged)g.plan.reject();
   return true;
  },
  cancel
 };
}
