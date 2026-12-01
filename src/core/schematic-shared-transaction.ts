import type { ManualPath, ManualRoutes } from './schematic-manual-routing.js';

type Point={x:number;y:number};
const sameTerminal=(a:ManualPath,b:ManualPath)=>a.netId===b.netId&&a.componentId===b.componentId&&a.pinId===b.pinId;

/** A visual shared edit must not reroute another terminal as a side effect. */
export function preservesSharedSchematicRoutes(before:ManualRoutes,after:ManualRoutes,expected:ReadonlyMap<ManualPath,readonly Point[]>):boolean{
 if(after.unroutedNetIds.some(n=>!before.unroutedNetIds.includes(n))||after.paths.length!==before.paths.length)return false;
 return before.paths.every(path=>{
  const updated=after.paths.find(p=>sameTerminal(p,path));
  const points=expected.get(path)??path.points;
  return Boolean(updated&&updated.points.length===points.length&&points.every((p,i)=>p.x===updated.points[i].x&&p.y===updated.points[i].y));
 });
}

/** Moving a lane must not silently absorb or lose a participating terminal. */
export function sameSharedSchematicMembers(before:readonly ManualPath[],after:readonly ManualPath[]):boolean{
 return before.length===after.length&&before.every(p=>after.some(q=>sameTerminal(p,q)));
}
