/** Nominal Uno 16 MHz / 64 timer prescaler teaching snapshots.
 * D5/D6: fast PWM, 256 ticks (976.5625 Hz); D3/D9/D10/D11:
 * phase-correct PWM, 510 ticks (490.196 Hz). Shared phase starts at t=0.
 * No timer register writes, update latches, interrupt or sub-ms UI model. */
export function isUnoPwmPin(pin:unknown):pin is number {
 return typeof pin==='number'&&[3,5,6,9,10,11].includes(pin);
}
export function sampleUnoPwm(pin:number,duty:number,elapsedMs:number):boolean {
 if(!isUnoPwmPin(pin)||!Number.isInteger(duty)||duty<0||duty>255||
    !Number.isFinite(elapsedMs)||elapsedMs<0||elapsedMs>3600000)return false;
 if(duty===0)return false;
 if(duty===255)return true;
 const tick=Math.floor(elapsedMs*250);
 if(pin===5||pin===6)return tick%256<duty;
 const phase=tick%510;
 return Math.min(phase,510-phase)<duty;
}
