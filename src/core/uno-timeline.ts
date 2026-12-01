/** Navigation for the bounded teaching preview, not an execution clock. */
type Timeline={periodMs:number;events:readonly {offsetMs:number}[];loopSerial:readonly {offsetMs:number}[];
 setupDurationMs?:number;setupEvents?:readonly {offsetMs:number}[];setupSerial?:readonly {offsetMs:number}[];
 d13ConfiguredAtMs?:number|null;serialStartedAtMs?:number|null};
export function unoTimelineEnd(timeline:Timeline):number{
 return Math.max(5000,(timeline.setupDurationMs??0)+2*timeline.periodMs);
}
export function clampUnoTimelineTime(timeline:Timeline,value:number):number|null{
 return Number.isFinite(value)?Math.max(0,Math.min(unoTimelineEnd(timeline),Math.round(value))):null;
}
/** Jump strictly to the previous/next setup event, loop event or boundary.
 * Setup runs once; only current/adjacent loop cycles are considered. */
export function stepUnoTimeline(timeline:Timeline,time:number,direction:-1|1):number{
 const end=unoTimelineEnd(timeline),at=clampUnoTimelineTime(timeline,time)??0;
 const start=timeline.setupDurationMs??0,period=timeline.periodMs,cycle=Math.max(0,Math.floor((at-start)/period));
 const offsets=new Set([0,...timeline.events.map(e=>e.offsetMs),...timeline.loopSerial.map(e=>e.offsetMs)]);
 let best=direction===1?end:0;
 const consider=(target:number)=>{
  if(direction===1&&target>at&&target<best)best=target;
  if(direction===-1&&target<at&&target>best)best=target;
 };
 for(const event of [...(timeline.setupEvents??[]),...(timeline.setupSerial??[])])consider(event.offsetMs);
 for(const offset of [timeline.d13ConfiguredAtMs,timeline.serialStartedAtMs])if(offset!=null)consider(offset);
 for(let c=Math.max(0,cycle-1);c<=cycle+1;c++)for(const offset of offsets)consider(start+c*period+offset);
 return best;
}
