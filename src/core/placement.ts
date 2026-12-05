import { pins, size, type Kind, type Endpoint, type Insertion, type Part, type Project } from '../model.js';
import { pinWorld, type Point } from './geometry.js';

const supported = new Set<Part['kind']>(['resistor','led','pushbutton']);
const padIds=Object.keys(pins.breadboard).filter(id=>id!=='plus'&&id!=='minus');
export const isInsertable=(part:Part):boolean=>supported.has(part.kind);
export interface BreadboardHit { boardId:string;holeId:string;position:Point;distance:number }

/** The aliases "plus" and "minus" exist for old projects, but are not physical holes. */
export function nearestBreadboardHole(project:Project,at:Point,radius=7):BreadboardHit|null {
 if(!Number.isFinite(at.x)||!Number.isFinite(at.y)||!Number.isFinite(radius)||radius<=0)return null;
 let best:BreadboardHit|null=null;
 for(const board of project.parts.filter(p=>p.kind==='breadboard')){
  for(const holeId of padIds){
   const position=pinWorld({componentId:board.id,pinId:holeId},[board]);
   if(!position)continue;
   const distance=Math.hypot(position.x-at.x,position.y-at.y);
   if(distance<=radius&&(!best||distance<best.distance-1e-9))
     best={boardId:board.id,holeId,position,distance};
  }
 }
 return best;
}

// Preserve the legacy 110x30 lead rectangle; fit all four leads to the
// actual 18x9 board pitch within a bounded teaching-model tolerance.
const buttonPins=['a','a2','b','b2'] as const;
const mainHoleIds=padIds.filter(id=>id.startsWith('hole-'));
type ButtonHole={holeId:string;position:Point};
function buttonHoles(board:Part):ButtonHole[]{
 return mainHoleIds.map(holeId=>({holeId,position:pinWorld({componentId:board.id,pinId:holeId},[board])!}));
}
function buttonFit(part:Part,board:Part,holes:readonly ButtonHole[],radius:number):Insertion[]|null{
 const angle=(part.rotation-board.rotation)*Math.PI/180;
 if(Math.abs(Math.sin(2*angle))>1e-8)return null;
 const used=new Set<string>(),out:Insertion[]=[];
 for(const pinId of buttonPins){
  const at=pinWorld({componentId:part.id,pinId},[part])!;
  let best:ButtonHole|null=null,distance=Infinity;
  for(const hole of holes){
   const d=Math.hypot(at.x-hole.position.x,at.y-hole.position.y);
   if(d<distance-1e-9){best=hole;distance=d;}
  }
  if(!best||distance>radius||used.has(best.holeId))return null;
  used.add(best.holeId);out.push({componentId:part.id,pinId,boardId:board.id,holeId:best.holeId});
 }
 return out;
}

/** A physical socket is independent of its electrical strip and of drawn wires. */
const holeKey=(contact:Pick<Insertion,'boardId'|'holeId'>)=>contact.boardId+'::'+contact.holeId;
const contactKey=(contact:Insertion)=>contact.componentId+'::'+contact.pinId+'::'+holeKey(contact);

/** Materialize exclusive spatial contacts. Existing geometrically valid
 * contacts win over new candidates; a four-pin button is an atomic group.
 * Old overlapping imports remain readable, but conflicting claims normalize
 * deterministically in project part order instead of creating false contact.
 */
export function detectInsertions(project:Project,radius=5.5):Insertion[] {
 const groups:Insertion[][]=[];
 for(const part of project.parts){
  if(!isInsertable(part))continue;
  if(part.kind==='pushbutton'){
   // No automatic mount on legacy import or reload without explicit contacts.
   const previous=(project.insertions??[]).filter(i=>i.componentId===part.id);
   const board=previous.length===4&&buttonPins.every(pin=>previous.some(i=>i.pinId===pin))?
    project.parts.find(p=>p.kind==='breadboard'&&previous.every(i=>i.boardId===p.id)):undefined;
   if(board){
    const fit=buttonFit(part,board,buttonHoles(board),radius);
    if(fit)groups.push(fit);
   }
   continue;
  }
  for(const pinId of Object.keys(pins[part.kind])){
   const position=pinWorld({componentId:part.id,pinId},[part]);
   const hit=position&&nearestBreadboardHole(project,position,radius);
   if(hit)groups.push([{componentId:part.id,pinId,boardId:hit.boardId,holeId:hit.holeId}]);
  }
 }
 const previous=new Set((project.insertions??[]).map(contactKey));
 const occupied=new Set<string>(),accepted=new Set<Insertion[]>();
 // Reserve the existing contacts first, independent of where their parts
 // appear in the project. Invalid/stale contacts cannot reserve a hole.
 for(const retained of [true,false]){
  for(const group of groups){
   if(group.every(i=>previous.has(contactKey(i)))!==retained)continue;
   if(group.some(i=>occupied.has(holeKey(i))))continue;
   accepted.add(group);
   for(const i of group)occupied.add(holeKey(i));
  }
 }
 // Maintain the historical serialization order of parts and pins.
 return groups.filter(group=>accepted.has(group)).flat();
}
export function reconcileInsertions(project:Project):Project {
 return {...project,insertions:detectInsertions(project)};
}

/**
 * When an insertable part is released near a hole, translate the whole part
 * so its nearest lead exactly aligns to that hole. The other lead is tested
 * separately: merely touching the breadboard body does not create a contact.
 */
export function snapPartToBreadboard(project:Project,id:string,radius=11):Project {
 const part=project.parts.find(p=>p.id===id);
 if(!part||!isInsertable(part))return reconcileInsertions(project);
 // Other parts retain their valid contacts; the moving part cannot reserve
 // sockets against itself. Wires are intentionally not physical occupants.
 const occupied=new Set(detectInsertions({...project,parts:project.parts.filter(p=>p.id!==id)}).map(holeKey));
 if(part.kind==='pushbutton'){
  if(!Number.isFinite(radius)||radius<=0)return reconcileInsertions(project);
  const anchor=pinWorld({componentId:id,pinId:'a'},[part])!;
  let best:{part:Part;contacts:Insertion[];distance:number}|null=null;
  for(const board of project.parts.filter(p=>p.kind==='breadboard')){
   const holes=buttonHoles(board);
   for(const hole of holes){
    const dx=hole.position.x-anchor.x,dy=hole.position.y-anchor.y;
    const distance=Math.hypot(dx,dy);
    if(distance>radius||distance>=(best?.distance??Infinity))continue;
    const moved={...part,x:part.x+dx,y:part.y+dy};
    if(Math.abs(moved.x)>100000||Math.abs(moved.y)>100000)continue;
    const contacts=buttonFit(moved,board,holes,5.5);
    if(contacts&&!contacts.some(i=>occupied.has(holeKey(i))))best={part:moved,contacts,distance};
   }
  }
  if(!best)return reconcileInsertions(project);
  const mount=best;
  return reconcileInsertions({...project,parts:project.parts.map(p=>p.id===id?mount.part:p),
    insertions:[...(project.insertions??[]).filter(i=>i.componentId!==id),...mount.contacts]});
 }
 let chosen:{at:Point;hole:BreadboardHit}|null=null;
 for(const pinId of Object.keys(pins[part.kind])){
  const at=pinWorld({componentId:part.id,pinId},[part]);
  const hole=at&&nearestBreadboardHole(project,at,radius);
  if(at&&hole&&!occupied.has(holeKey(hole))&&(!chosen||hole.distance<chosen.hole.distance))chosen={at,hole};
 }
 if(!chosen)return reconcileInsertions(project);
 const deltaX=chosen.hole.position.x-chosen.at.x,deltaY=chosen.hole.position.y-chosen.at.y;
 const updated={...part,x:part.x+deltaX,y:part.y+deltaY};
 return reconcileInsertions({...project,parts:project.parts.map(p=>p.id===id?updated:p)});
}

/** Inspector-only diagnostic: a nearby hole is already occupied by another
 * component lead. Never reserve a socket or change the electrical project here.
 */
export function hasBreadboardContactConflict(project:Project,id:string,radius=5.5):boolean {
 const part=project.parts.find(p=>p.id===id);
 if(!part||!isInsertable(part))return false;
 const occupied=new Set((project.insertions??[]).filter(i=>i.componentId!==id).map(holeKey));
 if(part.kind==='pushbutton'){
  return project.parts.filter(p=>p.kind==='breadboard').some(board=>{
   const fit=buttonFit(part,board,buttonHoles(board),radius);
   return fit!==null&&fit.some(i=>occupied.has(holeKey(i)));
  });
 }
 return Object.keys(pins[part.kind]).some(pinId=>{
  const position=pinWorld({componentId:id,pinId},[part]);
  const hit=position&&nearestBreadboardHole(project,position,radius);
  return hit!==null&&occupied.has(holeKey(hit));
 });
}

/** Find the physically inserted board terminal for an electrically named pin. */
export function insertionTarget(project:Project,endpoint:Endpoint):Endpoint|null {
 const match=(project.insertions??[]).find(x=>x.componentId===endpoint.componentId&&x.pinId===endpoint.pinId);
 return match?{componentId:match.boardId,pinId:match.holeId}:null;
}

/** Deterministic nearby placement for palette clicks; explicit drag/drop is untouched. */
export function suggestPalettePosition(project:Project,kind:Kind,preferred:Point={x:300,y:300}):Point {
 const [width,height]=size[kind];
 const existing=project.parts.map(part=>{
   const [w,h]=size[part.kind],r=part.rotation*Math.PI/180;
   const rw=Math.abs(w*Math.cos(r))+Math.abs(h*Math.sin(r));
   const rh=Math.abs(w*Math.sin(r))+Math.abs(h*Math.cos(r));
   return {left:part.x+(w-rw)/2,right:part.x+(w+rw)/2,
     top:part.y+(h-rh)/2,bottom:part.y+(h+rh)/2};
 });
 const origin={x:Math.round(preferred.x/10)*10,y:Math.round(preferred.y/10)*10};
 const space=18,step=40;
 for(let ring=0;ring<=20;ring++){
   for(let dy=-ring;dy<=ring;dy++){
     for(let dx=-ring;dx<=ring;dx++){
       if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
       const x=origin.x+dx*step,y=origin.y+dy*step;
       if(x<12||y<12||x+width>1088||y+height>788)continue;
       if(existing.every(box=>x+width+space<=box.left||x-space>=box.right||
         y+height+space<=box.top||y-space>=box.bottom))return {x,y};
     }
   }
 }
 // Very dense or entirely occupied workspaces: keep add available, never delete/move existing parts.
 return origin;
}
