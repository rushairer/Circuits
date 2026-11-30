import { MAX_SCHEMATIC_VIA, type Project } from '../model.js';
import type { SchematicDiagram } from './schematic.js';
import { manualSchematic } from './schematic-layout.js';
import { routeManualSchematic } from './schematic-manual-routing.js';
import { schematicSegmentGrips } from './schematic-segment-grips.js';
import { schematicAutomaticGrip,schematicAutomaticEntryGrip,schematicAutomaticApproachGrip } from './schematic-automatic-grip.js';

type Point={x:number;y:number};

/** Seed an editable corner on the real escape stub of a routed terminal.
 * The seed itself is not a stored bend: a drag must pass the normal validator. */
export function schematicBendDragOrigin(diagram:SchematicDiagram,id:string,pinId:string,selectedPart:string,index=0):Point|null {
 if(!diagram.manualLayout)return null;
 const c=diagram.components.find(c=>c.id===id);
 const t=c?.terminals.find(t=>t.pinId===pinId);
 if(!c||!t?.netId)return null;
 if(!Number.isInteger(index)||index<0)return null;
 if(t.manualBend){
  const point=index===0?t.manualBend:t.manualBend.via?.[index-1];
  if(point)return {x:point.x,y:point.y};
  // A straight-row anchor exists only to constrain the approach; author a real corner before appending.
  if(t.manualBend.y===t.y)return null;
  const count=1+(t.manualBend.via?.length??0);
  if(index!==count||count>=1+MAX_SCHEMATIC_VIA||id!==selectedPart)return null;
  // An append seed lies on the actual horizontal tail, after the last
  // authored point and before the final net-label approach.
  const routing=routeManualSchematic(diagram);
  const path=routing.paths.find(p=>p.componentId===id&&p.pinId===pinId);
  const last=t.manualBend.via?.at(-1)??t.manualBend;
  if(!path)return null;
  const i=path.points.findIndex(p=>p.x===last.x&&p.y===last.y);
  if(i<0)return null;
  const end=path.points[i+1];
  if(!end||end.y!==last.y||end.x-last.x<36)return null;
  const occupied=[...routing.crossings,...routing.junctions,
   ...diagram.components.flatMap(c=>c.terminals.flatMap(t=>t.manualBend?[t.manualBend,...(t.manualBend.via??[])]:[]))];
  for(const fraction of [0.5,1/3,2/3]){
   const candidate={x:Math.round(last.x+(end.x-last.x)*fraction),y:last.y};
   if(candidate.x-last.x<14||end.x-candidate.x<14||candidate.x>8500)continue;
   if(occupied.some(p=>Math.abs(p.x-candidate.x)<14&&Math.abs(p.y-candidate.y)<14))continue;
   return candidate;
  }
  return null;
 }
 if(index!==0||id!==selectedPart)return null;
 return {x:c.x+c.width+8,y:t.y};
}

/** Independent ordered detour corners per actual device terminal.
 * Reject an edit that cannot be rendered, or hides a previously routed net.
 * Reset remains possible for stale or imported corners. */
export function editSchematicBend(project:Project,diagram:SchematicDiagram,id:string,pinId:string,point:Point|null,additional?:readonly Point[],approachX?:number):Project|null {
 if(!diagram.manualLayout)return null;
 const component=diagram.components.find(c=>c.id===id);
 const terminal=component?.terminals.find(t=>t.pinId===pinId);
 const part=project.parts.find(p=>p.id===id&&p.kind!=='breadboard');
 if(!component||!terminal||!part)return null;
 const existing=part.schematicBends??[],old=existing.find(b=>b.pinId===pinId);
 const via=additional??old?.via??[];
 const fixed=approachX??old?.approachX;
 if(point){
  if(!terminal.netId||!Number.isInteger(point.x)||!Number.isInteger(point.y)||
     point.x<component.x+component.width+8||point.x>8500||point.y<89||point.y>20500||
     point.y>diagram.height-8)return null;
  // A lane-only edit stores the exact escape anchor on the pin row, not a fabricated detour.
  if(point.y===terminal.y&&(fixed===undefined||point.x!==component.x+component.width+8||via.length))return null;
  if(via.length>MAX_SCHEMATIC_VIA)return null;
  let x=point.x;
  for(const p of via){
   if(!p||!Number.isInteger(p.x)||!Number.isInteger(p.y)||p.x<=x||p.x>8500||p.y<89||p.y>diagram.height-8||p.y>20500)return null;
   x=p.x;
  }
  const net=diagram.nets.find(n=>n.id===terminal.netId);
  if(fixed!==undefined&&(!Number.isInteger(fixed)||fixed<=x||fixed>8500||!net||fixed>net.x-8))return null;
  if(old?.x===point.x&&old.y===point.y&&old.approachX===fixed&&JSON.stringify(old.via??[])===JSON.stringify(via))return project;
 }else if(!old)return project;
 const bends=existing.filter(b=>b.pinId!==pinId);
 if(point)bends.push({pinId,x:point.x,y:point.y,...(via.length?{via:via.map(p=>({x:p.x,y:p.y}))}:{}),...(fixed!==undefined?{approachX:fixed}:{})});
 const {schematicBends,...rest}=part;
 const next={...project,parts:project.parts.map(p=>p===part?(bends.length?{...rest,schematicBends:bends}:rest):p)};
 if(!point)return next;
 const before=routeManualSchematic(diagram);
 const after=routeManualSchematic(manualSchematic(next,diagram));
 const path=after.paths.find(p=>p.componentId===id&&p.pinId===pinId);
 if(!path||after.unroutedNetIds.some(net=>!before.unroutedNetIds.includes(net)))return null;
 let index=-1;
 for(const corner of [point,...via]){
  index=path.points.findIndex((p,i)=>i>index&&p.x===corner.x&&p.y===corner.y);
  if(index<0)return null;
 }
 return next;
}

/** Parse a complete additional-corner list, not a partial or silently truncated edit. */
export function parseSchematicVia(raw:string):Point[]|null {
 if(raw.length>128)return null;
 if(!raw.trim())return [];
 const entries=raw.split(';');
 if(entries.length>MAX_SCHEMATIC_VIA)return null;
 const points:Point[]=[];
 for(const entry of entries){
  const match=/^\s*(\d{1,5})\s*,\s*(\d{1,5})\s*$/.exec(entry);
  if(!match)return null;
  points.push({x:Number(match[1]),y:Number(match[2])});
 }
 return points;
}

/** Edit one ordered control point, preserving all other points. Index zero
 * also accepts the existing automatic escape seed. Deleting the last point
 * restores automatic routing; promotion of a later point is validated. */
export function editSchematicBendAt(project:Project,diagram:SchematicDiagram,id:string,pinId:string,index:number,point:Point|null):Project|null {
 if(!Number.isInteger(index)||index<0)return null;
 const bend=project.parts.find(p=>p.id===id)?.schematicBends?.find(b=>b.pinId===pinId);
 if(!bend)return index===0&&point?editSchematicBend(project,diagram,id,pinId,point):null;
 const points:Point[]=[{x:bend.x,y:bend.y},...(bend.via??[])];
 if(index>points.length)return null;
 if(index===points.length){
  if(!point||points.length>=1+MAX_SCHEMATIC_VIA)return null;
  points.push({x:point.x,y:point.y});
 }else if(point)points[index]={x:point.x,y:point.y};
 else points.splice(index,1);
 return editSchematicBend(project,diagram,id,pinId,points[0]??null,points.slice(1));
}

/** The final vertical dogleg is a separate presentation constraint, not a corner. */
export function schematicApproachDragOrigin(diagram:SchematicDiagram,id:string,pinId:string,selectedPart:string):Point|null {
 if(!diagram.manualLayout||id!==selectedPart)return null;
 const bend=diagram.components.find(c=>c.id===id)?.terminals.find(t=>t.pinId===pinId)?.manualBend;
 const c=diagram.components.find(c=>c.id===id);
 if(!c)return null;
 const routing=routeManualSchematic(diagram),path=routing.paths.find(p=>p.componentId===id&&p.pinId===pinId);
 if(!path)return null;
 if(!bend)return schematicAutomaticApproachGrip(path.points,c.x+c.width+8,[...routing.crossings,...routing.junctions],routing.paths.filter(p=>p!==path).map(p=>p.points))?.center??null;
 const grip=schematicSegmentGrips(path.points,[bend,...(bend.via??[])],[...routing.crossings,...routing.junctions],routing.paths.filter(p=>p!==path).map(p=>p.points),true).find(g=>g.kind==='approach');
 return grip?grip.center:null;
}

/** Fix or clear the label-approach X without changing the authored corners. */
export function editSchematicApproach(project:Project,diagram:SchematicDiagram,id:string,pinId:string,x:number|null):Project|null {
 if(!diagram.manualLayout)return null;
 const part=project.parts.find(p=>p.id===id),bend=part?.schematicBends?.find(b=>b.pinId===pinId);
 const terminal=diagram.components.find(c=>c.id===id)?.terminals.find(t=>t.pinId===pinId);
 const net=diagram.nets.find(n=>n.id===terminal?.netId);
 if(!part||!terminal||!net)return null;
 if(!bend){
  if(x===null)return project;
  const c=diagram.components.find(c=>c.id===id)!;
  const routing=routeManualSchematic(diagram),own=routing.paths.find(p=>p.componentId===id&&p.pinId===pinId);
  const grip=own&&schematicAutomaticApproachGrip(own.points,c.x+c.width+8,[...routing.crossings,...routing.junctions],routing.paths.filter(p=>p!==own).map(p=>p.points));
  if(!grip)return null;
  if(x===grip.center.x)return project;
  const next=editSchematicBend(project,diagram,id,pinId,grip.origin,[],x);
  if(!next)return null;
  const route=routeManualSchematic(manualSchematic(next,diagram)).paths.find(p=>p.componentId===id&&p.pinId===pinId);
  if(!route||route.points.at(-2)?.x!==x||route.points.at(-3)?.x!==x||route.points.at(-3)?.y!==grip.origin.y)return null;
  return next;
 }
 const last=bend.via?.at(-1)??bend;
 if(x!==null&&(!Number.isInteger(x)||x<=last.x||x>8500||x>net.x-8||last.y===net.y))return null;
 const before=routeManualSchematic(diagram);
 if(x===null&&bend.approachX===undefined)return project;
 const own=before.paths.find(p=>p.componentId===id&&p.pinId===pinId);
 // A drag returning to the original lane must not create a new history entry.
 if(x!==null&&own?.points.at(-2)?.x===x)return project;
 const {approachX:previous,...rest}=bend;
 // Resetting a lane-only anchor restores the fully automatic route.
 const next=x===null&&bend.y===terminal.y&&!bend.via?.length?editSchematicBend(project,diagram,id,pinId,null):
  {...project,parts:project.parts.map(p=>p===part?{...p,schematicBends:part.schematicBends!.map(b=>b===bend?(x===null?rest:{...rest,approachX:x}):b)}:p)};
 if(!next)return null;
 const after=routeManualSchematic(manualSchematic(next,diagram));
 if(after.unroutedNetIds.some(n=>!before.unroutedNetIds.includes(n)))return null;
 if(x!==null){
  const route=after.paths.find(p=>p.componentId===id&&p.pinId===pinId);
  if(!route||route.points.at(-2)?.x!==x||route.points.at(-3)?.x!==x||route.points.at(-3)?.y!==last.y)return null;
 }
 return next;
}

/** A routed automatic corridor has a real (not guessed) starting row. */
export function schematicAutomaticDragOrigin(diagram:SchematicDiagram,id:string,pinId:string,selectedPart:string,entry=false):Point|null {
 if(!diagram.manualLayout||id!==selectedPart)return null;
 const component=diagram.components.find(c=>c.id===id);
 const terminal=component?.terminals.find(t=>t.pinId===pinId);
 if(!component||!terminal?.netId||terminal.manualBend)return null;
 const routing=routeManualSchematic(diagram);
 const path=routing.paths.find(p=>p.componentId===id&&p.pinId===pinId);
 if(!path)return null;
 return (entry?schematicAutomaticEntryGrip:schematicAutomaticGrip)(path.points,component.x+component.width+8,[...routing.crossings,...routing.junctions],routing.paths.filter(p=>p!==path).map(p=>p.points))?.origin??null;
}
