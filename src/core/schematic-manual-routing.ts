import { MAX_SCHEMATIC_VIA } from '../model.js';
import type { SchematicDiagram } from './schematic.js';
import type { SchematicCrossing } from './schematic-routing.js';
import { bounds,pad,intersects,safeManualCrossings,type Point,type Segment } from './schematic-manual-crossings.js';

export interface ManualPath {netId:string;componentId:string;pinId:string;points:Point[]}
export interface ManualRoutes {paths:ManualPath[];junctions:{netId:string;x:number;y:number}[];crossings:SchematicCrossing[];unroutedNetIds:string[]}
const same=(a:Point,b:Point)=>a.x===b.x&&a.y===b.y;
const segments=(p:ManualPath):Segment[]=>p.points.slice(1).map((b,i)=>({a:p.points[i],b,netId:p.netId})).filter(s=>!same(s.a,s.b));
const length=(s:Segment)=>Math.abs(s.a.x-s.b.x)+Math.abs(s.a.y-s.b.y);
const inside=(p:Point,s:Segment)=>intersects(bounds(p,p),bounds(s.a,s.b));

/** Preserve the crossing-free baseline, then retry omitted whole nets with
 * bounded, explicitly insulated crossings. Never modify electrical topology. */
export function routeManualSchematic(diagram:SchematicDiagram):ManualRoutes {
 const groups=diagram.nets.map(net=>({net,pins:diagram.components.flatMap(c=>c.terminals.filter(t=>t.netId===net.id).map(t=>({c,t})))})).filter(g=>g.pins.length);
 const paths:ManualPath[]=[],used:Segment[]=[],unroutedNetIds:string[]=[];
 let crossings:SchematicCrossing[]=[];
 if(diagram.components.length>16||groups.reduce((n,g)=>n+g.pins.length,0)>32)
  return {paths,junctions:[],crossings,unroutedNetIds:groups.map(g=>g.net.id)};
 const cards=diagram.components.map(c=>({id:c.id,rect:pad({left:c.x,right:c.x+c.width,top:c.y,bottom:c.y+c.height},4)}));
 const labels=diagram.nets.map(n=>({id:n.id,rect:pad({left:n.x,right:n.x+164,top:n.y-21,bottom:n.y+22},4)}));
 const obstacles=[...cards,...labels].map(o=>o.rect);
 const rows=[...new Set([89,diagram.height-8,...cards.flatMap(c=>[c.rect.top-4,c.rect.bottom+4]),...groups.flatMap(g=>[g.net.y,...g.pins.map(p=>p.t.y)])])].filter(y=>y>=89&&y<=diagram.height-8);
 function tryNet({net,pins}:typeof groups[number],allowCrossings:boolean):boolean {
  const pending:ManualPath[]=[],pendingSegments:Segment[]=[];
  let pendingCrossings=crossings;
  for(const {c,t} of pins){
   const start={x:t.x,y:t.y},finish={x:net.x,y:net.y};
   const bend=t.manualBend;
   const startX=bend?.x??c.x+c.width+8;
   const via=bend?.via??[];
   if(via.length>MAX_SCHEMATIC_VIA)return false;
   let lastX=startX;
   for(const point of via){
    if(!Number.isInteger(point.x)||!Number.isInteger(point.y)||point.x<=lastX||point.x>8500||point.y<89||point.y>diagram.height-8)return false;
    lastX=point.x;
   }
   // Each authored point is reached horizontally then vertically, in order.
   const detour:Point[]=[];
   if(bend){
    let previous:Point=bend;
    for(const point of via){detour.push({x:point.x,y:previous.y},{x:point.x,y:point.y});previous=point;}
   }
   // A stored corner is a constraint, never an electrical endpoint.
   if(bend&&(!Number.isInteger(bend.x)||!Number.isInteger(bend.y)||
      startX<c.x+c.width+8||bend.y<89||bend.y>diagram.height-8||
      (bend.y===start.y&&(bend.approachX===undefined||startX!==c.x+c.width+8||via.length>0))))return false;
   const obstacle=(s:Segment,first:boolean,last:boolean)=>{
    const r=bounds(s.a,s.b);
    return cards.some(o=>!(first&&o.id===c.id)&&intersects(r,o.rect))||
     labels.some(o=>!(last&&o.id===net.id)&&intersects(r,o.rect))||
     (!allowCrossings&&used.some(o=>intersects(r,pad(bounds(o.a,o.b),4))));
   };
   let best:ManualPath|undefined,bestCost=Infinity;
   const candidates:{path:ManualPath;ss:Segment[];cost:number}[]=[];
   // The source always exits its real right-side pin; the final lead enters
   // the matching net label from the left. Try deterministic detour corridors.
   const fixed=bend?.approachX;
   if(fixed!==undefined&&(!Number.isInteger(fixed)||fixed<=lastX||fixed>8500||fixed>net.x-8))return false;
   const approachCandidates=fixed===undefined?Array.from({length:7},(_,i)=>net.x-8*(i+1)):[fixed];
   for(const y of bend?[bend.y]:rows)for(const endX of approachCandidates){
    if(endX<lastX||(bend&&endX===lastX))continue;
    const lastY=via.at(-1)?.y??y;
    const raw=[start,{x:startX,y:start.y},{x:startX,y},...detour,{x:endX,y:lastY},{x:endX,y:finish.y},finish];
    const candidate:ManualPath={netId:net.id,componentId:c.id,pinId:t.pinId,points:raw.filter((p,i)=>i===0||!same(p,raw[i-1]))};
    const ss=segments(candidate);
    const cost=ss.reduce((n,s)=>n+length(s),0)+ss.length*8;
    if((!allowCrossings&&cost>=bestCost)||ss.some((s,i)=>obstacle(s,i===0,i===ss.length-1)))continue;
    if(allowCrossings)candidates.push({path:candidate,ss,cost});
    else {best=candidate;bestCost=cost;}
   }
   if(allowCrossings){
    // At most 24 full geometry checks per pin, favor fewer bridges, then length.
    const seen=new Set<string>();
    let bestCount=Infinity;
    for(const candidate of candidates.sort((a,b)=>a.cost-b.cost).filter(c=>{
     const key=c.path.points.map(p=>p.x+':'+p.y).join(';');
     if(seen.has(key))return false;seen.add(key);return true;
    }).slice(0,24)){
     const safe=safeManualCrossings([...used,...pendingSegments,...candidate.ss],obstacles);
     if(!safe||safe.length>=bestCount)continue;
     best=candidate.path;bestCount=safe.length;pendingCrossings=safe;
     if(bestCount===crossings.length)break;
    }
   }
   if(!best)return false;
   pending.push(best);pendingSegments.push(...segments(best));
  }
  paths.push(...pending);used.push(...pendingSegments);crossings=pendingCrossings;
  return true;
 }
 const deferred=groups.filter(group=>!tryNet(group,false));
 for(const group of deferred)if(!tryNet(group,true))unroutedNetIds.push(group.net.id);
 // Identify same-net branch points by the number of distinct incident
 // directions, not by coincident SVG geometry from different networks.
 const junctions:ManualRoutes['junctions']=[];
 for(const {net} of groups){
  const ss=used.filter(s=>s.netId===net.id),points=new Map<string,Point>();
  const add=(p:Point)=>points.set(p.x+':'+p.y,p);
  for(const s of ss){add(s.a);add(s.b);}
  for(const h of ss.filter(s=>s.a.y===s.b.y))for(const v of ss.filter(s=>s.a.x===s.b.x)){
   const p={x:v.a.x,y:h.a.y};if(inside(p,h)&&inside(p,v))add(p);
  }
  for(const p of points.values()){
   const dirs=new Set<string>();
   for(const s of ss)if(inside(p,s))for(const end of [s.a,s.b]){
    if(end.x<p.x)dirs.add('left');if(end.x>p.x)dirs.add('right');
    if(end.y<p.y)dirs.add('up');if(end.y>p.y)dirs.add('down');
   }
   if(dirs.size>=3)junctions.push({netId:net.id,...p});
  }
 }
 return {paths,junctions,crossings,unroutedNetIds};
}
