import type { SchematicCrossing } from './schematic-routing.js';
export type Point={x:number;y:number};
export type Segment={a:Point;b:Point;netId:string};
export type Rect={left:number;right:number;top:number;bottom:number};
export const bounds=(a:Point,b:Point):Rect=>({left:Math.min(a.x,b.x),right:Math.max(a.x,b.x),top:Math.min(a.y,b.y),bottom:Math.max(a.y,b.y)});
export const pad=(r:Rect,n:number):Rect=>({left:r.left-n,right:r.right+n,top:r.top-n,bottom:r.bottom+n});
export const intersects=(a:Rect,b:Rect)=>a.left<=b.right&&a.right>=b.left&&a.top<=b.bottom&&a.bottom>=b.top;
const CLEARANCE=13; // radius-10 bridge, stroke and junction clearance
export const MAX_MANUAL_CROSSINGS=24;
const horizontal=(s:Segment)=>s.a.y===s.b.y;

/** Validate the entire drawing, including the bridge backdrop, not just the
 * intersection center. No foreign overlap, endpoint touch or hidden junction. */
export function safeManualCrossings(segments:readonly Segment[],obstacles:readonly Rect[]):SchematicCrossing[]|null {
 const ss=segments.map(s=>({s,r:bounds(s.a,s.b)}));
 const crossings=new Map<string,SchematicCrossing>();
 for(let i=0;i<ss.length;i++)for(let j=i+1;j<ss.length;j++){
  const a=ss[i],b=ss[j];
  if(a.s.netId===b.s.netId||!intersects(a.r,pad(b.r,4)))continue;
  if(horizontal(a.s)===horizontal(b.s))return null;
  const [h,v]=horizontal(a.s)?[a,b]:[b,a];
  const x=v.s.a.x,y=h.s.a.y;
  if(x-h.r.left<=CLEARANCE||h.r.right-x<=CLEARANCE||y-v.r.top<=CLEARANCE||v.r.bottom-y<=CLEARANCE)return null;
  const key=x+':'+y;
  const cross={x,y,horizontalNet:h.s.netId,verticalNet:v.s.netId};
  const prior=crossings.get(key);
  if(prior&&(prior.horizontalNet!==cross.horizontalNet||prior.verticalNet!==cross.verticalNet))return null;
  crossings.set(key,cross);
  if(crossings.size>MAX_MANUAL_CROSSINGS)return null;
 }
 const result=[...crossings.values()];
 for(let i=0;i<result.length;i++){
  const c=result[i],area=pad(bounds(c,c),CLEARANCE);
  if(obstacles.some(r=>intersects(r,area)))return null;
  if(result.slice(0,i).some(p=>intersects(area,pad(bounds(p,p),CLEARANCE))))return null;
  for(const {s,r} of ss){
   if(!intersects(r,area))continue;
   // A duplicate same-net straight stroke is safe only if it spans the
   // entire bridge area. Any branch, bend, endpoint or third stroke is not.
   if(horizontal(s)&&s.netId===c.horizontalNet&&s.a.y===c.y&&r.left<area.left&&r.right>area.right)continue;
   if(!horizontal(s)&&s.netId===c.verticalNet&&s.a.x===c.x&&r.top<area.top&&r.bottom>area.bottom)continue;
   return null;
  }
 }
 return result;
}
