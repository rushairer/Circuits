import type { Project } from '../model.js';
import type { SchematicComponent, SchematicDiagram } from './schematic.js';

type Position={x:number;y:number};
export function validSchematicPosition(p:Position):boolean {
 return !!p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=38&&p.y>=93&&p.x<=8000&&p.y<=20000;
}
type Card=Pick<SchematicComponent,'x'|'y'|'width'|'height'>;
const overlaps=(a:Card,b:Card)=>a.x<b.x+b.width+18&&b.x<a.x+a.width+18&&a.y<b.y+b.height+18&&b.y<a.y+a.height+18;

/** Independent presentation positions. Missing/conflicting imported positions
 * get vacant slots; the separate router may fall back to net labels. */
export function manualSchematic(project:Project,diagram:SchematicDiagram):SchematicDiagram {
 const positions=new Map(project.parts.map(p=>[p.id,p.schematicPosition]));
 const bends=new Map(project.parts.map(p=>[p.id,p.schematicBends]));
 if(!diagram.components.some(c=>positions.has(c.id)&&positions.get(c.id)))return diagram;
 const occupied:Card[]=[];
 const resolved=new Map<string,Position>();
 for(const c of diagram.components){
  const p=positions.get(c.id);
  if(p&&validSchematicPosition(p)&&!occupied.some(o=>overlaps({...c,x:p.x,y:p.y},o))){
   const position={x:p.x,y:p.y};
   resolved.set(c.id,position);occupied.push({...c,...position});
  }
 }
 const stepY=Math.max(140,...diagram.components.map(c=>c.height))+30;
 const stepX=Math.max(405,...diagram.components.map(c=>c.width))+45;
 for(const c of diagram.components){
  if(resolved.has(c.id))continue;
  // At most 80 current cards, and a fixed four-column grid.
  for(let i=0;i<400;i++){
   const p={x:38+(i%4)*stepX,y:93+Math.floor(i/4)*stepY};
   if(validSchematicPosition(p)&&!occupied.some(o=>overlaps({...c,...p},o))){
    resolved.set(c.id,p);occupied.push({...c,...p});break;
   }
  }
  // Current diagram bounds guarantee a free cell. Fall back to the complete
  // automatic projection if that assumption ceases to hold.
  if(!resolved.has(c.id))return diagram;
 }
 const components=diagram.components.map(c=>{
  const p=resolved.get(c.id)!;
  return {...c,...p,terminals:c.terminals.map(t=>{
   const {manualBend:previous,...terminal}=t;
   const bend=bends.get(c.id)?.find(b=>b.pinId===t.pinId);
   return {...terminal,x:t.x+p.x-c.x,y:t.y+p.y-c.y,
    ...(bend&&t.netId?{manualBend:{x:bend.x,y:bend.y,...(bend.via?.length?{via:bend.via.map(p=>({x:p.x,y:p.y}))}:{}),...(bend.approachX!==undefined?{approachX:bend.approachX}:{})}}:{})};
  })};
 });
 const netX=Math.max(770,...components.map(c=>c.x+c.width+65));
 const nets=diagram.nets.map((n,i)=>({...n,x:netX,y:118+56*i}));
 return {...diagram,manualLayout:true,components,nets,width:Math.max(990,netX+220),
  height:Math.max(340,...components.map(c=>c.y+c.height+30),...nets.map(n=>n.y+65))};
}

/** Start a separate layout without changing physical coordinates or nets. */
export function enableManualSchematic(project:Project,diagram:SchematicDiagram):Project {
 if(diagram.manualLayout||!diagram.components.length)return project;
 const stepY=Math.max(140,...diagram.components.map(c=>c.height))+30;
 const stepX=Math.max(405,...diagram.components.map(c=>c.width))+45;
 const positions=new Map(diagram.components.map((c,i)=>[c.id,{x:38+(i%4)*stepX,y:93+Math.floor(i/4)*stepY}]));
 return {...project,parts:project.parts.map(p=>positions.has(p.id)?{...p,schematicPosition:positions.get(p.id)!}:p)};
}
export function moveSchematicComponent(project:Project,diagram:SchematicDiagram,id:string,position:Position):Project|null {
 if(!diagram.manualLayout||!validSchematicPosition(position))return null;
 const c=diagram.components.find(c=>c.id===id);
 if(!c||!project.parts.some(p=>p.id===id&&p.kind!=='breadboard'))return null;
 if(c.x===position.x&&c.y===position.y)return project;
 if(diagram.components.some(other=>other.id!==id&&overlaps({...c,x:position.x,y:position.y},other)))return null;
 // Snapshot all resolved positions so a move does not shift other cards.
 const positions=new Map(diagram.components.map(c=>[c.id,c.id===id?{x:position.x,y:position.y}:{x:c.x,y:c.y}]));
 return {...project,parts:project.parts.map(p=>positions.has(p.id)?{...p,schematicPosition:{...positions.get(p.id)!}}:p)};
}
export function resetManualSchematic(project:Project):Project {
 if(!project.parts.some(p=>p.schematicPosition||p.schematicBends))return project;
 return {...project,parts:project.parts.map(p=>{
  const {schematicPosition,schematicBends,...rest}=p;return schematicPosition||schematicBends?rest:p;
 })};
}
