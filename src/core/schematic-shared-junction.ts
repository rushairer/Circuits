import type { Project } from '../model.js';
import type { SchematicDiagram } from './schematic.js';
import { manualSchematic } from './schematic-layout.js';
import { routeManualSchematic,type ManualRoutes } from './schematic-manual-routing.js';
import { sharedSchematicApproachLanes,sharedSchematicJunctionGrips,moveSharedSchematicApproach } from './schematic-shared-approach.js';
import { sharedSchematicHorizontalRows,moveSharedSchematicHorizontalRow } from './schematic-shared-row.js';
import { sameSharedSchematicMembers } from './schematic-shared-transaction.js';

type Point={x:number;y:number};
const same=(a:Point,b:Point)=>a.x===b.x&&a.y===b.y;

/** A dual-axis candidate is a real T node where the whole shared row
 * enters one shared vertical lane. Other branch shapes are not editable here. */
export function sharedSchematicDualJunctions(routes:ManualRoutes,netId:string){
 const rows=sharedSchematicHorizontalRows(routes.paths,netId);
 return sharedSchematicApproachLanes(routes.paths,netId).flatMap(lane=>
  sharedSchematicJunctionGrips(lane,routes.paths,routes.junctions,routes.crossings).flatMap(point=>{
   const row=rows.find(r=>r.y===point.y);
   const entering=lane.members.filter(p=>p.points.at(-4)?.y===point.y);
   return row&&sameSharedSchematicMembers(row.members,entering)?[{point,row,lane}]:[];
  }));
}

/** Compose two independently validated visual edits without publishing the
 * intermediate project. Try both orders; if neither is safe, reject. */
export function moveSharedSchematicDualJunction(project:Project,diagram:SchematicDiagram,netId:string,from:Point,to:Point):Project|null{
 if(!diagram.manualLayout||!Number.isInteger(to.x)||!Number.isInteger(to.y))return null;
 const source=sharedSchematicDualJunctions(routeManualSchematic(diagram),netId).find(j=>same(j.point,from));
 if(!source)return null;
 if(same(from,to))return project;
 for(const horizontalFirst of [true,false]){
  const first=horizontalFirst?moveSharedSchematicHorizontalRow(project,diagram,netId,from.y,to.y):
   moveSharedSchematicApproach(project,diagram,netId,from.x,to.x);
  if(!first)continue;
  const intermediate=manualSchematic(first,diagram);
  const next=horizontalFirst?moveSharedSchematicApproach(first,intermediate,netId,from.x,to.x):
   moveSharedSchematicHorizontalRow(first,intermediate,netId,from.y,to.y);
  if(!next)continue;
  const target=sharedSchematicDualJunctions(routeManualSchematic(manualSchematic(next,diagram)),netId).find(j=>same(j.point,to));
  if(target&&sameSharedSchematicMembers(source.row.members,target.row.members)&&
     sameSharedSchematicMembers(source.lane.members,target.lane.members))return next;
 }
 return null;
}
