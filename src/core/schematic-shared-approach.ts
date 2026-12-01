import { preservesSharedSchematicRoutes,sameSharedSchematicMembers } from './schematic-shared-transaction.js';
import type { Project } from '../model.js';
import type { SchematicDiagram } from './schematic.js';
import { manualSchematic } from './schematic-layout.js';
import { routeManualSchematic,type ManualPath } from './schematic-manual-routing.js';

type Point={x:number;y:number};
type Bend=NonNullable<Project['parts'][number]['schematicBends']>[number];
type Lane={x:number;members:ManualPath[]};
const same=(a:Point,b:Point)=>a.x===b.x&&a.y===b.y;
const overlap=(a:Point,b:Point,c:Point,d:Point)=>
 a.x===b.x&&c.x===d.x&&a.x===c.x&&
 Math.max(Math.min(a.y,b.y),Math.min(c.y,d.y))<Math.min(Math.max(a.y,b.y),Math.max(c.y,d.y));

/** A group is a real shared final vertical corridor, not just a common net ID.
 * All final approaches on that X participate; non-final overlapping legs
 * make the group ambiguous and are deliberately left for a later editor. */
export function sharedSchematicApproachLanes(paths:readonly ManualPath[],netId:string):Lane[]{
 const own=paths.filter(p=>p.netId===netId),byX=new Map<number,ManualPath[]>();
 for(const path of own){
  if(path.points.length<5)continue;
  const [origin,lane,end,label]=path.points.slice(-4);
  if(origin.y!==lane.y||origin.x>=lane.x||lane.x!==end.x||lane.y===end.y||
     end.y!==label.y||end.x>=label.x)continue;
  const members=byX.get(lane.x)??[];
  members.push(path);byX.set(lane.x,members);
 }
 const result:Lane[]=[];
 for(const [x,members] of byX){
  const legs=members.map(p=>p.points.slice(-3,-1));
  if(!legs.some(([a,b],i)=>legs.some(([c,d],j)=>i!==j&&overlap(a,b,c,d))))continue;
  if(own.some(p=>p.points.slice(1).some((b,i)=>
   !(members.includes(p)&&i===p.points.length-3)&&legs.some(([c,d])=>overlap(p.points[i],b,c,d)))))continue;
  result.push({x,members});
 }
 return result.sort((a,b)=>a.x-b.x);
}

/** Choose a grip on a genuinely overlapping portion of the shared lane.
 * Non-final strokes, other nets, junctions and individual controls retain
 * their own hit targets. Short or crowded shared spans remain numeric-only. */
export function sharedSchematicApproachGrip(lane:Lane,paths:readonly ManualPath[],blocked:readonly Point[]):Point|null{
 const intervals=lane.members.map(p=>{
  const [a,b]=p.points.slice(-3,-1);
  return {lo:Math.min(a.y,b.y),hi:Math.max(a.y,b.y)};
 });
 const spans:{lo:number;hi:number}[]=[];
 for(let i=0;i<intervals.length;i++)for(let j=i+1;j<intervals.length;j++){
  const lo=Math.max(intervals[i].lo,intervals[j].lo),hi=Math.min(intervals[i].hi,intervals[j].hi);
  if(hi-lo>=36)spans.push({lo,hi});
 }
 spans.sort((a,b)=>(b.hi-b.lo)-(a.hi-a.lo)||a.lo-b.lo);
 for(const {lo,hi} of spans)for(const f of [0.5,1/3,2/3]){
  if((hi-lo)*Math.min(f,1-f)<18)continue;
  const center={x:lane.x,y:lo+(hi-lo)*f};
  if(blocked.some(p=>Math.abs(p.x-center.x)<14&&Math.abs(p.y-center.y)<14))continue;
  if(paths.some(p=>p.points.slice(1).some((b,i)=>{
   if(lane.members.includes(p)&&i===p.points.length-3)return false;
   const a=p.points[i];
   return center.x>=Math.min(a.x,b.x)-14&&center.x<=Math.max(a.x,b.x)+14&&
    center.y>=Math.min(a.y,b.y)-14&&center.y<=Math.max(a.y,b.y)+14;
  })))continue;
  return center;
 }
 return null;
}

/** Move every participating terminal together, validate the complete projection
 * once, and retain all prior corners, real endpoints and electrical wires. */
export function moveSharedSchematicApproach(project:Project,diagram:SchematicDiagram,netId:string,oldX:number,newX:number):Project|null{
 if(!diagram.manualLayout||!Number.isInteger(newX)||newX>8500)return null;
 const net=diagram.nets.find(n=>n.id===netId);
 if(!net||newX>net.x-8)return null;
 const before=routeManualSchematic(diagram);
 const group=sharedSchematicApproachLanes(before.paths,netId).find(l=>l.x===oldX);
 if(!group)return null;
 if(oldX===newX)return project;
 const changes=new Map<string,Map<string,Bend>>();
 for(const path of group.members){
  const component=diagram.components.find(c=>c.id===path.componentId);
  const terminal=component?.terminals.find(t=>t.pinId===path.pinId&&t.netId===netId);
  const part=project.parts.find(p=>p.id===path.componentId&&p.kind!=='breadboard');
  if(!component||!terminal||!part)return null;
  const origin=path.points.at(-4)!;
  if(newX<=origin.x)return null;
  const old=part.schematicBends?.find(b=>b.pinId===path.pinId);
  if(old){
   if(!same(old.via?.at(-1)??old,origin))return null;
  }else{
   const [pin,escape]=path.points;
   if((path.points.length!==5&&path.points.length!==6)||pin.x!==terminal.x||pin.y!==terminal.y||
      escape.x!==component.x+component.width+8||escape.y!==pin.y||origin.x!==escape.x||
      (path.points.length===5?origin.y!==escape.y:origin.y===escape.y))return null;
  }
  const edits=changes.get(part.id)??new Map<string,Bend>();
  edits.set(path.pinId,old?{...old,approachX:newX}:{pinId:path.pinId,...origin,approachX:newX});
  changes.set(part.id,edits);
 }
 const next:Project={...project,parts:project.parts.map(p=>{
  const edits=changes.get(p.id);
  if(!edits)return p;
  return {...p,schematicBends:[...(p.schematicBends??[]).filter(b=>!edits.has(b.pinId)),...edits.values()]};
 })};
 const after=routeManualSchematic(manualSchematic(next,diagram));
 const expected=new Map<ManualPath,Point[]>();
 for(const path of group.members){
  const [lane,end,label]=path.points.slice(-3);
  expected.set(path,[...path.points.slice(0,-3),{x:newX,y:lane.y},{x:newX,y:end.y},label]);
 }
 if(!preservesSharedSchematicRoutes(before,after,expected))return null;
 const moved=sharedSchematicApproachLanes(after.paths,netId).find(l=>l.x===newX);
 if(!moved||!sameSharedSchematicMembers(group.members,moved.members))return null;
 return next;
}

/** A real T junction may move with its shared vertical lane only when all
 * incident strokes belong to that lane's members. Other junctions retain
 * their ordinary visual meaning and are never turned into electrical pins. */
export function sharedSchematicJunctionGrips(lane:Lane,paths:readonly ManualPath[],junctions:readonly (Point&{netId:string})[],blocked:readonly Point[]):Point[]{
 const net=lane.members[0]?.netId;
 if(!net||lane.members.length<2)return [];
 const near=(a:Point,b:Point)=>Math.abs(a.x-b.x)<14&&Math.abs(a.y-b.y)<14;
 const result:Point[]=[];
 for(const j of junctions){
  if(j.netId!==net||j.x!==lane.x||blocked.some(p=>near(p,j))||
     junctions.some(p=>p!==j&&near(p,j))||result.some(p=>near(p,j)))continue;
  let up=false,down=false,left=false,unsafe=false;
  for(const path of paths)for(let i=0;i<path.points.length-1;i++){
   const a=path.points[i],b=path.points[i+1];
   if(j.x<Math.min(a.x,b.x)-14||j.x>Math.max(a.x,b.x)+14||
      j.y<Math.min(a.y,b.y)-14||j.y>Math.max(a.y,b.y)+14)continue;
   if(lane.members.includes(path)&&i===path.points.length-3&&a.x===j.x&&b.x===j.x&&
      j.y>=Math.min(a.y,b.y)&&j.y<=Math.max(a.y,b.y)){
    up ||= Math.min(a.y,b.y)<j.y;down ||= Math.max(a.y,b.y)>j.y;
   }else if(lane.members.includes(path)&&i===path.points.length-4&&
      a.y===j.y&&b.y===j.y&&a.x<j.x&&b.x===j.x){left=true;}
   else unsafe=true;
  }
  if(!unsafe&&up&&down&&left)result.push({x:j.x,y:j.y});
 }
 return result;
}
