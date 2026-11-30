type Point={x:number;y:number};

/** Find the real horizontal corridor between a pin escape and label approach.
 * A drag authors a primary corner at origin; do not move shared strokes. */
export function schematicAutomaticGrip(path:readonly Point[],escapeX:number,blocked:readonly Point[],otherPaths:readonly (readonly Point[])[]):{origin:Point;center:Point}|null {
 const [pin,escape,third]=path;
 if(!pin||!escape||!third||pin.y!==escape.y||pin.x>=escape.x||escape.x!==escapeX)return null;
 const detour=third.x===escape.x&&third.y!==escape.y;
 const origin=detour?third:escape;
 const rest=path.slice(detour?3:2);
 if(rest.length!==2&&rest.length!==3)return null;
 const [lane]=rest,label=rest.at(-1)!;
 if(lane.y!==origin.y||lane.x-origin.x<36||label.x<=lane.x)return null;
 if(rest.length===3){
  const approach=rest[1];
  if(approach.x!==lane.x||approach.y===lane.y||approach.y!==label.y)return null;
 }else if(label.y!==lane.y)return null;
 // Reject overlap or any interior intersection, even away from the grip.
 if(otherPaths.some(points=>points.some((b,i)=>{
  if(!i)return false;
  const a=points[i-1];
  if(a.y===origin.y&&b.y===origin.y)return Math.max(origin.x,Math.min(a.x,b.x))<Math.min(lane.x,Math.max(a.x,b.x));
  return a.x===b.x&&a.x>origin.x&&a.x<lane.x&&origin.y>=Math.min(a.y,b.y)&&origin.y<=Math.max(a.y,b.y);
 })))return null;
 for(const fraction of [0.5,1/3,2/3]){
  const center={x:origin.x+(lane.x-origin.x)*fraction,y:origin.y};
  if(Math.min(center.x-origin.x,lane.x-center.x)<18)continue;
  if(blocked.some(p=>Math.abs(p.x-center.x)<14&&Math.abs(p.y-center.y)<14))continue;
  if(otherPaths.some(points=>points.some((b,i)=>{
   if(!i)return false;
   const a=points[i-1];
   return center.x>=Math.min(a.x,b.x)-14&&center.x<=Math.max(a.x,b.x)+14&&center.y>=Math.min(a.y,b.y)-14&&center.y<=Math.max(a.y,b.y)+14;
  })))continue;
  return {origin:{...origin},center};
 }
 return null;
}

/** A real automatic entry detour can become a primary authored corner without
 * moving its row. Reject shared/intersecting legs, not just crowded midpoints. */
export function schematicAutomaticEntryGrip(path:readonly Point[],escapeX:number,blocked:readonly Point[],otherPaths:readonly (readonly Point[])[]):{origin:Point;center:Point}|null {
 const [pin,escape,corner,next]=path;
 if(!pin||!escape||!corner||!next||pin.y!==escape.y||pin.x>=escape.x||escape.x!==escapeX||
    corner.x!==escape.x||Math.abs(corner.y-escape.y)<36||next.y!==corner.y||next.x<=corner.x)return null;
 const top=Math.min(escape.y,corner.y),bottom=Math.max(escape.y,corner.y),x=escape.x;
 if(otherPaths.some(points=>points.some((b,i)=>{
  if(!i)return false;
  const a=points[i-1];
  if(a.x===x&&b.x===x)return Math.max(top,Math.min(a.y,b.y))<Math.min(bottom,Math.max(a.y,b.y));
  return a.y===b.y&&a.y>top&&a.y<bottom&&x>=Math.min(a.x,b.x)&&x<=Math.max(a.x,b.x);
 })))return null;
 for(const fraction of [0.5,1/3,2/3]){
  const center={x,y:top+(bottom-top)*fraction};
  if(Math.min(center.y-top,bottom-center.y)<18)continue;
  if(blocked.some(p=>Math.abs(p.x-center.x)<14&&Math.abs(p.y-center.y)<14))continue;
  if(otherPaths.some(points=>points.some((b,i)=>{
   if(!i)return false;
   const a=points[i-1];
   return center.x>=Math.min(a.x,b.x)-14&&center.x<=Math.max(a.x,b.x)+14&&center.y>=Math.min(a.y,b.y)-14&&center.y<=Math.max(a.y,b.y)+14;
  })))continue;
  return {origin:{...corner},center};
 }
 return null;
}

/** Only the actual exclusive final dogleg can become a fixed approach lane. */
export function schematicAutomaticApproachGrip(path:readonly Point[],escapeX:number,blocked:readonly Point[],otherPaths:readonly (readonly Point[])[]):{origin:Point;center:Point}|null {
 if(path.length!==5&&path.length!==6)return null;
 const [pin,escape]=path;
 if(pin.y!==escape.y||pin.x>=escape.x||escape.x!==escapeX)return null;
 const [origin,lane,approach,label]=path.slice(-4);
 if(origin.x!==escape.x||(path.length===6?origin.y===escape.y:origin.y!==escape.y)||
    origin.y!==lane.y||origin.x>=lane.x||lane.x!==approach.x||
    Math.abs(lane.y-approach.y)<36||approach.y!==label.y||approach.x>=label.x)return null;
 const top=Math.min(lane.y,approach.y),bottom=Math.max(lane.y,approach.y),x=lane.x;
 if(otherPaths.some(points=>points.some((b,i)=>{
  if(!i)return false;
  const a=points[i-1];
  if(a.x===x&&b.x===x)return Math.max(top,Math.min(a.y,b.y))<Math.min(bottom,Math.max(a.y,b.y));
  return a.y===b.y&&a.y>top&&a.y<bottom&&x>=Math.min(a.x,b.x)&&x<=Math.max(a.x,b.x);
 })))return null;
 for(const fraction of [0.5,1/3,2/3]){
  const center={x,y:top+(bottom-top)*fraction};
  if(Math.min(center.y-top,bottom-center.y)<18)continue;
  if(blocked.some(p=>Math.abs(p.x-center.x)<14&&Math.abs(p.y-center.y)<14))continue;
  if(otherPaths.some(points=>points.some((b,i)=>{
   if(!i)return false;
   const a=points[i-1];
   return center.x>=Math.min(a.x,b.x)-14&&center.x<=Math.max(a.x,b.x)+14&&center.y>=Math.min(a.y,b.y)-14&&center.y<=Math.max(a.y,b.y)+14;
  })))continue;
  return {origin:{...origin},center};
 }
 return null;
}
