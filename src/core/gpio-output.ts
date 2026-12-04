import { validProject, type Endpoint, type Project, type Wire, type Part } from '../model.js';
import { analyzeDC, type LedMeasurement } from './dc-analysis.js';
import { buildNetlist } from './netlist.js';
import { UNO_DIGITAL_PINS } from './uno-pin-layout.js';
import type { UnoPinFrame } from './uno-preview.js';
import { classifyUnoInput, type UnoInputLevel } from './gpio-input.js';
import { sampleUnoAdc, type UnoAdcReading } from './uno-adc.js';
import { UNO_HIGH_VOLTS, UNO_DRIVER_OHMS, UNO_RECOMMENDED_MILLIAMPS } from './gpio-d13.js';

export interface GpioOutputReading {
  high:boolean;
  /** Positive = sourcing, negative = sinking, through the output impedance. */
  milliAmps:number;
}
/** Explicit educational rail impedance; not a calibrated Uno regulator. */
export const UNO_5V_RAIL_OHMS=0.1;
/** Fixed nominal teaching pull-up, not a calibrated chip resistance. */
export const UNO_PULLUP_OHMS=30000;
export interface GpioOutputAnalysis {
  ok:boolean;
  reason:string;
  pins:Partial<Record<number,GpioOutputReading>>;
  /** Present only when the wired 5V terminal is solved. Positive = sourcing. */
  power5V?:{volts:number;milliAmps:number};
  /** Wired, unconfigured pins are ideal open terminals, not voltage sources.
   * null means the DC model cannot establish a potential relative to GND. */
  highImpedance?:Partial<Record<number,{volts:number|null}>>;
  /** Wired configured pull-ups: terminal voltage and current from internal rail. */
  pullUps?:Partial<Record<number,{volts:number;milliAmps:number}>>;
  /** Only wired, explicitly configured inputs. Classification uses raw solved volts. */
  inputLevels?:Partial<Record<number,UnoInputLevel>>;
  /** Ideal fixed-reference ADC only for wired analog inputs (including default high-Z). */
  adc?:Partial<Record<number,UnoAdcReading>>;
  leds:Record<string,LedMeasurement>;
  warnings:string[];
}
const unsupported=(reason:string):GpioOutputAnalysis=>({ok:false,reason,pins:{},leds:{},warnings:[]});

/** One common ideal 5V rail, with a separate 25-ohm branch for each wired
 * configured output. Solve all loads together, not one GPIO at a time.
 * This is a static educational snapshot, not an AVR or power-supply model.
 * The wired V5 socket shares the reference through a separate 0.1-ohm
 * teaching branch. Unconfigured wired pins are ideal high-impedance terminals;
 * configured wired INPUT_PULLUP pins connect to the rail through 30k ohms.
 * Independent external supplies remain unsupported.
 * The synthesized circuit is transient and must never enter project history.
 */
export function analyzeGpioOutputs(project:Project,frame:readonly UnoPinFrame[],pressedButtons?:ReadonlySet<string>):GpioOutputAnalysis {
  if(!validProject(project))return unsupported('Invalid circuit project');
  const unos=project.parts.filter(p=>p.kind==='arduino');
  if(unos.length!==1)return unsupported('Exactly one Uno is required');
  if(project.parts.some(p=>p.kind==='battery'))return unsupported('Independent batteries are not supported');
  const uno=unos[0];
  const levels=new Map<number,UnoPinFrame>();
  for(const entry of frame){
    if(!Number.isInteger(entry.pin)||entry.pin<0||entry.pin>=UNO_DIGITAL_PINS.length||
       levels.has(entry.pin)||typeof entry.configured!=='boolean'||typeof entry.high!=='boolean'||
       (entry.mode!==undefined&&((entry.mode!=='INPUT'&&entry.mode!=='INPUT_PULLUP')||!entry.configured||entry.high)))
      return unsupported('Invalid or duplicate GPIO state');
    levels.set(entry.pin,entry);
  }
  const endpoints=project.wires.flatMap(w=>[w.from,w.to]);
  const wiredPins=new Set(endpoints.filter(e=>e.componentId===uno.id).map(e=>e.pinId));
  const hasPower=wiredPins.has('v5');
  const wiredParts=new Set(endpoints.map(e=>e.componentId));
  const supported=new Set(['arduino','resistor','led','breadboard','switch','pushbutton','multimeter','ammeter','potentiometer']);
  if(project.parts.some(p=>wiredParts.has(p.id)&&!supported.has(p.kind)))
    return unsupported('Connected peripheral has no supported DC model');
  const digital=UNO_DIGITAL_PINS.filter(p=>wiredPins.has(p.id));
  const outputs=digital.filter(p=>levels.get(p.pin)?.configured===true&&levels.get(p.pin)?.mode===undefined);
  const pullUps=digital.filter(p=>levels.get(p.pin)?.configured&&levels.get(p.pin)?.mode==='INPUT_PULLUP');
  const highZ=digital.filter(p=>!levels.get(p.pin)?.configured||levels.get(p.pin)?.mode==='INPUT');
  if(!digital.length&&!hasPower)return unsupported('No wired GPIO outputs');
  // Preserve legacy diagnostics for source-only topologies. When an open
  // GPIO is present, explicitly solve open-circuit potentials if referenced.
  if(!highZ.length&&!pullUps.length&&!hasPower&&outputs.length===1&&!wiredPins.has('gnd'))return unsupported('A single output requires a wired GND return');
  if(!highZ.length&&!pullUps.length&&hasPower&&!outputs.length&&!wiredPins.has('gnd'))return unsupported('5V supply requires a wired GND or GPIO return');
  const graph=buildNetlist(project,pressedButtons);
  if(graph.warnings.length)return unsupported(graph.warnings.join('; '));
  const ground=graph.netOf({componentId:uno.id,pinId:'gnd'});
  const powerNet=hasPower?graph.netOf({componentId:uno.id,pinId:'v5'}):null;
  if(hasPower&&powerNet===ground)return unsupported('5V is directly shorted to GND');
  const netLevels=new Map<string,boolean>();
  for(const p of outputs){
    const net=graph.netOf({componentId:uno.id,pinId:p.id}),high=levels.get(p.pin)!.high;
    if(net===null)return unsupported('Invalid GPIO terminal');
    if(high&&net===ground)return unsupported(p.label+' HIGH is directly shorted to GND');
    if(!high&&net===powerNet)return unsupported(p.label+' LOW is directly shorted to 5V');
    if(netLevels.has(net)&&netLevels.get(net)!==high)return unsupported('Opposing GPIO outputs share a directly connected net');
    netLevels.set(net,high);
  }

  const ids=new Set([...project.parts.map(p=>p.id),...project.wires.map(w=>w.id)]);
  const allocate=(prefix:string)=>{
    let id=prefix;
    for(let i=1;ids.has(id);i++)id=prefix+i;
    ids.add(id);return id;
  };
  const batteryId=allocate('__uno_rail');
  const driverIds=new Map<string,string>();
  const parts:Part[]=project.parts.filter(p=>p.id!==uno.id).map(p=>({...p}));
  parts.push({id:batteryId,kind:'battery',x:0,y:0,rotation:0,value:UNO_HIGH_VOLTS});
  const internal:Wire[]=[];
  // One transient breadboard provides 20 separate ideal terminal groups.
  // Each GPIO maps to its own upper strip; no resistor, leakage or rail
  // connection is introduced. Multiple wires on a pin remain equipotential.
  const openId=highZ.length?allocate('__uno_open_terminals'):null;
  if(openId!==null)parts.push({id:openId,kind:'breadboard',x:0,y:0,rotation:0});
  const openPins=new Map(highZ.map(p=>[p.id,'hole-a-'+p.pin]));
  const powerId=hasPower?allocate('__uno_5v_socket'):null;
  if(powerId!==null){
    parts.push({id:powerId,kind:'resistor',x:0,y:0,rotation:0,value:UNO_5V_RAIL_OHMS});
    internal.push({id:allocate('__uno_5v_link'),color:'#dd8844',
      from:{componentId:batteryId,pinId:'positive'},to:{componentId:powerId,pinId:'a'}});
  }
  for(const p of [...outputs,...pullUps]){
    const pullUp=levels.get(p.pin)!.mode==='INPUT_PULLUP';
    const id=allocate('__uno_driver_'+p.id);
    driverIds.set(p.id,id);
    parts.push({id,kind:'resistor',x:0,y:0,rotation:0,value:pullUp?UNO_PULLUP_OHMS:UNO_DRIVER_OHMS});
    internal.push({id:allocate('__uno_link_'+p.id),color:'#dd8844',
      from:{componentId:batteryId,pinId:pullUp||levels.get(p.pin)!.high?'positive':'negative'},
      to:{componentId:id,pinId:'a'}});
  }
  const remap=(e:Endpoint):Endpoint=>{
    if(e.componentId!==uno.id)return {...e};
    if(e.pinId==='v5')return {componentId:powerId!,pinId:'b'};
    const open=openPins.get(e.pinId);
    if(open!==undefined)return {componentId:openId!,pinId:open};
    return e.pinId==='gnd'?{componentId:batteryId,pinId:'negative'}:
      {componentId:driverIds.get(e.pinId)!,pinId:'b'};
  };
  const source:Project={schemaVersion:2,name:project.name,code:project.code,parts,
    wires:[...project.wires.map(w=>({...w,from:remap(w.from),to:remap(w.to)})),...internal],
    insertions:project.insertions?.map(i=>({...i}))};
  if(!validProject(source))return unsupported('Expanded GPIO circuit exceeds model limits');
  const solved=analyzeDC(source,{pressedButtons});
  if(!solved.ok)return unsupported('GPIO DC analysis failed: '+solved.reason);
  const pins:Partial<Record<number,GpioOutputReading>>={},warnings=[...solved.warnings];
  const sourceGraph=buildNetlist(source,pressedButtons);
  for(const p of outputs){
    const id=driverIds.get(p.id)!;
    const a=sourceGraph.netOf({componentId:id,pinId:'a'}),b=sourceGraph.netOf({componentId:id,pinId:'b'});
    const va=a===null?undefined:solved.netVoltages.get(a),vb=b===null?undefined:solved.netVoltages.get(b);
    if(va===undefined||vb===undefined)return unsupported('GPIO output voltage could not be resolved');
    const current=(va-vb)/UNO_DRIVER_OHMS*1000;
    if(!Number.isFinite(current))return unsupported('Invalid GPIO current');
    pins[p.pin]={high:levels.get(p.pin)!.high,milliAmps:Number(current.toFixed(4))};
    if(Math.abs(current)>UNO_RECOMMENDED_MILLIAMPS)
      warnings.push(p.label+' exceeds the +/-20mA educational reference; no damage model');
  }
  let power5V:GpioOutputAnalysis['power5V'];
  if(powerId!==null){
    const node=sourceGraph.netOf({componentId:powerId,pinId:'b'});
    const volts=node===null?undefined:solved.netVoltages.get(node);
    if(volts===undefined||!Number.isFinite(volts))return unsupported('5V socket voltage could not be resolved');
    const milliAmps=(UNO_HIGH_VOLTS-volts)/UNO_5V_RAIL_OHMS*1000;
    if(!Number.isFinite(milliAmps))return unsupported('Invalid 5V socket current');
    power5V={volts:Number(volts.toFixed(5)),milliAmps:Number(milliAmps.toFixed(4))};
  }
  const inputLevels:NonNullable<GpioOutputAnalysis['inputLevels']>={};
  const highImpedance:NonNullable<GpioOutputAnalysis['highImpedance']>={};
  const adc:NonNullable<GpioOutputAnalysis['adc']>={};
  for(const p of highZ){
    const node=sourceGraph.netOf({componentId:openId!,pinId:openPins.get(p.id)!});
    const volts=node===null?undefined:solved.netVoltages.get(node);
    highImpedance[p.pin]={volts:volts!==undefined&&Number.isFinite(volts)?Number(volts.toFixed(5)):null};
    if(levels.get(p.pin)?.mode==='INPUT')inputLevels[p.pin]=classifyUnoInput(volts??null);
    if(p.pin>=14)adc[p.pin]=sampleUnoAdc(volts??null);
  }
  const pullUpReadings:NonNullable<GpioOutputAnalysis['pullUps']>={};
  for(const p of pullUps){
    const node=sourceGraph.netOf({componentId:driverIds.get(p.id)!,pinId:'b'});
    const volts=node===null?undefined:solved.netVoltages.get(node);
    if(volts===undefined||!Number.isFinite(volts))return unsupported('GPIO pull-up voltage could not be resolved');
    const milliAmps=(UNO_HIGH_VOLTS-volts)/UNO_PULLUP_OHMS*1000;
    pullUpReadings[p.pin]={volts:Number(volts.toFixed(5)),milliAmps:Number(milliAmps.toFixed(4))};
    inputLevels[p.pin]=classifyUnoInput(volts);
    if(p.pin>=14)adc[p.pin]=sampleUnoAdc(volts);
  }
  return {ok:true,reason:'Joint GPIO DC snapshot (5V / 25 ohms per output)',pins,leds:solved.leds,warnings,
    ...(power5V?{power5V}:{}),...(highZ.length?{highImpedance}:{}),...(pullUps.length?{pullUps:pullUpReadings}:{}),
    ...(Object.keys(inputLevels).length?{inputLevels}:{}),...(Object.keys(adc).length?{adc}:{})};
}
