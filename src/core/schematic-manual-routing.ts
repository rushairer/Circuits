import type { SchematicDiagram } from './schematic.js';

type Point={x:number;y:number};
type Segment={a:Point;b:Point;netId:string};
type Rect={left:number;right:number;top:number;bottom:number};
export interface ManualPath {netId:string;points:Point[]}
export interface ManualRoutes {paths:ManualPath[];junctions:{netId:string;x:number;y:number}[];unroutedNetIds:string[]}
const bounds=(a:Point,b:Point):Rect=>({left:Math.min(a.x,b.x),right:Math.max(a.x,b.x),top:Math.min(a.y,b.y),bottom:Math.max(a.y,b.y)});
const pad=(r:Rect,n:number):Rect=>({left:r.left-n,right:r.right+n,top:r.top-n,bottom:r.bottom+n});
const intersects=(a:Rect,b:Rect)=>a.left<=b.right&&a.right>=b.left&&a.top<=b.bottom&&a.bottom>=b.top;
const same=(a:Point,b:Point)=>a.x===b.x&&a.y===b.y;
const segments=(p:ManualPath):Segment[]=>p.points.slice(1).map((b,i)=>({a:p.points[i],b,netId:p.netId})).filter(s=>!same(s.a,s.b));
const length=(s:Segment)=>Math.abs(s.a.x-s.b.x)+Math.abs(s.a.y-s.b.y);
const inside=(p:Point,s:Segment)=>intersects(bounds(p,p),bounds(s.a,s.b));

/** Bounded presentation-only router. A whole net is routed or left labeled.
 * Different nets never touch or cross; complex layouts retain accurate labels. */
export function routeManualSchematic(diagram:SchematicDiagram):ManualRoutes {
 const groups=diagram.nets.map(net=>({net,pins:diagram.components.flatMap(c=>c.terminals.filter(t=>t.netId===net.id).map(t=>({c,t})))})).filter(g=>g.pins.length);
 const paths:ManualPath[]=[],used:Segment[]=[],unroutedNetIds:string[]=[];
 if(diagram.components.length>16||groups.reduce((n,g)=>n+g.pins.length,0)>32)
  return {paths,junctions:[],unroutedNetIds:groups.map(g=>g.net.id)};
 const cards=diagram.components.map(c=>({id:c.id,rect:pad({left:c.x,right:c.x+c.width,top:c.y,bottom:c.y+c.height},4)}));
 const labels=diagram.nets.map(n=>({id:n.id,rect:pad({left:n.x,right:n.x+164,top:n.y-21,bottom:n.y+22},4)}));
 const rows=[...new Set([89,diagram.height-8,...cards.flatMap(c=>[c.rect.top-4,c.rect.bottom+4]),...groups.flatMap(g=>[g.net.y,...g.pins.map(p=>p.t.y)])])].filter(y=>y>=89&&y<=diagram.height-8);
 for(const {net,pins} of groups){
  const pending:ManualPath[]=[];
  for(const {c,t} of pins){
   const start={x:t.x,y:t.y},finish={x:net.x,y:net.y};
   const startX=c.x+c.width+8;
   const obstacle=(s:Segment,first:boolean,last:boolean)=>{
    const r=bounds(s.a,s.b);
    return cards.some(o=>!(first&&o.id===c.id)&&intersects(r,o.rect))||
     labels.some(o=>!(last&&o.id===net.id)&&intersects(r,o.rect))||
     used.some(o=>intersects(r,pad(bounds(o.a,o.b),4)));
   };
   let best:ManualPath|undefined,bestCost=Infinity;
   // The source always exits its real right-side pin; the final lead enters
   // the matching net label from the left. Try deterministic detour corridors.
   for(const y of rows)for(let lane=8;lane<=56;lane+=8){
    const endX=net.x-lane;if(endX<startX)continue;
    const raw=[start,{x:startX,y:start.y},{x:startX,y},{x:endX,y},{x:endX,y:finish.y},finish];
    const candidate:ManualPath={netId:net.id,points:raw.filter((p,i)=>i===0||!same(p,raw[i-1]))};
    const ss=segments(candidate);
    const cost=ss.reduce((n,s)=>n+length(s),0)+ss.length*8;
    if(cost>=bestCost||ss.some((s,i)=>obstacle(s,i===0,i===ss.length-1)))continue;
    best=candidate;bestCost=cost;
   }
   if(!best){pending.length=0;break;}
   pending.push(best);
  }
  if(pending.length!==pins.length){unroutedNetIds.push(net.id);continue;}
  paths.push(...pending);used.push(...pending.flatMap(segments));
 }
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
 return {paths,junctions,unroutedNetIds};
}
