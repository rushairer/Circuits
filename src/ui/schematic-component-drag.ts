type Point={x:number;y:number};
type DragPointer={target:Element;pointerId:number;button:number;clientX:number;clientY:number;dragged:boolean};
type Plan={position:Point;grid:number;valid(position:Point):boolean;commit(position:Point):void;reject():void};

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

/** Preview modifies only the live group transform. The shared pointer session
 * owns native capture, final sampling, cancellation and compatibility clicks. */
export function createSchematicComponentDrag(root:HTMLElement,prepare:(id:string)=>Plan|null){
 let gesture:{id:number;group:SVGGElement;svg:SVGSVGElement;start:Point;plan:Plan;transform:string|null}|null=null;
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
   cancel();gesture={id:e.pointerId,group,svg,start,plan,transform:group.getAttribute('transform')};return true;
  },
  move(e:DragPointer):boolean{
   const g=gesture;if(!g||g.id!==e.pointerId)return false;
   if(!g.svg.isConnected){cancel();return true;}
   if(!e.dragged)return true;
   const c=candidate(e);if(!c)return true;
   const dx=c.position.x-g.plan.position.x,dy=c.position.y-g.plan.position.y;
   g.group.setAttribute('transform','translate('+dx+' '+dy+')'+(g.transform?' '+g.transform:''));
   g.group.setAttribute('data-layout-preview',c.valid?'valid':'invalid');return true;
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
