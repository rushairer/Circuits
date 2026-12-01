import type { Project } from '../model.js';
import type { SchematicDiagram } from './schematic.js';
import { manualSchematic } from './schematic-layout.js';
import { routeManualSchematic,type ManualPath } from './schematic-manual-routing.js';

type Point={x:number;y:number};
type Bend=NonNullable<Project['parts'][number]['schematicBends']>[number];
type Row={y:number;members:ManualPath[]};
const same=(a:Point,b:Point)=>a.x===b.x&&a.y===b.y;
const equal=(a:readonly Point[],b:readonly Point[])=>a.length===b.length&&a.every((p,i)=>same(p,b[i]));
const horizontalOverlap=(a:Point,b:Point,c:Point,d:Point)=>a.y===b.y&&c.y===d.y&&a.y===c.y&&
 Math.max(Math.min(a.x,b.x),Math.min(c.x,d.x))<Math.min(Math.max(a.x,b.x),Math.max(c.x,d.x));

/** Only a tail with an actual preceding vertical detour can move its row
 * without adding or removing turns. The final label approach stays fixed. */
function tail(path:ManualPath){
 if(path.points.length<6)return null;
 const [prev,origin,lane,end,label]=path.points.slice(-5);
 if(prev.x!==origin.x||prev.y===origin.y||origin.y!==lane.y||origin.x>=lane.x||
    lane.x!==end.x||lane.y===end.y||end.y!==label.y||end.x>=label.x)return null;
 return {prev,origin,lane,end,label};
}

/** Require a common positive-length shared span, not just equal net/row.
 * Refuse any non-tail horizontal overlap, even from another network. */
export function sharedSchematicHorizontalRows(paths:readonly ManualPath[],netId:string):Row[]{
 const byY=new Map<number,ManualPath[]>();
 for(const path of paths){
  const t=path.netId===netId?tail(path):null;
  if(!t)continue;
  const members=byY.get(t.origin.y)??[];
  members.push(path);byY.set(t.origin.y,members);
 }
 const rows:Row[]=[];
 for(const [y,members] of byY){
  if(members.length<2)continue;
  const tails=members.map(p=>tail(p)!);
  if(Math.max(...tails.map(t=>t.origin.x))>=Math.min(...tails.map(t=>t.lane.x)))continue;
  if(paths.some(p=>p.points.slice(1).some((b,i)=>
   !(members.includes(p)&&i===p.points.length-4)&&tails.some(t=>horizontalOverlap(p.points[i],b,t.origin,t.lane)))))continue;
  rows.push({y,members});
 }
 return rows.sort((a,b)=>a.y-b.y);
}

/** Choose a grip inside the common tail span, away from all other strokes
 * and existing handles. Short or crowded rows remain numeric-only. */
export function sharedSchematicHorizontalGrip(row:Row,paths:readonly ManualPath[],blocked:readonly Point[]):Point|null{
 if(row.members.length<2)return null;
 const tails=row.members.map(tail);
 if(tails.some(t=>!t||t.origin.y!==row.y))return null;
 const lo=Math.max(...tails.map(t=>t!.origin.x)),hi=Math.min(...tails.map(t=>t!.lane.x));
 for(const f of [0.5,1/3,2/3]){
  if((hi-lo)*Math.min(f,1-f)<18)continue;
  const center={x:lo+(hi-lo)*f,y:row.y};
  if(blocked.some(p=>Math.abs(p.x-center.x)<14&&Math.abs(p.y-center.y)<14))continue;
  if(paths.some(p=>p.points.slice(1).some((b,i)=>{
   if(row.members.includes(p)&&i===p.points.length-4)return false;
   const a=p.points[i];
   return center.x>=Math.min(a.x,b.x)-14&&center.x<=Math.max(a.x,b.x)+14&&
    center.y>=Math.min(a.y,b.y)-14&&center.y<=Math.max(a.y,b.y)+14;
  })))continue;
  return center;
 }
 return null;
}

/** Real horizontal T nodes may move with the entire shared row. Only the
 * participating tail and its immediately preceding vertical leg may touch
 * the control. Replaceable points are the exact stored final-corner objects. */
export function sharedSchematicHorizontalJunctionGrips(row:Row,paths:readonly ManualPath[],junctions:readonly (Point&{netId:string})[],blocked:readonly Point[],replaceable:readonly Point[]=[]):Point[]{
 const net=row.members[0]?.netId;
 if(!net||row.members.length<2||row.members.some(p=>p.netId!==net||tail(p)?.origin.y!==row.y))return [];
 const near=(a:Point,b:Point)=>Math.abs(a.x-b.x)<14&&Math.abs(a.y-b.y)<14;
 const result:Point[]=[];
 for(const j of junctions){
  if(j.netId!==net||j.y!==row.y||junctions.some(p=>p!==j&&near(p,j))||result.some(p=>near(p,j))||
     blocked.some(p=>near(p,j)&&!(same(p,j)&&replaceable.includes(p))))continue;
  let left=false,right=false,up=false,down=false,unsafe=false;
  for(const path of paths)for(let i=0;i<path.points.length-1;i++){
   const a=path.points[i],b=path.points[i+1];
   if(j.x<Math.min(a.x,b.x)-14||j.x>Math.max(a.x,b.x)+14||
      j.y<Math.min(a.y,b.y)-14||j.y>Math.max(a.y,b.y)+14)continue;
   if(row.members.includes(path)&&i===path.points.length-4&&a.y===j.y&&b.y===j.y&&a.x<=j.x&&b.x>=j.x){
    left ||= a.x<j.x;right ||= b.x>j.x;
   }else if(row.members.includes(path)&&i===path.points.length-5&&same(b,j)&&a.x===j.x){
    up ||= a.y<j.y;down ||= a.y>j.y;
   }else unsafe=true;
  }
  if(!unsafe&&left&&right&&up!==down)result.push({x:j.x,y:j.y});
 }
 return result;
}

/** One immutable visual transaction. Every participating tail changes Y,
 * all other authored points, approach X, and real endpoints remain fixed. */
export function moveSharedSchematicHorizontalRow(project:Project,diagram:SchematicDiagram,netId:string,oldY:number,newY:number):Project|null{
 if(!diagram.manualLayout||!Number.isInteger(newY)||newY<89||newY>20500||newY>diagram.height-8)return null;
 const before=routeManualSchematic(diagram);
 const group=sharedSchematicHorizontalRows(before.paths,netId).find(r=>r.y===oldY);
 if(!group)return null;
 if(newY===oldY)return project;
 const changes=new Map<string,Map<string,Bend>>();
 const expected=new Map<ManualPath,Point[]>();
 for(const path of group.members){
  const t=tail(path)!;
  const component=diagram.components.find(c=>c.id===path.componentId);
  const terminal=component?.terminals.find(p=>p.pinId===path.pinId&&p.netId===netId);
  const part=project.parts.find(p=>p.id===path.componentId&&p.kind!=='breadboard');
  if(!component||!terminal||!part||newY===t.prev.y||newY===t.end.y)return null;
  const old=part.schematicBends?.find(b=>b.pinId===path.pinId);
  let bend:Bend;
  if(old){
   const last=old.via?.at(-1)??old;
   if(!same(last,t.origin)||(!old.via?.length&&newY===terminal.y))return null;
   bend=old.via?.length?{...old,via:old.via.map((p,i)=>i===old.via!.length-1?{...p,y:newY}:p),approachX:t.lane.x}:
    {...old,y:newY,approachX:t.lane.x};
  }else{
   if(path.points.length!==6||!same(path.points[0],terminal)||t.prev.x!==component.x+component.width+8||t.prev.y!==terminal.y||newY===terminal.y)return null;
   bend={pinId:path.pinId,x:t.origin.x,y:newY,approachX:t.lane.x};
  }
  const edits=changes.get(part.id)??new Map<string,Bend>();
  edits.set(path.pinId,bend);changes.set(part.id,edits);
  expected.set(path,[...path.points.slice(0,-4),{x:t.origin.x,y:newY},{x:t.lane.x,y:newY},t.end,t.label]);
 }
 const next:Project={...project,parts:project.parts.map(p=>{
  const edits=changes.get(p.id);
  return edits?{...p,schematicBends:[...(p.schematicBends??[]).filter(b=>!edits.has(b.pinId)),...edits.values()]}:p;
 })};
 const after=routeManualSchematic(manualSchematic(next,diagram));
 if(after.unroutedNetIds.some(n=>!before.unroutedNetIds.includes(n))||after.paths.length!==before.paths.length)return null;
 for(const path of before.paths){
  const updated=after.paths.find(p=>p.netId===path.netId&&p.componentId===path.componentId&&p.pinId===path.pinId);
  if(!updated||!equal(updated.points,expected.get(path)??path.points))return null;
 }
 const moved=sharedSchematicHorizontalRows(after.paths,netId).find(r=>r.y===newY);
 if(!moved||moved.members.length!==group.members.length||moved.members.some(p=>!group.members.some(q=>p.componentId===q.componentId&&p.pinId===q.pinId)))return null;
 return next;
}
