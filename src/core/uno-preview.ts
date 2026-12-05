import { UNO_PIN_ALIASES,isUnoDigitalPin } from './uno-pin-layout.js';
import { isUnoPwmPin, sampleUnoPwm } from './uno-pwm.js';
import { parseUnoInputBranch, stableUnoInput } from './uno-conditional.js';
/**
 * Sandboxed, deterministic Arduino teaching preview (no AVR/C++ execution).
 * Static grammar only: fixed setup OUTPUT/INPUT/INPUT_PULLUP pinMode, output digitalWrite, delay, bounded literal
 * Serial.begin/print/println, loop-only serial digitalRead/analogRead and simple static for loops.
 * Loop-local int ADC captures and optional constant integer division for serial output.
 * A single independent ADC-to-PWM mapping can be resolved from both output states.
 * No eval, general variable expressions, user I/O, timers, dynamic imports, general control flow,
 * except a single fixed input branch proven stable under either output state; literal PWM or one independent ADC-to-PWM mapping; no ADC timing or external libraries.
 */
export interface UnoLevelEvent {offsetMs:number;high:boolean;pwmDuty?:number}
export interface UnoPinTimeline {mode?:'INPUT'|'INPUT_PULLUP';pin:number;configuredAtMs:number;initialHigh:boolean;setupEvents:UnoLevelEvent[];events:UnoLevelEvent[]}
export interface UnoPinFrame {mode?:'INPUT'|'INPUT_PULLUP';pin:number;configured:boolean;high:boolean;pwmDuty?:number}
export interface UnoSerialEvent {offsetMs:number;text:string;newline:boolean;readPin?:number;analogPin?:number;analogCaptureMs?:number;analogDivisor?:number}
export type UnoPreviewResult =
 | {ok:true;periodMs:number;initialHigh:boolean;events:readonly UnoLevelEvent[];
    d13Configured:boolean;serialBaud:number|null;gpio:readonly UnoPinTimeline[];
    setupDurationMs:number;setupEvents:readonly UnoLevelEvent[];
    d13ConfiguredAtMs:number|null;serialStartedAtMs:number|null;
    setupSerial:readonly UnoSerialEvent[];loopSerial:readonly UnoSerialEvent[];
    statementCount:number;inputBranch?:{inputPin:number;outputPin:number;inputHigh:boolean};
    adcPwm?:{inputPin:number;outputPin:number;captureOffsetMs:number;adc:number;duty:number}}
 | {ok:false;reason:string};
export interface UnoPreviewFrame {elapsedMs:number;phaseMs:number;cycle:number;high:boolean;stage:'setup'|'loop';d13Configured:boolean;gpio:readonly UnoPinFrame[]}
export interface UnoSerialLine {timeMs:number;text:string}
export interface UnoSerialSnapshot {
 baudRate:number;lines:readonly UnoSerialLine[];pending:string;
 truncated:boolean;emittedEvents:number
}
type Operation={name:'adcLocal'|'pinMode'|'analogWrite'|'digitalWrite'|'delay'|'Serial.begin'|'Serial.print'|'Serial.println';args:string};
const MAX_SOURCE_BYTES=12000;
const MAX_OPERATIONS=128;
const MAX_REPEAT_COUNT=16;
const MAX_CYCLE_MS=120000;
const MAX_DELAY_MS=60000;
const MAX_TEXT_LENGTH=120;
const MAX_EVENTS_PER_SEGMENT=48;
const MAX_EVENTS_DISPLAY=160;
const MAX_LINES_DISPLAY=40;
const MAX_LINE_CHARS=256;
const SERIAL_RATES=new Set([300,600,1200,2400,4800,9600,14400,19200,28800,38400,57600,115200]);
const fail=(reason:string):UnoPreviewResult=>({ok:false,reason});

/** Preserve quotation marks while deleting comments; // inside a string is data. */
function stripComments(source:string):string|null {
 let out='',mode:'code'|'line'|'block'|'string'='code';
 for(let i=0;i<source.length;i++){
   const ch=source[i],next=source[i+1];
   if(mode==='line'){
     if(ch==='\n'){out+='\n';mode='code';}
   }else if(mode==='block'){
     if(ch==='*'&&next==='/'){mode='code';i++;}
     else if(ch==='\n')out+='\n';
   }else if(mode==='string'){
     out+=ch;
     if(ch==='\\'&&i+1<source.length){out+=source[++i];continue;}
     if(ch==='"')mode='code';
   }else if(ch==='/'&&next==='/'){mode='line';i++;}
   else if(ch==='/'&&next==='*'){mode='block';i++;}
   else if(ch==='"'){mode='string';out+=ch;}
   else out+=ch;
 }
 if(mode==='string'||mode==='block')return null;
 return out;
}

/** Find semicolons only outside JSON-style double-quoted literal strings. */
/**
 * Statically expand only simple fixed-count loops. This is not C++ execution.
 * Nested loops and arbitrary expressions remain invalid.
 */
function statements(body:string,label:string,allowRepeat=true):{items:Operation[];reason:string|null} {
 const items:Operation[]=[];
 let position=0,sawRepeat=false;
 while(position<body.length){
   while(position<body.length&&/\s/.test(body[position]))position++;
   if(position===body.length)break;
   const remaining=body.slice(position);
   if(/^for\b/.test(remaining)){
     sawRepeat=true;
     if(!allowRepeat)return {items:[],reason:label+' 不支持嵌套 for 循环'};
     const header=/^for\s*\(\s*int\s+([A-Za-z_]\w*)\s*=\s*0\s*;\s*\1\s*<\s*(\d{1,2})\s*;\s*\1\+\+\s*\)\s*\{/.exec(remaining);
     if(!header)return {items:[],reason:label+' 仅支持 for(int i=0; i<N; i++) 的固定次数循环'};
     const repeat=Number(header[2]);
     if(repeat>MAX_REPEAT_COUNT)return {items:[],reason:label+' 的 for 循环超过 16 次静态展开上限'};
     const begin=position+header[0].length;
     let end=-1,quoted=false;
     for(let i=begin;i<body.length;i++){
       const ch=body[i];
       if(quoted&&ch==='\\'){i++;continue;}
       if(ch==='"'){quoted=!quoted;continue;}
       if(!quoted&&ch==='{')return {items:[],reason:label+' 不支持嵌套代码块'};
       if(!quoted&&ch==='}'){end=i;break;}
     }
     if(end<0||quoted)return {items:[],reason:label+' 的 for 循环未正确闭合'};
     const inner=statements(body.slice(begin,end),label+' 的 for 循环',false);
     if(inner.reason)return inner;
     if(items.length+repeat*inner.items.length>MAX_OPERATIONS)
       return {items:[],reason:'展开后指令数量超过 '+MAX_OPERATIONS+' 条'};
     for(let i=0;i<repeat;i++)items.push(...inner.items);
     position=end+1;
     continue;
   }
   let end=-1,quoted=false;
   for(let i=position;i<body.length;i++){
     const ch=body[i];
     if(quoted&&ch==='\\'){i++;continue;}
     if(ch==='"'){quoted=!quoted;continue;}
     if(!quoted&&(ch==='{'||ch==='}'))return {items:[],reason:label+' 包含不支持的代码块'};
     if(!quoted&&ch===';'){end=i;break;}
   }
   if(quoted)return {items:[],reason:label+' 中包含未闭合的字符串'};
   if(end<0)return {items:[],reason:label+' 中有未以分号结束的语句'};
   const text=body.slice(position,end).trim();
   if(text){
     const match=/^(pinMode|analogWrite|digitalWrite|delay|Serial\.begin|Serial\.print|Serial\.println)\s*\(\s*([\s\S]*?)\s*\)$/.exec(text);
     if(match)items.push({name:match[1] as Operation['name'],args:match[2].trim()});
     else if(allowRepeat&&/^int\s+[A-Za-z_]\w*\s*=\s*analogRead\s*\(\s*(?:[A-Za-z_]\w*|\d{1,2})\s*\)$/.test(text))
       items.push({name:'adcLocal',args:text});
     else return {items:[],reason:label+' 包含不支持的语句：'+text.slice(0,70)};
     if(items.length>MAX_OPERATIONS)return {items:[],reason:'指令数量超过 '+MAX_OPERATIONS+' 条'};
   }
   position=end+1;
 }
 if(sawRepeat&&items.some(i=>i.name==='adcLocal'))return {items:[],reason:label+' 暂不支持 ADC 局部变量与 for 循环混用'};
 return {items,reason:null};
}

function serialLiteral(value:string):string|null {
 const string=/^"(?:[^"\\\r\n]|\\["\\nrt])*"$/;
 if(string.test(value)){
   try{
     const text=JSON.parse(value) as unknown;
     return typeof text==='string'&&text.length<=MAX_TEXT_LENGTH?text:null;
   }catch{return null;}
 }
 if(/^[+-]?\d{1,6}$/.test(value)){
   const number=Number(value);
   return Math.abs(number)<=999999?String(number):null;
 }
 return null;
}
function extractBodies(text:string):Map<'setup'|'loop',string>|null {
 const bodies=new Map<'setup'|'loop',string>(),matches:[number,number][]=[];
 const declarations=/\bvoid\s+(setup|loop)\s*\(\s*\)\s*\{/g;
 let m:RegExpExecArray|null;
 while((m=declarations.exec(text))!==null){
   const name=m[1] as 'setup'|'loop';
   if(bodies.has(name))return null;
   const start=declarations.lastIndex;
   let quote=false,close=-1,depth=1;
   for(let i=start;i<text.length;i++){
     const ch=text[i];
     if(quote&&ch==='\\'){i++;continue;}
     if(ch==='"'){quote=!quote;continue;}
     if(quote)continue;
     if(ch==='{'){if(++depth>2)return null;}
     else if(ch==='}'&&--depth===0){close=i;break;}
   }
   if(close===-1||quote)return null;
   bodies.set(name,text.slice(start,close));
   matches.push([m.index,close+1]);
   declarations.lastIndex=close+1;
 }
 if(!bodies.has('setup')||!bodies.has('loop'))return null;
 let previous=0,rest='';
 for(const [start,end] of matches){rest+=text.slice(previous,start);previous=end;}
 rest+=text.slice(previous);
 return rest.trim()?null:bodies;
}

export type UnoInputResolver=(frame:UnoPreviewFrame,pin:number)=>'HIGH'|'LOW'|null;
export type UnoAdcResolver=(frame:UnoPreviewFrame,pin:number)=>number|null;
export function compileUnoPreview(source:string,resolveInput?:UnoInputResolver,resolveAdc?:UnoAdcResolver):UnoPreviewResult {
 if(typeof source!=='string'||source.length>MAX_SOURCE_BYTES)
   return fail('代码长度超过教学预览上限（12000 字符）');
 const stripped=stripComments(source);
 if(stripped===null)return fail('注释或字符串未正确闭合');
 let clean=stripped;
 const aliases=new Map<string,number>(UNO_PIN_ALIASES);
 let aliasError='';
 clean=clean.replace(/(?:^|\n)[ \t]*#define[ \t]+([A-Za-z_]\w*)[ \t]+(\d+)[ \t]*(?=\n|$)/g,
   (_whole,name:string,value:string)=>{
     if(aliases.has(name)||aliases.size>=22)aliasError='重复或过多的引脚常量';
     else aliases.set(name,Number(value));
     return '\n';
   });
 // Only global declarations may become aliases. An initializer in the
 // for(int i=0; ...) header must not disappear during alias extraction.
 const globalOffsets=new Set<number>();
 let scopeDepth=0,inString=false;
 for(let i=0;i<clean.length;i++){
   const ch=clean[i];
   if(!inString&&scopeDepth===0)globalOffsets.add(i);
   if(inString&&ch==='\\'){i++;continue;}
   if(ch==='"'){inString=!inString;continue;}
   if(!inString){
     if(ch==='{')scopeDepth++;
     else if(ch==='}')scopeDepth--;
   }
 }
 clean=clean.replace(/\b(?:const\s+)?int\s+([A-Za-z_]\w*)\s*=\s*(\d+)\s*;/g,
   (_whole,name:string,value:string,offset:number)=>{
     if(!globalOffsets.has(offset))return _whole;
     if(aliases.has(name)||aliases.size>=22)aliasError='重复或过多的引脚常量';
     else aliases.set(name,Number(value));
     return ' ';
   });
 if(aliasError)return fail(aliasError);
 const bodies=extractBodies(clean);
 if(!bodies)return fail('只支持 void setup() 和 void loop() 两个不含嵌套控制流的函数');
 const setup=statements(bodies.get('setup')!,'setup');
 if(setup.reason)return fail(setup.reason);
 const conditional=parseUnoInputBranch(bodies.get('loop')!);
 // Use the ordinary output/timing validation for the false branch; the
 // alternative is checked below before resolving either possible state.
 const loop=statements(conditional?'digitalWrite('+conditional.elsePin+','+(conditional.elseHigh?'HIGH':'LOW')+');delay('+conditional.delay+');':bodies.get('loop')!,'loop');
 if(loop.reason)return fail(loop.reason);
 const statementCount=setup.items.length+loop.items.length+(conditional?2:0);
 if(statementCount>MAX_OPERATIONS)
   return fail('总指令数量超过 '+MAX_OPERATIONS+' 条');

 const pinNumber=(value:string):number|null=>{
   const n=/^(?:0|[1-9]\d?)$/.test(value)?Number(value):aliases.get(value);
   return isUnoDigitalPin(n)?n:null;
 };
 const pinArgs=(args:string)=>args.split(',').map(s=>s.trim());
 const pwmValue=(value:string):number|null=>/^(?:0|[1-9]\d{0,2})$/.test(value)&&Number(value)<=255?Number(value):null;
 const readPin=(args:string):number|null=>{
   const match=/^digitalRead\s*\(\s*([A-Za-z_]\w*|\d{1,2})\s*\)$/.exec(args);
   return match?pinNumber(match[1]):null;
 };
 const analogPin=(args:string):number|null=>{
   const match=/^analogRead\s*\(\s*([A-Za-z_]\w*|\d{1,2})\s*\)$/.exec(args);
   if(!match)return null;
   const n=pinNumber(match[1]);
   if(n===null)return null;
   // Arduino Uno accepts channel numbers 0–5 as well as A0–A5 (14–19).
   return n<=5?n+14:n>=14&&n<=19?n:null;
 };
 // Capture declarations are loop-local and immutable within one iteration.
 const locals=new Map<string,{pin:number;offsetMs:number}>();
 const localRead=(value:string)=>{
   const match=/^([A-Za-z_]\w*)(?:\s*\/\s*([1-9]\d{0,4}))?$/.exec(value);
   if(!match)return null;
   const local=locals.get(match[1]),divisor=Number(match[2]??1);
   return local&&divisor<=32767?{...local,divisor}:null;
 };
 const reserved=new Set('alignas alignof and and_eq asm auto bitand bitor bool break case catch char char16_t char32_t class compl const constexpr const_cast continue decltype default delete do double dynamic_cast else enum explicit export extern false float for friend goto if inline int long mutable namespace new noexcept not not_eq nullptr operator or or_eq private protected public register reinterpret_cast return short signed sizeof static static_assert static_cast struct switch template this thread_local throw true try typedef typeid typename union unsigned using virtual void volatile wchar_t while xor xor_eq HIGH LOW INPUT OUTPUT INPUT_PULLUP Serial pinMode digitalWrite digitalRead analogRead analogWrite delay setup loop'.split(' '));
 const printEvents=(items:readonly Operation[],allowRead=false)=>{
   const entries:UnoSerialEvent[]=[];
   let count=0;
   for(const item of items){
     if(item.name==='Serial.print'||item.name==='Serial.println'){
       const value=serialLiteral(item.args);
       const pin=allowRead&&value===null?readPin(item.args):null;
       const adc=allowRead&&value===null?analogPin(item.args):null;
       const local=allowRead&&value===null&&pin===null&&adc===null?localRead(item.args):null;
       if(value===null&&pin===null&&adc===null&&!local)return null;
       entries.push({offsetMs:count,text:value??'',
         newline:item.name==='Serial.println',...(pin!==null?{readPin:pin}:{}),...(adc!==null?{analogPin:adc}:{}),
         ...(local?{analogPin:local.pin,analogCaptureMs:local.offsetMs,analogDivisor:local.divisor}:{})});
       if(entries.length>MAX_EVENTS_PER_SEGMENT)return null;
     }
     if(item.name==='delay')count+=Number(item.args);
   }
   return entries;
 };
 let serialBaud:number|null=null;
 let setupDurationMs=0,serialStartedAtMs:number|null=null;
 const pins=new Map<number,UnoPinTimeline>();
 for(const item of setup.items){
   const args=pinArgs(item.args),pin=pinNumber(args[0]);
   const output=pin===null?undefined:pins.get(pin);
   if(item.name==='pinMode'&&args.length===2&&pin!==null&&(args[1]==='OUTPUT'||args[1]==='INPUT'||args[1]==='INPUT_PULLUP')){
     const mode=args[1]==='INPUT'||args[1]==='INPUT_PULLUP'?args[1]:undefined;
     if(output&&output.mode!==mode)return fail('教学预览仅支持 setup 中固定的引脚模式，不支持模式切换');
     if(!output)pins.set(pin,{pin,configuredAtMs:setupDurationMs,initialHigh:false,setupEvents:[],events:[],...(mode?{mode}:{})});
   }
   else if(item.name==='digitalWrite'&&args.length===2&&output&&output.mode===undefined&&
     (args[1]==='HIGH'||args[1]==='LOW')){
     output.initialHigh=args[1]==='HIGH';output.setupEvents.push({offsetMs:setupDurationMs,high:output.initialHigh});
   }else if(item.name==='analogWrite'&&args.length===2&&output&&output.mode===undefined&&isUnoPwmPin(pin)&&pwmValue(args[1])!==null){
     const duty=pwmValue(args[1])!;
     output.initialHigh=duty===255;output.setupEvents.push({offsetMs:setupDurationMs,high:duty===255,pwmDuty:duty});
   }else if(item.name==='delay'&&args.length===1&&/^\d{1,5}$/.test(args[0])){
     const delay=Number(args[0]);
     if(delay>MAX_DELAY_MS)return fail('单次 delay 不能超过 60000ms');
     setupDurationMs+=delay;
     if(setupDurationMs>MAX_CYCLE_MS)return fail('setup 总时长不能超过 120000ms');
   }
   else if(item.name==='Serial.begin'&&/^\d{3,6}$/.test(item.args)&&
     SERIAL_RATES.has(Number(item.args))&&serialBaud===null){
     serialBaud=Number(item.args);serialStartedAtMs=setupDurationMs;
   }
   else if((item.name==='Serial.print'||item.name==='Serial.println')&&
     serialBaud!==null&&serialLiteral(item.args)!==null){}
   else return fail('setup 仅支持 Uno 数字引脚的固定 OUTPUT/INPUT/INPUT_PULLUP 模式、输出 digitalWrite / 固定 PWM 引脚 analogWrite(0–255)、整数 delay、Serial.begin 和字面量 Serial.print/println');
 }
 if(!pins.size&&serialBaud===null)return fail('setup 必须配置数字引脚 OUTPUT/INPUT/INPUT_PULLUP，或先执行 Serial.begin');
 if(serialBaud!==null&&(pins.has(0)||pins.has(1)))return fail('串口预览与 D0/D1 GPIO 配置不能同时使用');
 let offset=0;
 let lastReadOffset=-1;
 const usedLocals=new Set<string>();
 let adcPwm:{pin:number;outputPin:number;offsetMs:number;divisor:number;event:UnoLevelEvent}|undefined;
 for(const item of loop.items){
   const args=pinArgs(item.args),pin=pinNumber(args[0]);
   const output=pin===null?undefined:pins.get(pin);
   if(item.name==='digitalWrite'&&args.length===2&&output&&output.mode===undefined&&
     (args[1]==='HIGH'||args[1]==='LOW')){
     // A timestamp snapshot contains all writes at that timestamp. Reject
     // reads before later writes rather than returning a future pin state.
     if(lastReadOffset===offset)return fail('digitalRead / analogRead 之后同一毫秒不能再写 GPIO；请先写后读或插入正数 delay');
     output.events.push({offsetMs:offset,high:args[1]==='HIGH'});
   }else if(item.name==='analogWrite'&&args.length===2&&output&&output.mode===undefined&&isUnoPwmPin(pin)&&pwmValue(args[1])!==null){
     if(lastReadOffset===offset)return fail('digitalRead / analogRead 之后同一毫秒不能再写 GPIO；请先写后读或插入正数 delay');
     const duty=pwmValue(args[1])!;
     output.events.push({offsetMs:offset,high:duty===255,pwmDuty:duty});
   }else if(item.name==='analogWrite'&&args.length===2&&output&&output.mode===undefined&&isUnoPwmPin(pin)){
     const local=localRead(args[1]);
     // All possible ADC values must fit in 8 bits. This is a single mapping,
     // not a general stateful program or arbitrary expression evaluator.
     if(!local||local.divisor<4||adcPwm)return fail('ADC PWM 仅支持单次 analogWrite(PWM引脚, ADC局部变量 / 4或更大正整数)');
     usedLocals.add(args[1].match(/^[A-Za-z_]\w*/)![0]);
     const event:UnoLevelEvent={offsetMs:offset,high:false,pwmDuty:0};
     output.events.push(event);
     adcPwm={pin:local.pin,outputPin:pin,offsetMs:local.offsetMs,divisor:local.divisor,event};
   }else if(item.name==='delay'&&args.length===1&&/^\d{1,5}$/.test(args[0])){
     const delay=Number(args[0]);
     if(delay>MAX_DELAY_MS)return fail('单次 delay 不能超过 60000ms');
     offset+=delay;
     if(offset>MAX_CYCLE_MS)return fail('一个 loop 周期不能超过 120000ms');
   }else if(item.name==='adcLocal'){
     const declaration=/^int\s+([A-Za-z_]\w*)\s*=\s*([\s\S]+)$/.exec(item.args)!;
     const name=declaration[1],adc=analogPin(declaration[2]);
     if(aliases.has(name)||reserved.has(name)||locals.has(name)||/^__|^_[A-Z]/.test(name)||locals.size>=16)
       return fail('ADC 局部变量名称冲突或超过 16 个');
     if(adc===null||pins.has(adc)&&pins.get(adc)?.mode===undefined)
       return fail('ADC 局部变量仅支持非 OUTPUT 的固定 A0–A5 输入');
     locals.set(name,{pin:adc,offsetMs:offset});
     lastReadOffset=offset;
   }else if((item.name==='Serial.print'||item.name==='Serial.println')&&serialBaud!==null){
     if(serialLiteral(item.args)===null){
       const local=localRead(item.args);
       if(local){
         usedLocals.add(item.args.match(/^[A-Za-z_]\w*/ )![0]);
         continue;
       }
       const input=readPin(item.args);
       const adc=analogPin(item.args);
       if(adc!==null){
         if(pins.has(adc)&&pins.get(adc)?.mode===undefined)return fail('串口 analogRead 不支持配置为 OUTPUT 的模拟引脚');
       }else if(input===null||pins.get(input)?.mode===undefined)return fail('串口读取仅支持已配置 INPUT / INPUT_PULLUP 的 digitalRead，或固定 A0–A5 的 analogRead / 已声明的 ADC 局部变量（可除以正整数）');
       lastReadOffset=offset;
     }
   }else return fail('loop 仅支持已配置 OUTPUT 引脚的 digitalWrite / 固定 PWM 引脚 analogWrite(0–255)、整数 delay 和已初始化串口的字面量或 digitalRead / analogRead print/println');
 }
 if([...locals.keys()].some(name=>!usedLocals.has(name)))return fail('ADC 局部变量必须用于串口输出或受限 PWM 映射');
 if(conditional&&[...pins.values()].some(p=>p.setupEvents.some(e=>e.pwmDuty!==undefined)))
   return fail('固定输入分支暂不支持与 PWM 混用');
 if(offset<1)return fail('loop 需要正数 delay 才能构成有界循环');
 if([...pins.values()].some(p=>p.events.some(e=>e.offsetMs>=offset)))return fail('最后一次 digitalWrite / analogWrite 后应有正数 delay，以定义周期终点');
 const setupSerial=printEvents(setup.items),loopSerial=printEvents(loop.items,true);
 if(!setupSerial||!loopSerial)return fail('串口每段最多输出 48 次，单条字面量最多 120 字符');
 if(loopSerial.some(e=>e.offsetMs>=offset))
   return fail('串口语句之后应有正数 delay，以确定重复输出时间');
 const textSize=(events:readonly UnoSerialEvent[])=>
   events.reduce((n,e)=>n+(e.readPin===undefined&&e.analogPin===undefined?e.text.length:24),0);
 if(textSize(setupSerial)>1024||textSize(loopSerial)>1024)
   return fail('每段串口预览输出内容不得超过 1024 字符');
 const gpio=[...pins.values()].sort((a,b)=>a.pin-b.pin),d13=gpio.find(p=>p.pin===13&&p.mode===undefined);
 // Keep the legacy D13 projection for the existing external-load model.
 const result:Extract<UnoPreviewResult,{ok:true}>={
   ok:true,periodMs:offset,initialHigh:d13?.initialHigh??false,events:d13?.events??[],
   d13Configured:!!d13,serialBaud,setupSerial,loopSerial,gpio,
   setupDurationMs,setupEvents:d13?.setupEvents??[],d13ConfiguredAtMs:d13?.configuredAtMs??null,serialStartedAtMs,
   statementCount
 };
 if(adcPwm){
   const mapping=adcPwm;
   // Freeze only a stateless, one-output sketch with one capture and one
   // write. The sampled ADC must agree with the output forced both ways,
   // including at the first iteration when the output is initially LOW.
   const outputs=gpio.filter(p=>p.mode===undefined);
   if(outputs.length!==1||outputs[0].pin!==mapping.outputPin||outputs[0].setupEvents.length||
      outputs[0].events.length!==1||locals.size!==1||
      loopSerial.some(e=>e.readPin!==undefined||(e.analogPin!==undefined&&e.analogCaptureMs===undefined)))
     return fail('ADC PWM 暂仅支持一个 OUTPUT、一个 ADC 局部变量和一次 PWM 写入；不可混用其他 GPIO 写入或直接串口读引脚');
   if(!resolveAdc)return fail('ADC PWM 需要实际电路求解，请在工作台运行预览');
   const capture=sampleUnoPreview(result,setupDurationMs+mapping.offsetMs)!;
   const read=(high:boolean)=>resolveAdc({...capture,gpio:capture.gpio.map(p=>
     p.pin===mapping.outputPin?{pin:p.pin,configured:p.configured,high}:p)},mapping.pin);
   const low=read(false),high=read(true);
   if(low===null||!Number.isInteger(low)||low<0||low>1023||low!==high)
     return fail('ADC PWM 无法确定：输入未接线、浮置、求解失败或受输出反馈影响');
   const duty=Math.trunc(low/mapping.divisor);
   mapping.event.pwmDuty=duty;mapping.event.high=duty===255;
   result.adcPwm={inputPin:mapping.pin,outputPin:mapping.outputPin,captureOffsetMs:mapping.offsetMs,adc:low,duty};
 }
 if(conditional){
   const inputPin=pinNumber(conditional.input),outputPin=pinNumber(conditional.elsePin);
   if(inputPin===null||pins.get(inputPin)?.mode===undefined||outputPin===null||
      pinNumber(conditional.thenPin)!==outputPin||conditional.thenHigh===conditional.elseHigh)
     return fail('输入分支必须读取已配置 INPUT / INPUT_PULLUP，并在两个分支写入同一 OUTPUT 引脚的相反电平');
   if(!resolveInput)return fail('输入分支需要实际电路求解，请在工作台运行预览');
   const frame=sampleUnoPreview(result,setupDurationMs)!;
   // The only loop write is this branch, so the input at the first and
   // subsequent iterations must agree under both possible output states.
   const inputHigh=stableUnoInput(high=>resolveInput({...frame,
      high:outputPin===13?high:frame.high,
      gpio:frame.gpio.map(p=>p.pin===outputPin?{...p,high}:p)},inputPin));
   if(inputHigh===null)return fail('输入分支无法确定：输入浮置、求解失败或受输出反馈影响；当前仅支持固定接线状态下的独立可靠输入');
   pins.get(outputPin)!.events[0].high=inputHigh===conditional.expectedHigh?conditional.thenHigh:conditional.elseHigh;
   result.inputBranch={inputPin,outputPin,inputHigh};
 }
 return result;
}

/** Independent fixed-mode samples, without a clock or electrical solver. INPUT is not a sampled logic level. */
export function sampleUnoPreview(result:UnoPreviewResult,elapsedMs:number):UnoPreviewFrame|null {
 if(!result.ok||!Number.isFinite(elapsedMs)||elapsedMs<0||elapsedMs>3600000)return null;
 const ms=Math.floor(elapsedMs),initializing=ms<result.setupDurationMs;
 const loopMs=ms-result.setupDurationMs;
 const cycle=initializing?-1:Math.floor(loopMs/result.periodMs),phaseMs=initializing?ms:loopMs%result.periodMs;
 const gpio=result.gpio.map(pin=>{
   const configured=ms>=pin.configuredAtMs;
   const initial=initializing?undefined:cycle===0?pin.setupEvents.at(-1):pin.events.at(-1)??pin.setupEvents.at(-1);
   let high=initial?.high??(initializing?false:pin.initialHigh),pwmDuty=initial?.pwmDuty;
   for(const event of initializing?pin.setupEvents:pin.events){
     if(event.offsetMs>phaseMs)break;
     high=event.high;pwmDuty=event.pwmDuty;
   }
   if(pwmDuty!==undefined)high=sampleUnoPwm(pin.pin,pwmDuty,ms);
   return {pin:pin.pin,configured,high:configured&&high,...(configured&&pin.mode!==undefined?{mode:pin.mode}:{}),
     ...(configured&&pwmDuty!==undefined?{pwmDuty}:{})};
 });
 const d13=gpio.find(p=>p.pin===13&&p.mode===undefined);
 return {elapsedMs:ms,phaseMs,cycle,high:d13?.high??false,stage:initializing?'setup':'loop',d13Configured:d13?.configured??false,gpio};
}

/** A bounded tail of deterministic print operations through the chosen time. */
export function sampleUnoSerial(result:UnoPreviewResult,elapsedMs:number,resolveRead?:(pin:number,timeMs:number)=>string,resolveAnalog?:(pin:number,timeMs:number)=>string):UnoSerialSnapshot|null {
 const frame=sampleUnoPreview(result,elapsedMs);
 if(!result.ok||!frame||result.serialBaud===null)return null;
 type Timed={timeMs:number;text:string;newline:boolean;readPin?:number;analogPin?:number;analogCaptureTimeMs?:number;analogDivisor?:number};
 const reverse:Timed[]=[];
 const {cycle,phaseMs}=frame;
 const setupEntries=result.setupSerial.filter(event=>event.offsetMs<=frame.elapsedMs);
 const currentCount=frame.stage==='loop'?result.loopSerial.filter(event=>event.offsetMs<=phaseMs).length:0;
 const emittedEvents=setupEntries.length+Math.max(0,cycle)*result.loopSerial.length+currentCount;
 if(frame.stage==='loop'&&result.loopSerial.length){
   for(let c=cycle;c>=0&&reverse.length<MAX_EVENTS_DISPLAY;c--){
     for(let i=result.loopSerial.length-1;i>=0&&reverse.length<MAX_EVENTS_DISPLAY;i--){
       const item=result.loopSerial[i];
       if(c===cycle&&item.offsetMs>phaseMs)continue;
       reverse.push({timeMs:result.setupDurationMs+c*result.periodMs+item.offsetMs,
         text:item.text,newline:item.newline,readPin:item.readPin,analogPin:item.analogPin,
         analogCaptureTimeMs:item.analogCaptureMs===undefined?undefined:result.setupDurationMs+c*result.periodMs+item.analogCaptureMs,
         analogDivisor:item.analogDivisor});
     }
   }
 }
 if(reverse.length<MAX_EVENTS_DISPLAY){
   for(let i=setupEntries.length-1;i>=0&&reverse.length<MAX_EVENTS_DISPLAY;i--){
     const item=setupEntries[i];
     reverse.push({timeMs:item.offsetMs,text:item.text,newline:item.newline,readPin:item.readPin,analogPin:item.analogPin});
   }
 }
 const lines:UnoSerialLine[]=[];
 let pending='',lastTime=0,truncated=emittedEvents>reverse.length;
 for(const item of reverse.reverse()){
   const raw=item.analogPin!==undefined?(resolveAnalog?.(item.analogPin,item.analogCaptureTimeMs??item.timeMs)??'[UNRESOLVED]'):
     item.readPin===undefined?item.text:(resolveRead?.(item.readPin,item.timeMs)??'[UNRESOLVED]');
   // Unknown markers must survive arithmetic, never become NaN or zero.
   const value=item.analogDivisor!==undefined&&/^\d{1,4}$/.test(raw)&&Number(raw)<=1023?
     String(Math.trunc(Number(raw)/item.analogDivisor)):raw;
   const joined=pending+value;
   pending=joined.length>MAX_LINE_CHARS?joined.slice(-MAX_LINE_CHARS):joined;
   if(joined.length>MAX_LINE_CHARS)truncated=true;
   if(item.newline){lines.push({timeMs:item.timeMs,text:pending});pending='';}
   lastTime=item.timeMs;
 }
 if(lines.length>MAX_LINES_DISPLAY){
   truncated=true;
   lines.splice(0,lines.length-MAX_LINES_DISPLAY);
 }
 void lastTime;
 return {baudRate:result.serialBaud,lines,pending,truncated,emittedEvents};
}
