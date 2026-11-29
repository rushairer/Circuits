import type { Project } from '../model.js';
import type { SchematicDiagram } from './schematic.js';
import { manualSchematic } from './schematic-layout.js';
import { routeManualSchematic } from './schematic-manual-routing.js';

type Point={x:number;y:number};

/** Seed an editable corner on the real escape stub of a routed terminal.
 * The seed itself is not a stored bend: a drag must pass the normal validator. */
export function schematicBendDragOrigin(diagram:SchematicDiagram,id:string,pinId:string,selectedPart:string):Point|null {
 if(!diagram.manualLayout)return null;
 const c=diagram.components.find(c=>c.id===id);
 const t=c?.terminals.find(t=>t.pinId===pinId);
 if(!c||!t?.netId)return null;
 if(t.manualBend)return {...t.manualBend};
 if(id!==selectedPart)return null;
 return {x:c.x+c.width+8,y:t.y};
}

/** One independent pinned detour corner per actual device terminal.
 * Reject an edit that cannot be rendered, or hides a previously routed net.
 * Reset remains possible for stale or imported corners. */
export function editSchematicBend(project:Project,diagram:SchematicDiagram,id:string,pinId:string,point:Point|null):Project|null {
 if(!diagram.manualLayout)return null;
 const component=diagram.components.find(c=>c.id===id);
 const terminal=component?.terminals.find(t=>t.pinId===pinId);
 const part=project.parts.find(p=>p.id===id&&p.kind!=='breadboard');
 if(!component||!terminal||!part)return null;
 const existing=part.schematicBends??[],old=existing.find(b=>b.pinId===pinId);
 if(point){
  if(!terminal.netId||!Number.isInteger(point.x)||!Number.isInteger(point.y)||
     point.x<component.x+component.width+8||point.x>8500||point.y<89||point.y>20500||
     point.y>diagram.height-8||point.y===terminal.y)return null;
  if(old?.x===point.x&&old.y===point.y)return project;
 }else if(!old)return project;
 const bends=existing.filter(b=>b.pinId!==pinId);
 if(point)bends.push({pinId,x:point.x,y:point.y});
 const {schematicBends,...rest}=part;
 const next={...project,parts:project.parts.map(p=>p===part?(bends.length?{...rest,schematicBends:bends}:rest):p)};
 if(!point)return next;
 const before=routeManualSchematic(diagram);
 const after=routeManualSchematic(manualSchematic(next,diagram));
 const path=after.paths.find(p=>p.componentId===id&&p.pinId===pinId);
 if(!path||!path.points.some(p=>p.x===point.x&&p.y===point.y)||
    after.unroutedNetIds.some(net=>!before.unroutedNetIds.includes(net)))return null;
 return next;
}
