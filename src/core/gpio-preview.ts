import type { Project } from '../model.js';
import { unoPwmPhaseWeights } from './uno-pwm.js';
import { UNO_DIGITAL_PINS } from './uno-pin-layout.js';
import { clampUnoTimelineTime } from './uno-timeline.js';
import { analyzeGpioD13, hasUnsupportedUnoWiring } from './gpio-d13.js';
import { analyzeGpioOutputs, type GpioOutputAnalysis } from './gpio-output.js';
import { compileUnoPreview, sampleUnoPreview, sampleUnoSerial, type UnoPreviewFrame, type UnoPreviewResult } from './uno-preview.js';

/** Show the external snapshot even before a wired D13 becomes an output. */
export function hasUnoExternalWiring(project:Project):boolean {
 const ids=new Set(project.parts.filter(p=>p.kind==='arduino').map(p=>p.id));
 return project.wires.some(w=>[w.from,w.to].some(e=>ids.has(e.componentId)&&e.pinId!=='gnd'));
}

/** Keep legacy configured D13 behavior; use the shared DC snapshot for
 * additional sockets or an unconfigured wired D13. Both paths are read-only. */
export function analyzeUnoGpioPreview(project:Project,frame:UnoPreviewFrame,pressedButtons?:ReadonlySet<string>):GpioOutputAnalysis|null {
 if(hasUnsupportedUnoWiring(project)||(!frame.d13Configured&&hasUnoExternalWiring(project))){
  const result=analyzeGpioOutputs(project,frame.gpio,pressedButtons);
  const reasons:Record<string,string>={
   'Independent batteries are not supported':'暂不支持 Arduino GPIO 与独立电池混合供电',
   '5V is directly shorted to GND':'Arduino 5V 与 GND 直接短路，未计算负载',
   '5V supply requires a wired GND or GPIO return':'5V 供电需要 GND 或已配置 GPIO 回路',
   'A single output requires a wired GND return':'单个 GPIO 输出需要 GND 回路',
   'Opposing GPIO outputs share a directly connected net':'相反电平 GPIO 直接连接，输出冲突',
   'Connected peripheral has no supported DC model':'连接的外围器件尚无受支持的直流模型',
   'No wired GPIO outputs':'没有已接线的 GPIO 输出'
  };
  return {...result,reason:result.ok?'多 GPIO 联合直流快照 · 每引脚 5V / 25Ω HIGH，0V / 25Ω LOW'+(result.power5V?' · 5V 端子供电':'')+(result.highImpedance?' · 未配置 / INPUT GPIO 为理想高阻态':'')+(result.pullUps?' · INPUT_PULLUP 30kΩ 内部上拉':''):
   (reasons[result.reason]??'GPIO 外接电路无法求解：'+result.reason),
   warnings:result.warnings.map(w=>w.replace(/^([DA]\d+) exceeds the \+\/-20mA educational reference; no damage model$/, '$1 电流超过 ±20mA 教学参考范围；不模拟真实 GPIO 损坏'))};
 }
 if(!frame.d13Configured)return null;
 const legacy=analyzeGpioD13(project,frame.high,pressedButtons);
 return {ok:legacy.ok,reason:legacy.reason,leds:legacy.leds,warnings:legacy.warnings,
  pins:legacy.ok&&legacy.driverMilliAmps!==null?{13:{high:legacy.high,milliAmps:legacy.driverMilliAmps}}:{}};
}

export interface UnoPwmLedReading {
 meanMilliAmps:number;
 /** Relative to peak normal current of this frozen circuit; not photometry. */
 glowFraction:number;
 overcurrent:boolean;
}
export type UnoPwmLedAverage =
 | {ok:true;periodTicks:number;states:number;leds:Record<string,UnoPwmLedReading>;warnings:string[]}
 | {ok:false;reason:string};
export type UnoGpioDisplayAnalysis=GpioOutputAnalysis&{pwmAverage?:UnoPwmLedAverage};

/** Display-only steady-state PWM average. Freeze the current program frame,
 * circuit and contacts, then solve each distinct simultaneous GPIO state.
 * Serial reads and board pin indicators must keep using instantaneous frames. */
export function analyzeUnoGpioDisplay(project:Project,frame:UnoPreviewFrame,pressedButtons?:ReadonlySet<string>):UnoGpioDisplayAnalysis|null {
 const instant=analyzeUnoGpioPreview(project,frame,pressedButtons);
 if(!instant||!project.parts.some(p=>p.kind==='led'))return instant;
 const uno=project.parts.find(p=>p.kind==='arduino');
 const wired=new Set(project.wires.flatMap(w=>[w.from,w.to]).filter(e=>e.componentId===uno?.id).map(e=>e.pinId));
 const channels=frame.gpio.filter(p=>p.configured&&p.mode===undefined&&p.pwmDuty!==undefined&&wired.has(UNO_DIGITAL_PINS[p.pin]?.id))
  .map(p=>({pin:p.pin,duty:p.pwmDuty!}));
 if(!channels.length)return instant;
 const fail=(reason:string):UnoGpioDisplayAnalysis=>({...instant,pwmAverage:{ok:false,reason}});
 const weights=unoPwmPhaseWeights(channels);
 // At most (2+1)*(4+1) simultaneous states under these shared-phase timers.
 if(!weights||weights.states.length>15)return fail('PWM 相位状态超出教学模型范围');
 const indices=new Map(channels.map((c,i)=>[c.pin,i]));
 const instantMask=channels.reduce((mask,c,i)=>mask|(frame.gpio.find(p=>p.pin===c.pin)?.high?1<<i:0),0);
 const accum=new Map<string,{sum:number;litSum:number;peak:number;overcurrent:boolean;measured:boolean}>();
 const warnings=new Set<string>();
 for(const state of weights.states){
  const gpio=frame.gpio.map(p=>{
   const i=indices.get(p.pin);
   return i===undefined?p:{...p,high:!!(state.highMask&(1<<i))};
  });
  const sample=state.highMask===instantMask?instant:analyzeUnoGpioPreview(project,{...frame,gpio},pressedButtons);
  if(!sample?.ok)return fail('PWM 某相位无法求解：'+(sample?.reason??'无有效电气快照'));
  for(const warning of sample.warnings)warnings.add(warning);
  for(const [id,led] of Object.entries(sample.leds)){
   const a=accum.get(id)??{sum:0,litSum:0,peak:0,overcurrent:false,measured:false};
   const current=Math.max(0,led.currentMilliAmps);
   if(!Number.isFinite(current))return fail('PWM LED 电流无效');
   a.sum+=current*state.ticks;
   a.measured ||=led.status!=='unpowered';
   a.overcurrent ||=led.status==='overcurrent';
   if(led.lit){a.litSum+=current*state.ticks;a.peak=Math.max(a.peak,current);}
   accum.set(id,a);
  }
 }
 const leds:Record<string,UnoPwmLedReading>=Object.create(null);
 for(const [id,a] of accum)if(a.measured)leds[id]={
  meanMilliAmps:a.sum/weights.periodTicks,overcurrent:a.overcurrent,
  glowFraction:a.overcurrent||!a.peak?0:Math.min(1,a.litSum/(a.peak*weights.periodTicks))
 };
 return {...instant,pwmAverage:{ok:true,periodTicks:weights.periodTicks,states:weights.states.length,leds,warnings:[...warnings]}};
}

/** Suppress glow if ANY weighted phase cannot be solved; never invent an
 * average from a partial set of phases. Preserve non-PWM visual behavior. */
export function unoGpioGlowOpacity(analysis:UnoGpioDisplayAnalysis|null,id:string):string {
 if(!analysis?.ok)return '0';
 const avg=analysis.pwmAverage;
 if(avg)return avg.ok?String(Number((.28*(avg.leds[id]?.glowFraction??0)).toFixed(4))):'0';
 return analysis.leds[id]?.lit?'0.28':'0';
}

// Reconstruct only the bounded serial tail from the CURRENT circuit topology.
// Identical logical frames share one solve within a call; never persist a
// historical input or claim to replay past physical switch interactions.
export const UNO_SERIAL_INPUT_SOLVE_LIMIT=16;
export function sampleUnoSerialWithInputs(project:Project,result:UnoPreviewResult,timeMs:number,pressedButtons?:ReadonlySet<string>){
 const cache=new Map<string,GpioOutputAnalysis|null>();
 const resolve=(at:number):GpioOutputAnalysis|null|'BUDGET'=>{
  const frame=sampleUnoPreview(result,at);
  if(!frame)return null;
  const key=JSON.stringify(frame.gpio);
  if(!cache.has(key)){
   if(cache.size>=UNO_SERIAL_INPUT_SOLVE_LIMIT)return 'BUDGET';
   cache.set(key,analyzeUnoGpioPreview(project,frame,pressedButtons));
  }
  return cache.get(key)??null;
 };
 return sampleUnoSerial(result,timeMs,(pin,at)=>{
  const analysis=resolve(at);
  if(analysis==='BUDGET')return '[BUDGET]';
  if(analysis&&!analysis.ok)return '[UNRESOLVED]';
  const level=analysis?.inputLevels?.[pin];
  if(level==='HIGH')return '1';
  if(level==='LOW')return '0';
  return level?'['+level+']':'[UNWIRED]';
 },(pin,at)=>{
  const analysis=resolve(at);
  if(analysis==='BUDGET')return '[BUDGET]';
  // A missing analysis with no external wiring is an unwired channel.
  if(analysis&&!analysis.ok)return '[UNRESOLVED]';
  const adc=analysis?.adc?.[pin];
  return typeof adc==='number'?String(adc):adc?'['+adc+']':'[UNWIRED]';
 });
}

/** Resolve a supported input branch through actual DC snapshots before
 * constructing the fixed timeline. No user source is evaluated as JS. */
export function compileUnoCircuitPreview(project:Project,pressedButtons?:ReadonlySet<string>):UnoPreviewResult {
 return compileUnoPreview(project.code,(frame,pin)=>{
  const analysis=analyzeUnoGpioPreview(project,frame,pressedButtons);
  const level=analysis?.ok?analysis.inputLevels?.[pin]:undefined;
  return level==='HIGH'||level==='LOW'?level:null;
 },(frame,pin)=>{
  const analysis=analyzeUnoGpioPreview(project,frame,pressedButtons);
  const adc=analysis?.ok?analysis.adc?.[pin]:undefined;
  return typeof adc==='number'?adc:null;
 });
}

/** Recompile against the new switch snapshot, not the previous branch result.
 * Preserve the cursor on failure so reopening the switch can recover it.
 * This is a static reconstruction, not chronological input-event replay. */
export function refreshUnoSwitchPreview(project:Project,timeMs:number,pressedButtons?:ReadonlySet<string>):{preview:UnoPreviewResult;timeMs:number} {
 const preview=compileUnoCircuitPreview(project,pressedButtons);
 return {preview,timeMs:preview.ok?clampUnoTimelineTime(preview,timeMs)??0:timeMs};
}
