/** Nominal Uno 16 MHz / 64 timer prescaler teaching snapshots.
 * D5/D6: fast PWM, 256 ticks (976.5625 Hz); D3/D9/D10/D11:
 * phase-correct PWM, 510 ticks (490.196 Hz). Shared phase starts at t=0.
 * No timer register writes, update latches, interrupt or sub-ms UI model. */
export function isUnoPwmPin(pin:unknown):pin is number {
 return typeof pin==='number'&&[3,5,6,9,10,11].includes(pin);
}
const fastTimer=(pin:number)=>pin===5||pin===6;
function highAtTick(pin:number,duty:number,tick:number):boolean {
 if(duty===0)return false;
 if(duty===255)return true;
 if(fastTimer(pin))return tick%256<duty;
 const phase=tick%510;
 return Math.min(phase,510-phase)<duty;
}
export function sampleUnoPwm(pin:number,duty:number,elapsedMs:number):boolean {
 if(!isUnoPwmPin(pin)||!Number.isInteger(duty)||duty<0||duty>255||
    !Number.isFinite(elapsedMs)||elapsedMs<0||elapsedMs>3600000)return false;
 return highAtTick(pin,duty,Math.floor(elapsedMs*250));
}

export interface UnoPwmChannel {pin:number;duty:number}
export interface UnoPwmPhaseWeights {periodTicks:number;states:{highMask:number;ticks:number}[]}
/** Exact histogram of joint nominal timer states with frozen duties.
 * A bit in highMask corresponds to the channel's index. For mixed timers,
 * gcd(256,510)=2: each pair of same-parity ticks occurs exactly once in
 * the common 65280-tick period. Combining parity histograms preserves
 * shared phase correlations without walking that entire period. */
export function unoPwmPhaseWeights(channels:readonly UnoPwmChannel[]):UnoPwmPhaseWeights|null {
 if(channels.length>6||new Set(channels.map(c=>c.pin)).size!==channels.length||
    channels.some(c=>!isUnoPwmPin(c.pin)||!Number.isInteger(c.duty)||c.duty<0||c.duty>255))return null;
 const fast=channels.some(c=>fastTimer(c.pin)),phase=channels.some(c=>!fastTimer(c.pin));
 const histogram=(isFast:boolean,period:number)=>{
  const bins=[new Map<number,number>(),new Map<number,number>()];
  for(let tick=0;tick<period;tick++){
   let mask=0;
   channels.forEach((c,i)=>{if(fastTimer(c.pin)===isFast&&highAtTick(c.pin,c.duty,tick))mask|=1<<i;});
   const bin=bins[tick%2];bin.set(mask,(bin.get(mask)??0)+1);
  }
  return bins;
 };
 const counts=new Map<number,number>();
 const add=(mask:number,ticks:number)=>counts.set(mask,(counts.get(mask)??0)+ticks);
 if(fast&&phase){
  const a=histogram(true,256),b=histogram(false,510);
  for(let parity=0;parity<2;parity++)for(const [am,an] of a[parity])for(const [bm,bn] of b[parity])add(am|bm,an*bn);
 }else if(fast||phase){
  for(const bin of histogram(fast,fast?256:510))for(const [mask,ticks] of bin)add(mask,ticks);
 }else add(0,1);
 return {periodTicks:fast&&phase?65280:fast?256:phase?510:1,
  states:[...counts].sort((a,b)=>a[0]-b[0]).map(([highMask,ticks])=>({highMask,ticks}))};
}
