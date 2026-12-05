import test from 'node:test';
import assert from 'node:assert/strict';
import {blankProject,validProject} from '../.test-dist/model.js';
import {analyzeGpioOutputs,UNO_PULLUP_OHMS} from '../.test-dist/core/gpio-output.js';
import {analyzeGpioD13} from '../.test-dist/core/gpio-d13.js';

const part=(id,kind,value)=>({id,kind,x:0,y:0,rotation:0,...(value===undefined?{}:{value})});
const project=()=>({...blankProject(),parts:[part('uno','arduino')],wires:[]});
const connect=(p,a,ap,b,bp)=>p.wires.push({id:'w'+p.wires.length,from:{componentId:a,pinId:ap},to:{componentId:b,pinId:bp},color:'#35b65d'});
const frame=(...entries)=>entries.map(([pin,high,configured=true])=>({pin,high,configured}));
const near=(actual,expected,tolerance=.001)=>assert.ok(Math.abs(actual-expected)<tolerance,actual+' vs '+expected);
const branch=(p,pin,id,ohms)=>{
 p.parts.push(part('r'+id,'resistor',ohms),part('l'+id,'led'));
 connect(p,'uno',pin,'r'+id,'a');connect(p,'r'+id,'b','l'+id,'anode');connect(p,'l'+id,'cathode','uno','gnd');
};

test('independent D6 and A0 LED branches switch together without modifying the project',()=>{
 const p=project();branch(p,'d6','1',330);branch(p,'a0','2',470);
 const before=structuredClone(p);
 assert.ok(validProject(p));
 const a=analyzeGpioOutputs(p,frame([6,true],[14,false],[13,true]));
 assert.ok(a.ok,a.reason);assert.equal(a.leds.l1.lit,true);assert.equal(a.leds.l2.lit,false);
 near(a.pins[6].milliAmps,a.leds.l1.currentMilliAmps);near(a.pins[14].milliAmps,0);
 assert.equal(a.pins[13],undefined);
 const b=analyzeGpioOutputs(p,frame([6,false],[14,true]));
 assert.ok(b.ok,b.reason);assert.equal(b.leds.l1.lit,false);assert.equal(b.leds.l2.lit,true);
 near(b.pins[14].milliAmps,b.leds.l2.currentMilliAmps);assert.deepEqual(p,before);
});

test('HIGH-to-LOW resistor load uses both output impedances and signed currents without external GND',()=>{
 const p=project();p.parts.push(part('r','resistor',450));
 connect(p,'uno','d6','r','a');connect(p,'r','b','uno','a0');
 const a=analyzeGpioOutputs(p,frame([6,true],[14,false]));
 assert.ok(a.ok,a.reason);near(a.pins[6].milliAmps,10);near(a.pins[14].milliAmps,-10);
 const b=analyzeGpioOutputs(p,frame([6,false],[14,true]));
 assert.ok(b.ok,b.reason);near(b.pins[6].milliAmps,-10);near(b.pins[14].milliAmps,10);
});

test('equal-level outputs on one net share current, opposite outputs reject direct contention',()=>{
 const p=project();p.parts.push(part('r','resistor',1000));
 connect(p,'uno','d6','r','a');connect(p,'uno','a0','r','a');connect(p,'r','b','uno','gnd');
 const a=analyzeGpioOutputs(p,frame([6,true],[14,true]));
 assert.ok(a.ok,a.reason);near(a.pins[6].milliAmps,5000/1012.5/2);near(a.pins[14].milliAmps,a.pins[6].milliAmps);
 const b=analyzeGpioOutputs(p,frame([6,true],[14,false]));
 assert.equal(b.ok,false);assert.match(b.reason,/Opposing/);assert.deepEqual(b.pins,{});assert.deepEqual(b.leds,{});
});

test('breadboard and ideal switch continuity detects HIGH short before solving',()=>{
 const p=project();p.parts.push(part('bb','breadboard'),{...part('s','switch'),closed:true});
 connect(p,'uno','d6','bb','hole-a-1');connect(p,'bb','hole-b-1','s','a');connect(p,'s','b','uno','gnd');
 const a=analyzeGpioOutputs(p,frame([6,true]));
 assert.equal(a.ok,false);assert.match(a.reason,/shorted to GND/);
 p.parts.find(x=>x.id==='s').closed=false;
 const b=analyzeGpioOutputs(p,frame([6,true]));assert.ok(b.ok,b.reason);near(b.pins[6].milliAmps,0);
});

test('resistive source/sink overload is reported independently and preserves signed current',()=>{
 const p=project();p.parts.push(part('r','resistor',50));
 connect(p,'uno','d6','r','a');connect(p,'r','b','uno','a0');
 const a=analyzeGpioOutputs(p,frame([6,true],[14,false]));
 assert.ok(a.ok,a.reason);near(a.pins[6].milliAmps,50);near(a.pins[14].milliAmps,-50);
 assert.ok(a.warnings.some(w=>w.includes('D6')&&w.includes('20mA')));
 assert.ok(a.warnings.some(w=>w.includes('A0')&&w.includes('20mA')));
});

test('invalid frames, external supply and missing return fail without readings; unconfigured is open',()=>{
 const p=project();branch(p,'d6','1',330);
 for(const f of [frame([6,true],[6,false]),frame([20,true])]){
  const a=analyzeGpioOutputs(p,f);assert.equal(a.ok,false);assert.deepEqual(a.pins,{});assert.deepEqual(a.leds,{});
 }
 for(const f of [[],frame([6,true,false])]){
  const a=analyzeGpioOutputs(p,f);assert.ok(a.ok,a.reason);assert.deepEqual(a.pins,{});
  assert.equal(a.leds.l1.lit,false);near(a.highImpedance[6].volts,0);
 }
 p.parts.push(part('battery','battery',9));assert.match(analyzeGpioOutputs(p,frame([6,true])).reason,/Independent batteries/);p.parts.pop();
 p.wires.pop();assert.match(analyzeGpioOutputs(p,frame([6,true])).reason,/GND return/);
});

test('D13 single-output results agree with legacy model and synthetic IDs do not collide',()=>{
 const p=project();branch(p,'d13','1',330);
 p.parts.find(x=>x.id==='r1').id='__uno_rail';p.wires[0].to.componentId='__uno_rail';p.wires[1].from.componentId='__uno_rail';
 for(const high of [true,false]){
  const legacy=analyzeGpioD13(p,high),joint=analyzeGpioOutputs(p,frame([13,high]));
  assert.ok(legacy.ok,legacy.reason);assert.ok(joint.ok,joint.reason);
  near(joint.pins[13].milliAmps,legacy.driverMilliAmps);assert.deepEqual(joint.leds.l1,legacy.leds.l1);
 }
});

test('workbench adapter follows one-time setup and independent LED output snapshots',async()=>{
 const {analyzeUnoGpioPreview}=await import('../.test-dist/core/gpio-preview.js');
 const {compileUnoPreview,sampleUnoPreview}=await import('../.test-dist/core/uno-preview.js');
 const p=project();branch(p,'d6','1',330);branch(p,'a0','2',470);
 const code='void setup(){pinMode(6,OUTPUT);digitalWrite(6,HIGH);delay(5);pinMode(A0,OUTPUT);}'+
 'void loop(){digitalWrite(6,HIGH);digitalWrite(A0,LOW);delay(10);digitalWrite(6,LOW);digitalWrite(A0,HIGH);delay(10);}';
 const compiled=compileUnoPreview(code);assert.ok(compiled.ok,compiled.reason);
 const before=structuredClone(p);
 const at=ms=>analyzeUnoGpioPreview(p,sampleUnoPreview(compiled,ms));
 const unconfigured=at(0);assert.ok(unconfigured.ok,unconfigured.reason);assert.match(unconfigured.reason,/高阻态/);
 assert.equal(unconfigured.leds.l1.lit,true);assert.equal(unconfigured.leds.l2.lit,false);
 assert.equal(unconfigured.pins[14],undefined);near(unconfigured.highImpedance[14].volts,0);
 near(unconfigured.pins[6].milliAmps,unconfigured.leds.l1.currentMilliAmps);
 const a=at(5);assert.ok(a.ok,a.reason);assert.equal(a.leds.l1.lit,true);assert.equal(a.leds.l2.lit,false);
 const b=at(15);assert.ok(b.ok,b.reason);assert.equal(b.leds.l1.lit,false);assert.equal(b.leds.l2.lit,true);
 assert.deepEqual(at(25),a);assert.deepEqual(p,before);
});

test('workbench adapter keeps legacy D13 and exposes signed joint currents and explicit conflicts',async()=>{
 const {analyzeUnoGpioPreview}=await import('../.test-dist/core/gpio-preview.js');
 const p=project();branch(p,'d13','1',330);
 const legacy=analyzeGpioD13(p,true);
 const snapshot={d13Configured:true,high:true,gpio:frame([13,true])};
 const a=analyzeUnoGpioPreview(p,snapshot);
 assert.ok(a.ok,a.reason);assert.equal(a.pins[13].milliAmps,legacy.driverMilliAmps);assert.deepEqual(a.leds,legacy.leds);
 const open=analyzeUnoGpioPreview(p,{...snapshot,d13Configured:false,high:false,gpio:frame([13,false,false])});
 assert.ok(open.ok,open.reason);assert.deepEqual(open.pins,{});near(open.highImpedance[13].volts,0);assert.equal(open.leds.l1.lit,false);
 assert.equal(analyzeUnoGpioPreview(project(),{...snapshot,d13Configured:false,high:false,gpio:[]}),null);
 const q=project();q.parts.push(part('r','resistor',50));connect(q,'uno','d6','r','a');connect(q,'r','b','uno','a0');
 const joint={d13Configured:false,high:false,gpio:frame([6,true],[14,false])};
 const b=analyzeUnoGpioPreview(q,joint);
 assert.ok(b.ok,b.reason);near(b.pins[6].milliAmps,50);near(b.pins[14].milliAmps,-50);assert.ok(b.warnings.some(w=>w.includes('A0')&&w.includes('20mA')));
 connect(q,'uno','d6','uno','a0');
 const conflict=analyzeUnoGpioPreview(q,joint);assert.equal(conflict.ok,false);assert.match(conflict.reason,/输出冲突/);assert.deepEqual(conflict.pins,{});assert.deepEqual(conflict.leds,{});
});


test('5V-only resistor load uses the shared rail and leaves GPIO readings empty',()=>{
 const p=project();p.parts.push(part('r','resistor',1000));
 connect(p,'uno','v5','r','a');connect(p,'r','b','uno','gnd');
 const before=structuredClone(p),a=analyzeGpioOutputs(p,[]);
 assert.ok(a.ok,a.reason);assert.deepEqual(a.pins,{});
 near(a.power5V.milliAmps,5000/1000.1);near(a.power5V.volts,5*1000/1000.1);
 assert.deepEqual(p,before);
});

test('5V and GPIO sink share one DC solution without a separate wired GND',()=>{
 const p=project();p.parts.push(part('r','resistor',474.9));
 connect(p,'uno','v5','r','a');connect(p,'r','b','uno','d6');
 const a=analyzeGpioOutputs(p,frame([6,false]));
 assert.ok(a.ok,a.reason);near(a.power5V.milliAmps,10);near(a.pins[6].milliAmps,-10);near(a.power5V.volts,4.999);
 const b=analyzeGpioOutputs(p,frame([6,true]));
 assert.ok(b.ok,b.reason);near(b.power5V.milliAmps,0);near(b.pins[6].milliAmps,0);
 const c=analyzeGpioOutputs(p,frame([6,false,false]));assert.ok(c.ok,c.reason);
 near(c.power5V.milliAmps,0);near(c.highImpedance[6].volts,5);assert.deepEqual(c.pins,{});
});

test('5V direct short via breadboard or LOW output is rejected without stale measurements',()=>{
 const p=project();p.parts.push(part('bb','breadboard'));
 connect(p,'uno','v5','bb','hole-a-1');connect(p,'uno','gnd','bb','hole-b-1');
 let a=analyzeGpioOutputs(p,[]);assert.equal(a.ok,false);assert.match(a.reason,/5V is directly shorted to GND/);assert.equal(a.power5V,undefined);
 p.wires.pop();a=analyzeGpioOutputs(p,[]);assert.equal(a.ok,false);assert.match(a.reason,/return/);
 connect(p,'uno','d6','bb','hole-b-1');a=analyzeGpioOutputs(p,frame([6,false]));
 assert.equal(a.ok,false);assert.match(a.reason,/LOW is directly shorted to 5V/);assert.deepEqual(a.pins,{});assert.deepEqual(a.leds,{});
 a=analyzeGpioOutputs(p,frame([6,true]));assert.ok(a.ok,a.reason);near(a.power5V.milliAmps,0);
});

test('5V-only preview with Serial setup lights the LED independently of loop time',async()=>{
 const {analyzeUnoGpioPreview}=await import('../.test-dist/core/gpio-preview.js');
 const {compileUnoPreview,sampleUnoPreview}=await import('../.test-dist/core/uno-preview.js');
 const p=project();branch(p,'v5','1',330);
 const code=compileUnoPreview('void setup(){Serial.begin(9600);}void loop(){delay(10);}');
 assert.ok(code.ok,code.reason);
 const a=analyzeUnoGpioPreview(p,sampleUnoPreview(code,0)),b=analyzeUnoGpioPreview(p,sampleUnoPreview(code,20));
 assert.ok(a.ok,a.reason);assert.equal(a.leds.l1.lit,true);near(a.power5V.milliAmps,a.leds.l1.currentMilliAmps);
 assert.deepEqual(a,b);assert.deepEqual(a.pins,{});
});


test('high-Z pins preserve independent floating, grounded and externally driven nodes',()=>{
 const p=project();p.parts.push(part('r','resistor',1000),part('floating','resistor',330));
 connect(p,'uno','v5','r','a');connect(p,'r','b','uno','d6');
 connect(p,'uno','a0','uno','gnd');connect(p,'uno','d7','floating','a');
 connect(p,'uno','d8','floating','b');
 const before=structuredClone(p),a=analyzeGpioOutputs(p,[]);
 assert.ok(a.ok,a.reason);assert.deepEqual(a.pins,{});near(a.highImpedance[6].volts,5);near(a.highImpedance[14].volts,0);
 assert.equal(a.highImpedance[7].volts,null);assert.equal(a.highImpedance[8].volts,null);
 near(a.power5V.milliAmps,0);assert.deepEqual(p,before);
 const b=analyzeGpioOutputs(p,frame([6,false]));
 assert.ok(b.ok,b.reason);near(b.pins[6].milliAmps,-5000/1025.1);assert.equal(b.highImpedance[6],undefined);
 assert.equal(b.highImpedance[7].volts,null);
 assert.deepEqual(analyzeGpioOutputs(p,[]),a);
});

test('two wires on a high-Z pin keep their net union without creating a driver',()=>{
 const p=project();p.parts.push(part('r','resistor',450));
 connect(p,'uno','d6','uno','d7');connect(p,'uno','d7','r','a');connect(p,'r','b','uno','a0');
 const a=analyzeGpioOutputs(p,frame([6,true],[14,false]));
 assert.ok(a.ok,a.reason);near(a.pins[6].milliAmps,10);near(a.pins[14].milliAmps,-10);
 near(a.highImpedance[7].volts,4.75);assert.equal(a.pins[7],undefined);
 const b=analyzeGpioOutputs(p,frame([6,true],[7,false],[14,false]));
 assert.equal(b.ok,false);assert.match(b.reason,/Opposing/);assert.equal(b.highImpedance,undefined);
});


test('explicit INPUT is electrically open and never routed to the legacy D13 driver',async()=>{
 const {compileUnoPreview,sampleUnoPreview}=await import('../.test-dist/core/uno-preview.js');
 const {analyzeUnoGpioPreview}=await import('../.test-dist/core/gpio-preview.js');
 const p=project();branch(p,'d13','1',330);
 const before=structuredClone(p);
 const r=compileUnoPreview('void setup(){delay(5);pinMode(13,INPUT);}void loop(){delay(10);}');
 assert.ok(r.ok,r.reason);
 for(const ms of [0,5,15]){
  const a=analyzeUnoGpioPreview(p,sampleUnoPreview(r,ms));
  assert.ok(a.ok,a.reason);assert.equal(a.pins[13],undefined);
  near(a.highImpedance[13].volts,0);assert.equal(a.leds.l1.lit,false);
 }
 assert.deepEqual(p,before);
 const q=project();q.parts.push(part('r','resistor',450));
 connect(q,'uno','d6','r','a');connect(q,'r','b','uno','a0');
 const a=analyzeGpioOutputs(q,[{pin:6,configured:true,high:true},{pin:14,configured:true,high:false,mode:'INPUT'}]);
 assert.ok(a.ok,a.reason);near(a.pins[6].milliAmps,0);near(a.highImpedance[14].volts,5);
 assert.equal(a.pins[14],undefined);
 assert.equal(analyzeGpioOutputs(q,[{pin:14,configured:true,high:true,mode:'INPUT'}]).ok,false);
});

test('wired INPUT_PULLUP is a weak source, not an OUTPUT or ideal high-Z',()=>{
 const p=project();p.parts.push(part('r','resistor',10000));
 connect(p,'uno','d6','r','a');connect(p,'r','b','uno','gnd');
 const before=structuredClone(p),pull={pin:6,configured:true,high:false,mode:'INPUT_PULLUP'};
 const a=analyzeGpioOutputs(p,[pull]);assert.ok(a.ok,a.reason);
 near(a.pullUps[6].volts,5*10000/(10000+UNO_PULLUP_OHMS));
 near(a.pullUps[6].milliAmps,5000/(10000+UNO_PULLUP_OHMS));
 assert.deepEqual(a.pins,{});assert.equal(a.highImpedance,undefined);
 const b=analyzeGpioOutputs(p,[]);assert.ok(b.ok,b.reason);near(b.highImpedance[6].volts,0);
 assert.equal(b.pullUps,undefined);assert.deepEqual(p,before);
 const invalid=analyzeGpioOutputs(p,[{...pull,high:true}]);assert.equal(invalid.ok,false);
 assert.equal(invalid.pullUps,undefined);
});

test('pull-up to ground or LOW output is a valid weak-current path, not a hard short',()=>{
 const p=project(),pull={pin:13,configured:true,high:false,mode:'INPUT_PULLUP'};
 connect(p,'uno','d13','uno','gnd');
 const a=analyzeGpioOutputs(p,[pull]);assert.ok(a.ok,a.reason);
 near(a.pullUps[13].volts,0);near(a.pullUps[13].milliAmps,5000/UNO_PULLUP_OHMS);
 p.wires=[];connect(p,'uno','d13','uno','d6');
 const b=analyzeGpioOutputs(p,[pull,...frame([6,false])]);assert.ok(b.ok,b.reason);
 near(b.pullUps[13].volts,5*25/(UNO_PULLUP_OHMS+25));
 near(b.pins[6].milliAmps,-5000/(UNO_PULLUP_OHMS+25));
 const c=analyzeGpioOutputs(p,[pull,...frame([6,true])]);assert.ok(c.ok,c.reason);
 near(c.pullUps[13].volts,5);near(c.pullUps[13].milliAmps,0);
});

test('pull-up adapter switches from floating to referenced voltage at setup event',async()=>{
 const {compileUnoPreview,sampleUnoPreview}=await import('../.test-dist/core/uno-preview.js');
 const {analyzeUnoGpioPreview}=await import('../.test-dist/core/gpio-preview.js');
 const p=project();p.parts.push(part('r','resistor',10000));
 connect(p,'uno','d13','r','a');connect(p,'r','b','uno','a0');
 const r=compileUnoPreview('void setup(){delay(5);pinMode(13,INPUT_PULLUP);}void loop(){delay(10);}');
 assert.ok(r.ok,r.reason);
 const a=analyzeUnoGpioPreview(p,sampleUnoPreview(r,0));assert.ok(a.ok,a.reason);
 assert.equal(a.highImpedance[13].volts,null);
 const b=analyzeUnoGpioPreview(p,sampleUnoPreview(r,5));assert.ok(b.ok,b.reason);
 near(b.pullUps[13].volts,5);near(b.pullUps[13].milliAmps,0);
 near(b.highImpedance[14].volts,5);assert.deepEqual(b.pins,{});
 assert.deepEqual(analyzeUnoGpioPreview(p,sampleUnoPreview(r,0)),a);
});

test('configured input bands use real shared-net voltages and leave unconfigured pins unclassified',()=>{
 const p=project();p.parts.push(part('r','resistor',450),part('float','resistor',1000));
 connect(p,'uno','d6','r','a');connect(p,'r','b','uno','gnd');
 connect(p,'uno','d6','uno','a0');connect(p,'uno','d7','float','a');
 connect(p,'uno','d8','float','b');
 const input=pin=>({pin,configured:true,high:false,mode:'INPUT'});
 const before=structuredClone(p);
 for(const high of [true,false]){
  const a=analyzeGpioOutputs(p,[...frame([6,high]),input(14),input(7)]);
  assert.ok(a.ok,a.reason);assert.equal(a.inputLevels[14],high?'HIGH':'LOW');
  assert.equal(a.inputLevels[7],'FLOATING');assert.equal(a.inputLevels[8],undefined);
  assert.equal(a.inputLevels[6],undefined);assert.equal(a.pins[14],undefined);
  assert.equal(a.highImpedance[7].volts,null);
 }
 assert.deepEqual(p,before);
});

test('pull-up divider yields LOW, indeterminate and HIGH; invalid snapshot exposes no stale input',()=>{
 const p=project();p.parts.push(part('r','resistor',10000));
 connect(p,'uno','d13','r','a');connect(p,'r','b','uno','gnd');
 const pull={pin:13,configured:true,high:false,mode:'INPUT_PULLUP'};
 for(const [value,volts,level] of [[10000,1.25,'LOW'],[30000,2.5,'INDETERMINATE'],[90000,3.75,'HIGH']]){
  p.parts[1].value=value;
  const a=analyzeGpioOutputs(p,[pull]);assert.ok(a.ok,a.reason);
  near(a.pullUps[13].volts,volts);assert.equal(a.inputLevels[13],level);
 }
 assert.equal(analyzeGpioOutputs(p,[]).inputLevels,undefined);
 assert.equal(analyzeGpioOutputs(p,[{...pull,high:true}]).inputLevels,undefined);
});

test('serial digitalRead uses real input voltages at event time, not the cursor frame',async()=>{
 const {compileUnoPreview}=await import('../.test-dist/core/uno-preview.js');
 const {sampleUnoSerialWithInputs}=await import('../.test-dist/core/gpio-preview.js');
 const p=project();
 connect(p,'uno','d6','uno','a0');
 connect(p,'uno','d7','uno','gnd');
 const before=structuredClone(p);
 const r=compileUnoPreview('void setup(){pinMode(6,OUTPUT);pinMode(A0,INPUT);pinMode(7,INPUT_PULLUP);pinMode(8,INPUT);Serial.begin(9600);}void loop(){digitalWrite(6,HIGH);Serial.println(digitalRead(A0));delay(10);digitalWrite(6,LOW);Serial.println(digitalRead(A0));Serial.println(digitalRead(7));Serial.println(digitalRead(8));delay(10);}');
 assert.ok(r.ok,r.reason);
 assert.deepEqual(sampleUnoSerialWithInputs(p,r,10).lines.map(l=>l.text),['1','0','0','[UNWIRED]']);
 assert.deepEqual(sampleUnoSerialWithInputs(p,r,0).lines.map(l=>l.text),['1']);
 assert.deepEqual(sampleUnoSerialWithInputs(p,r,20).lines.map(l=>l.text),['1','0','0','[UNWIRED]','1']);
 assert.deepEqual(p,before);
});

test('independent pull-up switch controls a real LED through a fixed input branch',async()=>{
 const {compileUnoCircuitPreview,analyzeUnoGpioPreview}=await import('../.test-dist/core/gpio-preview.js');
 const {sampleUnoPreview}=await import('../.test-dist/core/uno-preview.js');
 const p=project();p.parts.push({...part('sw','switch'),closed:false});branch(p,'d6','1',330);
 connect(p,'uno','a0','sw','a');connect(p,'sw','b','uno','gnd');
 p.code='void setup(){pinMode(A0,INPUT_PULLUP);pinMode(6,OUTPUT);}void loop(){if(digitalRead(A0)==LOW){digitalWrite(6,HIGH);}else{digitalWrite(6,LOW);}delay(10);}';
 for(const closed of [false,true]){
  p.parts.find(x=>x.id==='sw').closed=closed;
  const before=structuredClone(p),r=compileUnoCircuitPreview(p);
  assert.ok(r.ok,r.reason);assert.equal(r.inputBranch.inputHigh,!closed);
  for(const time of [0,9,10,100]){
   const f=sampleUnoPreview(r,time),a=analyzeUnoGpioPreview(p,f);
   assert.ok(a.ok,a.reason);assert.equal(a.inputLevels[14],closed?'LOW':'HIGH');
   assert.equal(a.leds.l1.lit,closed);
  }
  assert.deepEqual(p,before);
 }
});
test('branch refuses feedback and unresolved input instead of inventing an output timeline',async()=>{
 const {compileUnoCircuitPreview}=await import('../.test-dist/core/gpio-preview.js');
 const p=project();
 p.code='void setup(){pinMode(A0,INPUT);pinMode(6,OUTPUT);}void loop(){if(digitalRead(A0)==HIGH){digitalWrite(6,LOW);}else{digitalWrite(6,HIGH);}delay(10);}';
 assert.equal(compileUnoCircuitPreview(p).ok,false);
 connect(p,'uno','a0','uno','d6');
 assert.equal(compileUnoCircuitPreview(p).ok,false);
});

test('switch preview recompiles at the retained cursor and can recover from a feedback failure',async()=>{
 const {refreshUnoSwitchPreview,analyzeUnoGpioPreview}=await import('../.test-dist/core/gpio-preview.js');
 const {sampleUnoPreview}=await import('../.test-dist/core/uno-preview.js');
 const p=project();p.parts.push({...part('sw','switch'),closed:false});branch(p,'d6','1',330);
 connect(p,'uno','a0','sw','a');connect(p,'sw','b','uno','d6');
 p.code='void setup(){pinMode(A0,INPUT_PULLUP);pinMode(6,OUTPUT);}void loop(){if(digitalRead(A0)==LOW){digitalWrite(6,HIGH);}else{digitalWrite(6,LOW);}delay(10);}';
 const open=structuredClone(p),first=refreshUnoSwitchPreview(p,37);
 assert.ok(first.preview.ok,first.preview.reason);assert.equal(first.timeMs,37);
 assert.equal(first.preview.inputBranch.inputHigh,true);
 assert.equal(analyzeUnoGpioPreview(p,sampleUnoPreview(first.preview,37)).leds.l1.lit,false);
 assert.deepEqual(p,open);
 p.parts.find(x=>x.id==='sw').closed=true;
 const closed=structuredClone(p),failed=refreshUnoSwitchPreview(p,first.timeMs);
 assert.equal(failed.preview.ok,false);assert.equal(failed.timeMs,37);assert.deepEqual(p,closed);
 const recovered=refreshUnoSwitchPreview(open,failed.timeMs);
 assert.deepEqual(recovered,first);assert.equal(refreshUnoSwitchPreview(open,999999).timeMs,5000);
});

test('momentary button input uses runtime-only normally-open contacts, including branch refresh',async()=>{
 const {buildNetlist}=await import('../.test-dist/core/netlist.js');
 const {refreshUnoSwitchPreview,analyzeUnoGpioPreview}=await import('../.test-dist/core/gpio-preview.js');
 const {sampleUnoPreview}=await import('../.test-dist/core/uno-preview.js');
 const p=project();p.parts.push({...part('pb','pushbutton'),closed:true});branch(p,'d6','1',330);
 connect(p,'uno','a0','pb','a');connect(p,'pb','b','uno','gnd');
 p.code='void setup(){pinMode(A0,INPUT_PULLUP);pinMode(6,OUTPUT);}void loop(){if(digitalRead(A0)==LOW){digitalWrite(6,HIGH);}else{digitalWrite(6,LOW);}delay(10);}';
 const before=structuredClone(p),pressed=new Set(['pb']);
 const a={componentId:'pb',pinId:'a'},b={componentId:'pb',pinId:'b'};
 const open=buildNetlist(p),closed=buildNetlist(p,pressed);
 assert.notEqual(open.netOf(a),open.netOf(b));assert.equal(closed.netOf(a),closed.netOf(b));
 for(const [state,expected] of [[undefined,false],[pressed,true],[new Set(),false]]){
  const r=refreshUnoSwitchPreview(p,37,state);
  assert.ok(r.preview.ok,r.preview.reason);assert.equal(r.timeMs,37);
  assert.equal(r.preview.inputBranch.inputHigh,!expected);
  const solved=analyzeUnoGpioPreview(p,sampleUnoPreview(r.preview,37),state);
  assert.ok(solved.ok,solved.reason);assert.equal(solved.leds.l1.lit,expected);
  assert.equal(solved.inputLevels[14],expected?'LOW':'HIGH');
 }
 assert.deepEqual(p,before);assert.deepEqual([...pressed],['pb']);
});

test('momentary button closure participates in actual GPIO short detection and releases cleanly',()=>{
 const p=project();p.parts.push(part('pb','pushbutton'));
 connect(p,'uno','d6','pb','a');connect(p,'pb','b','uno','gnd');
 const before=structuredClone(p);
 const open=analyzeGpioOutputs(p,frame([6,true]));assert.ok(open.ok,open.reason);near(open.pins[6].milliAmps,0);
 const closed=analyzeGpioOutputs(p,frame([6,true]),new Set(['pb']));
 assert.equal(closed.ok,false);assert.match(closed.reason,/shorted to GND/);
 assert.deepEqual(analyzeGpioOutputs(p,frame([6,true]),new Set(['missing'])),open);
 assert.deepEqual(p,before);
});

test('legacy D13 and battery DC use the same runtime momentary contact',async()=>{
 const {analyzeDC}=await import('../.test-dist/core/dc-analysis.js');
 const p=project();p.parts.push(part('pb','pushbutton'),part('r','resistor',330),part('l','led'));
 connect(p,'uno','d13','pb','a');connect(p,'pb','b','r','a');
 connect(p,'r','b','l','anode');connect(p,'l','cathode','uno','gnd');
 const pressed=new Set(['pb']);
 for(const state of [undefined,pressed,new Set()]){
  const result=analyzeGpioD13(p,true,state);
  assert.ok(result.ok,result.reason);assert.equal(result.leds.l.lit,state===pressed);
 }
 const battery={...p,parts:p.parts.map(x=>x.id==='uno'?part('uno','battery',5):x),
  wires:p.wires.map(w=>({...w,from:w.from.componentId==='uno'?{...w.from,pinId:'positive'}:w.from,
   to:w.to.componentId==='uno'?{...w.to,pinId:'negative'}:w.to}))};
 for(const state of [undefined,pressed,new Set()]){
  const result=analyzeDC(battery,{pressedButtons:state});
  assert.ok(result.ok,result.reason);assert.equal(result.leds.l.lit,state===pressed);
 }
});

test('four-pin tactile switch permanently joins pairs and uses secondary terminals in real GPIO solver',async()=>{
 const {buildNetlist}=await import('../.test-dist/core/netlist.js');
 const {validProject,pins}=await import('../.test-dist/model.js');
 const {refreshUnoSwitchPreview,analyzeUnoGpioPreview}=await import('../.test-dist/core/gpio-preview.js');
 const {sampleUnoPreview}=await import('../.test-dist/core/uno-preview.js');
 const p=project();p.parts.push({...part('pb','pushbutton'),closed:true});branch(p,'d6','1',330);
 connect(p,'uno','a0','pb','a2');connect(p,'pb','b2','uno','gnd');
 p.code='void setup(){pinMode(A0,INPUT_PULLUP);pinMode(6,OUTPUT);}void loop(){if(digitalRead(A0)==LOW){digitalWrite(6,HIGH);}else{digitalWrite(6,LOW);}delay(10);}';
 const before=structuredClone(p);
 assert.equal(validProject(p),true);
 assert.deepEqual(pins.pushbutton.a,[0,65]);assert.deepEqual(pins.pushbutton.b,[110,65]);
 const key=pinId=>({componentId:'pb',pinId});
 for(const pressed of [new Set(),new Set(['pb']),new Set()]){
  const active=pressed.has('pb'),g=buildNetlist(p,pressed);
  assert.equal(g.netOf(key('a')),g.netOf(key('a2')));
  assert.equal(g.netOf(key('b')),g.netOf(key('b2')));
  assert.equal(g.netOf(key('a'))===g.netOf(key('b')),active);
  const r=refreshUnoSwitchPreview(p,37,pressed);
  assert.ok(r.preview.ok,r.preview.reason);
  const a=analyzeUnoGpioPreview(p,sampleUnoPreview(r.preview,37),pressed);
  assert.ok(a.ok,a.reason);assert.equal(a.leds.l1.lit,active);
  assert.equal(a.inputLevels[14],active?'LOW':'HIGH');
 }
 const invalid=structuredClone(p);invalid.wires.find(w=>w.to.componentId==='pb').to.pinId='a3';
 assert.equal(validProject(invalid),false);assert.deepEqual(p,before);
});
test('four-pin permanent pairs can bypass a button or short a GPIO even when released',()=>{
 const p=project();p.parts.push(part('pb','pushbutton'));
 connect(p,'uno','d6','pb','a');connect(p,'pb','a2','uno','gnd');
 const open=analyzeGpioOutputs(p,frame([6,true]));
 assert.equal(open.ok,false);assert.match(open.reason,/shorted to GND/);
});

test('ideal Uno ADC quantizes raw voltage, with explicit floating and invalid values',async()=>{
 const {sampleUnoAdc}=await import('../.test-dist/core/uno-adc.js');
 for(const [v,n] of [[0,0],[5/1024,1],[2.5,512],[5-1e-8,1023],[5,1023],[null,'FLOATING'],[NaN,'INVALID'],[Infinity,'INVALID'],[-0.1,'INVALID'],[5.1,'INVALID']])assert.equal(sampleUnoAdc(v),n);
});
test('potentiometer ADC and serial use actual DC divider, default high-Z, and event-time output state',async()=>{
 const {compileUnoCircuitPreview,sampleUnoSerialWithInputs,analyzeUnoGpioPreview}=await import('../.test-dist/core/gpio-preview.js');
 const {sampleUnoPreview}=await import('../.test-dist/core/uno-preview.js');
 const p=project();p.parts.push({...part('pot','potentiometer',10000),wiperPercent:50});
 connect(p,'uno','v5','pot','a');connect(p,'pot','b','uno','gnd');connect(p,'pot','wiper','uno','a0');
 connect(p,'uno','d6','uno','a1');connect(p,'uno','a3','uno','gnd');
 p.code='void setup(){Serial.begin(9600);pinMode(6,OUTPUT);}void loop(){digitalWrite(6,HIGH);Serial.println(analogRead(A0));Serial.println(analogRead(A1));Serial.println(analogRead(A2));Serial.println(analogRead(A3));delay(10);digitalWrite(6,LOW);Serial.println(analogRead(A1));delay(10);}';
 const before=structuredClone(p),r=compileUnoCircuitPreview(p);
 assert.ok(r.ok,r.reason);
 const a=analyzeUnoGpioPreview(p,sampleUnoPreview(r,0));
 assert.ok(a.ok,a.reason);assert.equal(a.adc[14],511);assert.equal(a.adc[15],1023);assert.equal(a.adc[17],0);assert.equal(a.adc[16],undefined);
 assert.deepEqual(sampleUnoSerialWithInputs(p,r,10).lines.map(l=>l.text),['511','1023','[UNWIRED]','0','0']);
 for(const [position,expected] of [[0,1023],[100,0]]){
  const snapshot={...p,parts:p.parts.map(x=>x.id==='pot'?{...x,wiperPercent:position}:x)};
  assert.equal(sampleUnoSerialWithInputs(snapshot,r,0).lines[0].text,String(expected));
 }
 assert.deepEqual(p,before);
});

test('ADC local retains actual wired input at capture rather than later serial output',async()=>{
 const {compileUnoCircuitPreview,sampleUnoSerialWithInputs}=await import('../.test-dist/core/gpio-preview.js');
 const p=project();connect(p,'uno','d6','uno','a0');
 p.code='void setup(){pinMode(6,OUTPUT);Serial.begin(9600);}void loop(){digitalWrite(6,HIGH);int value=analogRead(A0);delay(5);digitalWrite(6,LOW);Serial.println(value / 4);Serial.println(analogRead(A0));delay(5);}';
 const before=structuredClone(p),r=compileUnoCircuitPreview(p);
 assert.ok(r.ok,r.reason);
 assert.deepEqual(sampleUnoSerialWithInputs(p,r,15).lines.map(l=>l.text),['255','0','255','0']);
 assert.deepEqual(p,before);
});

test('literal PWM phase drives actual wired LED through joint DC solver without changing the project',async()=>{
 const {compileUnoCircuitPreview,analyzeUnoGpioPreview}=await import('../.test-dist/core/gpio-preview.js');
 const {sampleUnoPreview}=await import('../.test-dist/core/uno-preview.js');
 const p={...blankProject(),parts:[{id:'uno',kind:'arduino',x:0,y:0,rotation:0},{id:'r',kind:'resistor',x:0,y:0,rotation:0,value:330},{id:'l',kind:'led',x:0,y:0,rotation:0}],wires:[
 {id:'w1',from:{componentId:'uno',pinId:'d9'},to:{componentId:'r',pinId:'a'},color:'#35b65d'},
 {id:'w2',from:{componentId:'r',pinId:'b'},to:{componentId:'l',pinId:'anode'},color:'#35b65d'},
 {id:'w3',from:{componentId:'l',pinId:'cathode'},to:{componentId:'uno',pinId:'gnd'},color:'#35b65d'}],
 code:'void setup(){pinMode(9,OUTPUT);}void loop(){analogWrite(9,128);delay(10);}'};
 assert.ok(validProject(p));const saved=JSON.stringify(p);
 const r=compileUnoCircuitPreview(p);assert.ok(r.ok,r.reason);
 for(const [t,lit] of [[0,true],[1,false],[2,true]]){
  const a=analyzeUnoGpioPreview(p,sampleUnoPreview(r,t));assert.ok(a?.ok,a?.reason);
  assert.equal(a.leds.l.lit,lit);assert.equal(a.pins[9].high,lit);
 }
 assert.equal(JSON.stringify(p),saved);
});

test('PWM joint timer phase weights retain correlations and exact model duty counts',async()=>{
 const {unoPwmPhaseWeights}=await import('../.test-dist/core/uno-pwm.js');
 for(const pin of [3,5,6,9,10,11])for(const duty of [0,1,64,128,254,255]){
  const r=unoPwmPhaseWeights([{pin,duty}]);
  const expected=duty===0?0:duty===255?r.periodTicks:[5,6].includes(pin)?duty:2*duty-1;
  assert.equal(r.states.find(s=>s.highMask===1)?.ticks??0,expected);
 }
 const same=unoPwmPhaseWeights([{pin:9,duty:128},{pin:10,duty:128}]);
 assert.deepEqual(same.states,[{highMask:0,ticks:255},{highMask:3,ticks:255}]);
 const channels=[{pin:5,duty:1},{pin:6,duty:127},{pin:9,duty:1},{pin:10,duty:128}];
 const mixed=unoPwmPhaseWeights(channels),counts=new Map();
 for(let tick=0;tick<65280;tick++){
  let mask=0;
  channels.forEach(({pin,duty},i)=>{
   if(([5,6].includes(pin)?tick%256:Math.min(tick%510,510-tick%510))<duty)mask|=1<<i;
  });
  counts.set(mask,(counts.get(mask)??0)+1);
 }
 assert.equal(mixed.periodTicks,65280);
 assert.deepEqual(mixed.states,[...counts].sort((a,b)=>a[0]-b[0]).map(([highMask,ticks])=>({highMask,ticks})));
 assert.equal(unoPwmPhaseWeights([{pin:9,duty:128},{pin:9,duty:64}]),null);
});

test('PWM display average solves HIGH and LOW states but preserves instantaneous readings and design',async()=>{
 const {compileUnoCircuitPreview,analyzeUnoGpioDisplay,analyzeUnoGpioPreview,unoGpioGlowOpacity}=await import('../.test-dist/core/gpio-preview.js');
 const {sampleUnoPreview}=await import('../.test-dist/core/uno-preview.js');
 const p=project();branch(p,'d9','1',330);
 p.code='void setup(){pinMode(9,OUTPUT);}void loop(){analogWrite(9,128);delay(10);digitalWrite(9,LOW);delay(10);}';
 const before=structuredClone(p),r=compileUnoCircuitPreview(p);assert.ok(r.ok,r.reason);
 const hi=analyzeUnoGpioPreview(p,sampleUnoPreview(r,0)),lo=analyzeUnoGpioPreview(p,sampleUnoPreview(r,1));
 for(const t of [0,1,2]){
  const a=analyzeUnoGpioDisplay(p,sampleUnoPreview(r,t));assert.ok(a?.ok,a?.reason);
  assert.ok(a.pwmAverage?.ok);assert.equal(a.pwmAverage.states,2);
  near(a.pwmAverage.leds.l1.meanMilliAmps,(hi.leds.l1.currentMilliAmps+lo.leds.l1.currentMilliAmps)/2);
  assert.equal(a.leds.l1.lit,t!==1);assert.equal(unoGpioGlowOpacity(a,'l1'),'0.14');
 }
 const off=analyzeUnoGpioDisplay(p,sampleUnoPreview(r,10));assert.equal(off.pwmAverage,undefined);assert.equal(unoGpioGlowOpacity(off,'l1'),'0');
 assert.deepEqual(p,before);
});

test('PWM average refuses a phase-specific hard short and preserves same-timer correlation',async()=>{
 const {compileUnoCircuitPreview,analyzeUnoGpioDisplay,unoGpioGlowOpacity}=await import('../.test-dist/core/gpio-preview.js');
 const {sampleUnoPreview}=await import('../.test-dist/core/uno-preview.js');
 const p=project();branch(p,'d9','1',330);connect(p,'uno','d9','uno','d10');
 const sketch=duty=>'void setup(){pinMode(9,OUTPUT);pinMode(10,OUTPUT);}void loop(){analogWrite(9,128);analogWrite(10,'+duty+');delay(10);}';
 p.code=sketch(128);let r=compileUnoCircuitPreview(p);assert.ok(r.ok,r.reason);
 let a=analyzeUnoGpioDisplay(p,sampleUnoPreview(r,0));assert.ok(a.pwmAverage?.ok);assert.equal(a.pwmAverage.states,2);
 p.code=sketch(64);r=compileUnoCircuitPreview(p);assert.ok(r.ok,r.reason);
 a=analyzeUnoGpioDisplay(p,sampleUnoPreview(r,0));assert.ok(a.ok,a.reason);
 assert.equal(a.pwmAverage?.ok,false);assert.match(a.pwmAverage.reason,/相位/);assert.equal(unoGpioGlowOpacity(a,'l1'),'0');
});

test('ADC-controlled PWM uses solved potentiometer input, averaged LED current and immutable project',async()=>{
 const {compileUnoCircuitPreview,analyzeUnoGpioDisplay,unoGpioGlowOpacity,refreshUnoSwitchPreview}=await import('../.test-dist/core/gpio-preview.js');
 const {sampleUnoPreview}=await import('../.test-dist/core/uno-preview.js');
 const p=project();branch(p,'d9','1',330);
 p.parts.push({...part('pot','potentiometer',10000),wiperPercent:50});
 connect(p,'uno','v5','pot','a');connect(p,'pot','b','uno','gnd');connect(p,'pot','wiper','uno','a0');
 p.code='void setup(){pinMode(9,OUTPUT);Serial.begin(9600);}void loop(){int value=analogRead(A0);analogWrite(9,value/4);Serial.println(value);delay(10);}';
 const before=structuredClone(p),glows=[];
 for(const position of [100,50,0]){
  const runtime={...p,parts:p.parts.map(x=>x.id==='pot'?{...x,wiperPercent:position}:x)};
  const {preview:r,timeMs}=refreshUnoSwitchPreview(runtime,37);
  assert.ok(r.ok,r.reason);assert.equal(timeMs,37);
  assert.equal(r.adcPwm.duty,Math.trunc(r.adcPwm.adc/4));
  const a=analyzeUnoGpioDisplay(runtime,sampleUnoPreview(r,37));assert.ok(a?.ok,a?.reason);
  assert.ok(a.pwmAverage?.ok);glows.push(Number(unoGpioGlowOpacity(a,'l1')));
 }
 assert.equal(glows[0],0);assert.ok(glows[1]>0&&glows[1]<glows[2]);assert.equal(glows[2],.28);
 assert.deepEqual(p,before);
 const feedback={...p,wires:p.wires.filter(w=>w.from.componentId!=='pot'&&w.to.componentId!=='pot')};
 connect(feedback,'uno','d9','uno','a0');
 assert.equal(compileUnoCircuitPreview(feedback).ok,false);
});
