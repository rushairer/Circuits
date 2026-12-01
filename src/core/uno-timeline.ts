/** Navigation for the bounded teaching preview, not an execution clock. */
type Timeline={periodMs:number;events:readonly {offsetMs:number}[];loopSerial:readonly {offsetMs:number}[]};
export function unoTimelineEnd(timeline:Timeline):number{
 return Math.max(5000,2*timeline.periodMs);
}
export function clampUnoTimelineTime(timeline:Timeline,value:number):number|null{
 return Number.isFinite(value)?Math.max(0,Math.min(unoTimelineEnd(timeline),Math.round(value))):null;
}
/** Jump strictly to the previous/next write, print or cycle boundary.
 * Only the current and adjacent cycle are needed, irrespective of elapsed time. */
export function stepUnoTimeline(timeline:Timeline,time:number,direction:-1|1):number{
 const end=unoTimelineEnd(timeline),at=clampUnoTimelineTime(timeline,time)??0;
 const period=timeline.periodMs,cycle=Math.floor(at/period);
 const offsets=new Set([0,...timeline.events.map(e=>e.offsetMs),...timeline.loopSerial.map(e=>e.offsetMs)]);
 let best=direction===1?end:0;
 for(let c=Math.max(0,cycle-1);c<=cycle+1;c++)for(const offset of offsets){
  const target=c*period+offset;
  if(direction===1&&target>at&&target<best)best=target;
  if(direction===-1&&target<at&&target>best)best=target;
 }
 return best;
}
