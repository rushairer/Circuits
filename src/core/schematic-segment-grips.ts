type Point={x:number;y:number};
export type SegmentAxis='horizontal'|'vertical';
export type SegmentGrip={index:number;axis:SegmentAxis;center:Point};
const same=(a:Point,b:Point)=>a.x===b.x&&a.y===b.y;

/** Only legs with a reversible one-axis authored corner can be moved without
 * changing the existing model. Never expose a shared or ambiguous hit target. */
export function schematicSegmentGrips(path:readonly Point[],corners:readonly Point[],blocked:readonly Point[],otherPaths:readonly (readonly Point[])[]):SegmentGrip[]{
 const grips:SegmentGrip[]=[];
 const nearby=(a:Point,b:Point)=>Math.abs(a.x-b.x)<14&&Math.abs(a.y-b.y)<14;
 const nearStroke=(p:Point,points:readonly Point[])=>points.some((b,i)=>{
  if(!i)return false;
  const a=points[i-1];
  return p.x>=Math.min(a.x,b.x)-14&&p.x<=Math.max(a.x,b.x)+14&&
   p.y>=Math.min(a.y,b.y)-14&&p.y<=Math.max(a.y,b.y)+14;
 });
 const add=(a:Point,b:Point,index:number,axis:SegmentAxis)=>{
  if(Math.abs(a.x-b.x)+Math.abs(a.y-b.y)<36)return;
  const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  if(blocked.some(p=>nearby(center,p))||corners.some(p=>nearby(center,p))||
     grips.some(g=>nearby(center,g.center))||otherPaths.some(p=>nearStroke(center,p)))return;
  grips.push({index,axis,center});
 };
 // The first vertical detour can slide by editing only the primary corner's
 // X. Require the actual pin -> escape -> primary path, not a guessed elbow.
 const [pin,escape,primary]=path;
 const first=corners[0];
 if(pin&&escape&&primary&&first&&same(primary,first)&&pin.y===escape.y&&
    pin.x<escape.x&&escape.x===primary.x&&escape.y!==primary.y){
  add(escape,primary,0,'vertical');
 }
 let cursor=-1;
 for(let i=0;i+1<corners.length;i++){
  const a=corners[i],b=corners[i+1];
  cursor=path.findIndex((p,j)=>j>cursor&&same(p,a));
  if(cursor<0)break;
  const elbow={x:b.x,y:a.y};
  if(b.x<=a.x||!path[cursor+1]||!same(path[cursor+1],elbow))continue;
  if(!same(elbow,b)&&(!path[cursor+2]||!same(path[cursor+2],b)))continue;
  add(a,elbow,i,'horizontal');
  if(!same(elbow,b))add(elbow,b,i+1,'vertical');
 }
 return grips;
}

/** A segment moves only perpendicular to itself, keeping the other coordinate
 * exact even when the pointer moves diagonally or the grid is enabled. */
export function constrainSchematicSegmentPoint(origin:Point,point:Point,axis:SegmentAxis):Point {
 return axis==='horizontal'?{x:origin.x,y:point.y}:{x:point.x,y:origin.y};
}
