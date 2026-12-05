import test from 'node:test';
import assert from 'node:assert/strict';
import { demo } from '../.test-dist/model.js';
import { compileUnoPreview, sampleUnoPreview, sampleUnoSerial } from '../.test-dist/core/uno-preview.js';

test('default demo Blink compiles into deterministic 2000ms D13 waveform',()=>{
  const p=demo(),r=compileUnoPreview(p.code);
  assert.equal(r.ok,true,r.reason);
  assert.equal(r.periodMs,2000);
  assert.equal(r.events.length,2);
  for(const [ms,high] of [[0,true],[50,true],[999,true],[1000,false],[1999,false],
    [2000,true],[2999,true],[3000,false],[4000,true]]){
    assert.equal(sampleUnoPreview(r,ms).high,high,'at '+ms+'ms');
  }
});
test('built-in LED alias and user-defined integer pin constant resolve to D13',()=>{
  const variants=[
    'void setup(){pinMode(LED_BUILTIN,OUTPUT);} void loop(){digitalWrite(LED_BUILTIN,HIGH);delay(100);digitalWrite(LED_BUILTIN,LOW);delay(100);}',
    'const int ledPin = 13; void setup(){pinMode(ledPin,OUTPUT);} void loop(){digitalWrite(ledPin,HIGH);delay(100);digitalWrite(ledPin,LOW);delay(100);}',
    '#define LED_PIN 13\nvoid setup(){pinMode(LED_PIN,OUTPUT);} void loop(){digitalWrite(LED_PIN,HIGH);delay(100);digitalWrite(LED_PIN,LOW);delay(100);}'
  ];
  for(const text of variants){
    const r=compileUnoPreview(text);
    assert.equal(r.ok,true,r.reason);
    assert.equal(r.periodMs,200);
    assert.equal(sampleUnoPreview(r,150).high,false);
  }
});
test('comments are removed but not executed and cannot introduce forbidden statements',()=>{
  const source='/* Serial.begin(9600); */ void setup(){pinMode(13,OUTPUT);}'+
    'void loop(){// comment\n digitalWrite(13,HIGH);delay(20);digitalWrite(13,LOW);delay(20);}';
  const r=compileUnoPreview(source);
  assert.equal(r.ok,true,r.reason);
  assert.equal(sampleUnoPreview(r,10).high,true);
  const invalid=compileUnoPreview(source+'/* unclosed');
  assert.equal(invalid.ok,false);
});
test('setup output configuration is mandatory and wrong pin/mode is rejected',()=>{
  for(const setup of ['', 'pinMode(12,OUTPUT);','pinMode(13,INPUT);',
    'digitalWrite(13,HIGH);pinMode(13,OUTPUT);']){
    const r=compileUnoPreview('void setup(){'+setup+'}void loop(){digitalWrite(13,HIGH);delay(100);}');
    assert.equal(r.ok,false,setup);
  }
});
test('no eval: rejects unsupported function calls and arbitrary embedded Javascript',()=>{
  for(const payload of ['Serial.begin(9600);','fetch(13);','globalThis.hacked=1;',
    'while(1){digitalWrite(13,HIGH);}','if(true) digitalWrite(13,HIGH);',
    'digitalWrite(12,HIGH);']){
    const code='void setup(){pinMode(13,OUTPUT);}void loop(){'+payload+'delay(100);}';
    assert.equal(compileUnoPreview(code).ok,false,payload);
  }
});
test('bounded parser rejects too-long sources, duplicate and nested functions',()=>{
  const cases=[
    'x'.repeat(12001),
    'void setup(){} void setup(){} void loop(){delay(1);}',
    'void setup(){pinMode(13,OUTPUT);} void loop(){if(1){delay(5);} delay(5);}',
    'void setup(){pinMode(13,OUTPUT);}void loop(){delay(100);',
    'void setup(){pinMode(13,OUTPUT);}void loop(){'+ 'delay(1);'.repeat(128)+'}'
  ];
  for(const s of cases)assert.equal(compileUnoPreview(s).ok,false);
});
test('timing: cannot create zero-period or excessive-delay infinite loops',()=>{
  const setup='void setup(){pinMode(13,OUTPUT);}void loop(){';
  for(const body of ['digitalWrite(13,HIGH);','delay(0);',
    'digitalWrite(13,HIGH);delay(0);','delay(60001);',
    'delay(60000);delay(60000);delay(1);',
    'delay(20);digitalWrite(13,HIGH);']){
    assert.equal(compileUnoPreview(setup+body+'}').ok,false,body);
  }
});
test('delay-before-write retains previous cycle state at early phase',()=>{
  const r=compileUnoPreview('void setup(){pinMode(13,OUTPUT);}'+
    'void loop(){delay(50);digitalWrite(13,HIGH);delay(50);digitalWrite(13,LOW);delay(50);}');
  assert.equal(r.ok,true,r.reason);
  assert.equal(sampleUnoPreview(r,0).high,false);
  assert.equal(sampleUnoPreview(r,75).high,true);
  assert.equal(sampleUnoPreview(r,110).high,false);
  assert.equal(sampleUnoPreview(r,155).high,false);
  assert.equal(sampleUnoPreview(r,210).high,true);
});
test('setup may establish an initial level before any loop writes',()=>{
  const r=compileUnoPreview('void setup(){pinMode(13,OUTPUT);digitalWrite(13,HIGH);}' +
    'void loop(){delay(200);}');
  assert.equal(r.ok,true,r.reason);
  assert.equal(sampleUnoPreview(r,0).high,true);
  assert.equal(sampleUnoPreview(r,450).high,true);
});
test('preview sample rejects non-finite/negative/over-limit timestamps',()=>{
  const r=compileUnoPreview(demo().code);
  for(const time of [-1,Infinity,NaN,3600001])assert.equal(sampleUnoPreview(r,time),null);
  assert.equal(sampleUnoPreview({ok:false,reason:'unsupported'},0),null);
});
test('duplicate aliases, invalid type and unsupported preprocessors fail closed',()=>{
  const base='void setup(){pinMode(13,OUTPUT);}void loop(){delay(20);}';
  for(const code of ['#define LED_BUILTIN 13\n'+base,
    '#include <Arduino.h>\n'+base,
    '#define LED 13\n#define LED 13\n'+base,
    'int x = 13; int x = 13;'+base
  ])assert.equal(compileUnoPreview(code).ok,false);
  assert.equal(compileUnoPreview(null).ok,false);
});

test('serial: standalone Arduino sketch displays bounded deterministic log by time',()=>{
 const code='void setup(){Serial.begin(9600);Serial.println("boot");}'+
   'void loop(){Serial.print("tick,");Serial.println(42);delay(500);}';
 const r=compileUnoPreview(code);
 assert.equal(r.ok,true,r.reason);
 assert.equal(r.d13Configured,false);
 assert.equal(r.serialBaud,9600);
 assert.equal(sampleUnoSerial(r,0).lines.length,2);
 assert.deepEqual(sampleUnoSerial(r,0).lines.map(x=>x.text),['boot','tick,42']);
 assert.deepEqual(sampleUnoSerial(r,499).lines.map(x=>x.text),['boot','tick,42']);
 assert.deepEqual(sampleUnoSerial(r,500).lines.map(x=>x.text),['boot','tick,42','tick,42']);
 assert.equal(sampleUnoSerial(r,1000).lines.at(-1).timeMs,1000);
 assert.equal(sampleUnoPreview(r,500).high,false);
});
test('serial: string literals preserve //, ;, comma and escaped quotation marks',()=>{
 const code=String.raw`void setup(){Serial.begin(115200);Serial.println("http://example.com/a;b,c");}void loop(){Serial.println("say \"hello\"");delay(100);}`;
 const result=compileUnoPreview(code);
 assert.equal(result.ok,true,result.reason);
 assert.deepEqual(sampleUnoSerial(result,0).lines.map(x=>x.text),
  ['http://example.com/a;b,c','say "hello"']);
});
test('serial: GPIO D13 and Serial can coexist without changing D13 events',()=>{
 const original=compileUnoPreview(demo().code);
 const sample=demo().code.replace('pinMode(13, OUTPUT);',
  'pinMode(13, OUTPUT); Serial.begin(9600); Serial.println("start");')
  .replace('digitalWrite(13, HIGH); delay(1000);',
    'digitalWrite(13, HIGH); Serial.println("HIGH"); delay(1000);');
 const next=compileUnoPreview(sample);
 assert.equal(next.ok,true,next.reason);
 assert.equal(next.periodMs,original.periodMs);
 assert.deepEqual(next.events,original.events);
 assert.equal(sampleUnoSerial(next,0).lines.at(-1).text,'HIGH');
 assert.equal(sampleUnoSerial(next,1000).lines.at(-1).text,'HIGH');
 assert.equal(sampleUnoPreview(next,1000).high,false);
});
test('serial: invalid baud, uninitialized serial, unsupported C++, and unsafe expressions reject',()=>{
 const bad=[
  'void setup(){Serial.println("no begin");}void loop(){delay(100);}',
  'void setup(){Serial.begin(0);}void loop(){Serial.println("bad");delay(100);}',
  'void setup(){Serial.begin(9600);}void loop(){Serial.println(analogRead(6));delay(100);}',
  'void setup(){Serial.begin(9600);}void loop(){Serial.println(document.cookie);delay(100);}',
  'void setup(){Serial.begin(9600);}void loop(){if(true){Serial.println("unsafe");}delay(100);}',
  'void setup(){Serial.begin(9600);}void loop(){Serial.println("x");}',
  'void setup(){Serial.begin(9600);}void loop(){while(1){};}'
 ];
 for(const source of bad){
  const result=compileUnoPreview(source);
  assert.equal(result.ok,false,source);
  assert.equal(sampleUnoSerial(result,0),null);
 }
});
test('serial: huge repeat count computes bounded tail, not millions of iterations',()=>{
 const r=compileUnoPreview(
 'void setup(){Serial.begin(9600);}void loop(){Serial.println("line");delay(1);}'
 );
 assert.equal(r.ok,true,r.reason);
 const snapshot=sampleUnoSerial(r,3600000);
 assert.equal(snapshot.truncated,true);
 assert.ok(snapshot.lines.length<=40);
 assert.equal(snapshot.lines.at(-1).timeMs,3600000);
 assert.ok(snapshot.emittedEvents>100000);
 assert.equal(sampleUnoSerial(r,Infinity),null);
});
test('serial: lines escaping is a UI concern; parser never executes markup',()=>{
 const p='void setup(){Serial.begin(9600);}void loop(){Serial.println("<img src=x onerror=alert(1)>");delay(1000);}';
 const r=compileUnoPreview(p);
 assert.equal(r.ok,true,r.reason);
 assert.equal(sampleUnoSerial(r,0).lines[0].text,'<img src=x onerror=alert(1)>');
});

test('for: fixed-count pulses expand into deterministic D13 and serial timeline',()=>{
 const code='const int ledPin = 13;void setup(){pinMode(ledPin,OUTPUT);Serial.begin(9600);}' +
  'void loop(){for(int i=0;i<3;i++){digitalWrite(ledPin,HIGH);Serial.println("pulse");delay(100);' +
  'digitalWrite(ledPin,LOW);delay(100);}delay(400);}';
 const r=compileUnoPreview(code);
 assert.equal(r.ok,true,r.reason);
 assert.equal(r.periodMs,1000);
 assert.equal(r.events.length,6);
 assert.equal(r.statementCount,18);
 for(const [ms,high] of [[0,true],[100,false],[200,true],[300,false],[400,true],
  [500,false],[950,false],[1000,true],[1100,false]]){
   assert.equal(sampleUnoPreview(r,ms).high,high,'at '+ms+'ms');
 }
 assert.deepEqual(sampleUnoSerial(r,400).lines.map(x=>x.text),['pulse','pulse','pulse']);
 assert.deepEqual(sampleUnoSerial(r,1000).lines.map(x=>x.timeMs),[0,200,400,1000]);
});
test('for: bounded grammar rejects dynamic, nested and excessive loops',()=>{
 const wrap=body=>'void setup(){pinMode(13,OUTPUT);}void loop(){'+body+'delay(10);}';
 const cases=[
  'for(;;){delay(1);}',
  'for(int i=0;i<17;i++){delay(1);}',
  'for(int i=0;i<4;i+=2){delay(1);}',
  'for(int i=0;i<=4;i++){delay(1);}',
  'for(int i=0;i<4;j++){delay(1);}',
  'for(int i=0;i<analogRead(A0);i++){delay(1);}',
  'for(int i=0;i<2;i++){for(int j=0;j<2;j++){delay(1);}}',
  'for(int i=0;i<2;i++){if(true){delay(1);}}',
  'for(int i=0;i<16;i++){'+ 'digitalWrite(13,HIGH);'.repeat(9)+'}',
  'for(int i=0;i<3;i++){delay(i);}'
 ];
 for(const body of cases)assert.equal(compileUnoPreview(wrap(body)).ok,false,body);
});
test('for: setup expansion handles braces in serial strings',()=>{
 const code='void setup(){Serial.begin(9600);for (int n=0;n<2;n++){Serial.println("} /* literal */");}}'+
   'void loop(){Serial.println("tick");delay(100);}';
 const r=compileUnoPreview(code);
 assert.equal(r.ok,true,r.reason);
 assert.deepEqual(sampleUnoSerial(r,0).lines.map(x=>x.text),
  ['} /* literal */','} /* literal */','tick']);
});
test('for: global integer aliases never erase a loop initializer',()=>{
 const code='const int led=13;void setup(){pinMode(led,OUTPUT);}'+
  'void loop(){for(int i=0;i<2;i++){digitalWrite(led,HIGH);delay(25);digitalWrite(led,LOW);delay(25);}}';
 const r=compileUnoPreview(code);
 assert.equal(r.ok,true,r.reason);
 assert.equal(r.periodMs,100);
 assert.equal(r.events.length,4);
});

test('setup runs once: delay, pin configuration, writes and serial retain absolute time',()=>{
 const r=compileUnoPreview('void setup(){delay(5);pinMode(13,OUTPUT);digitalWrite(13,HIGH);Serial.begin(9600);Serial.print("boot");delay(7);Serial.println("!");digitalWrite(13,LOW);}'+
 'void loop(){delay(3);digitalWrite(13,HIGH);Serial.println("tick");delay(4);digitalWrite(13,LOW);delay(3);}');
 assert.equal(r.ok,true,r.reason);
 assert.equal(r.setupDurationMs,12);assert.equal(r.periodMs,10);
 assert.equal(r.d13ConfiguredAtMs,5);assert.equal(r.serialStartedAtMs,5);
 for(const [ms,stage,cycle,high,configured] of [[0,'setup',-1,false,false],[4,'setup',-1,false,false],[5,'setup',-1,true,true],[11,'setup',-1,true,true],[12,'loop',0,false,true],[14,'loop',0,false,true],[15,'loop',0,true,true],[19,'loop',0,false,true],[25,'loop',1,true,true]]){
  const f=sampleUnoPreview(r,ms);
  assert.deepEqual([f.stage,f.cycle,f.high,f.d13Configured],[stage,cycle,high,configured],String(ms));
 }
 assert.equal(sampleUnoSerial(r,4).emittedEvents,0);
 assert.equal(sampleUnoSerial(r,5).pending,'boot');
 assert.deepEqual(sampleUnoSerial(r,12).lines,[{timeMs:12,text:'boot!'}]);
 assert.deepEqual(sampleUnoSerial(r,25).lines,[{timeMs:12,text:'boot!'},{timeMs:15,text:'tick'},{timeMs:25,text:'tick'}]);
 assert.equal(sampleUnoSerial(r,25).emittedEvents,4);
});
test('setup delay respects existing static grammar and cumulative bounds',()=>{
 const wrap=s=>'void setup(){pinMode(13,OUTPUT);'+s+'}void loop(){delay(1);}';
 for(const s of ['delay(-1);','delay(1.5);','delay(60001);','delay(60000);delay(60000);delay(1);','delay(analogRead(A0));'])assert.equal(compileUnoPreview(wrap(s)).ok,false,s);
 const r=compileUnoPreview(wrap('for(int i=0;i<2;i++){delay(60000);}'));
 assert.equal(r.ok,true,r.reason);assert.equal(r.setupDurationMs,120000);
 assert.equal(sampleUnoPreview(r,119999).stage,'setup');
 assert.equal(sampleUnoPreview(r,120000).stage,'loop');
});

test('independent Uno digital outputs preserve setup offsets and per-pin cycle state',()=>{
 const r=compileUnoPreview('const int out=6;void setup(){pinMode(out,OUTPUT);digitalWrite(out,HIGH);delay(5);pinMode(A0,OUTPUT);digitalWrite(A0,HIGH);delay(7);pinMode(13,OUTPUT);}'+
 'void loop(){delay(3);digitalWrite(out,LOW);delay(2);digitalWrite(A0,LOW);delay(2);digitalWrite(out,HIGH);digitalWrite(13,HIGH);delay(3);}');
 assert.equal(r.ok,true,r.reason);
 assert.equal(r.periodMs,10);assert.equal(r.setupDurationMs,12);
 assert.deepEqual(r.gpio.map(p=>p.pin),[6,13,14]);
 const levels=ms=>sampleUnoPreview(r,ms).gpio.map(p=>!p.configured?'U':p.high?'H':'L').join('');
 for(const [ms,expected] of [[0,'HUU'],[5,'HUH'],[12,'HLH'],[15,'LLH'],[17,'LLL'],[19,'HHL'],[22,'HHL'],[25,'LHL'],[29,'HHL']])
  assert.equal(levels(ms),expected,String(ms));
 assert.equal(sampleUnoPreview(r,19).high,true);
 assert.equal(sampleUnoPreview(r,5).d13Configured,false);
 assert.equal(r.events.length,1);
});
test('all 20 digital pin numbers are accepted without inventing D13 state',()=>{
 const r=compileUnoPreview('void setup(){'+Array.from({length:20},(_,i)=>'pinMode('+i+',OUTPUT);').join('')+
 '}void loop(){digitalWrite(19,HIGH);delay(1);}');
 assert.equal(r.ok,true,r.reason);assert.equal(r.gpio.length,20);
 assert.equal(sampleUnoPreview(r,1).gpio.find(p=>p.pin===19).high,true);
 assert.equal(sampleUnoPreview(r,1).high,false);
 const no13=compileUnoPreview('void setup(){pinMode(A5,OUTPUT);}void loop(){digitalWrite(19,HIGH);delay(1);}');
 assert.equal(no13.ok,true);assert.equal(no13.d13Configured,false);assert.deepEqual(no13.events,[]);
});
test('digital output grammar rejects invalid pins, unconfigured writes and UART conflicts',()=>{
 for(const s of [
  'void setup(){pinMode(20,OUTPUT);}void loop(){delay(1);}',
  'void setup(){pinMode(A6,OUTPUT);}void loop(){delay(1);}',
  'void setup(){pinMode(2,OUTPUT);}void loop(){digitalWrite(3,HIGH);delay(1);}',
  'void setup(){pinMode(2,OUTPUT);}void loop(){delay(1);digitalWrite(2,HIGH);}',
  'void setup(){pinMode(0,OUTPUT);Serial.begin(9600);}void loop(){delay(1);}',
  'void setup(){Serial.begin(9600);pinMode(1,OUTPUT);}void loop(){delay(1);}',
  'const int A0=2;void setup(){pinMode(A0,OUTPUT);}void loop(){delay(1);}'
 ])assert.equal(compileUnoPreview(s).ok,false,s);
});


test('fixed INPUT mode is timed, non-driving, and distinct from legacy D13 output',()=>{
 const r=compileUnoPreview('void setup(){pinMode(6,OUTPUT);digitalWrite(6,HIGH);delay(5);pinMode(13,INPUT);pinMode(A0,INPUT);delay(5);}void loop(){digitalWrite(6,LOW);delay(10);}');
 assert.ok(r.ok,r.reason);assert.equal(r.d13Configured,false);
 for(const ms of [0,4])assert.deepEqual(sampleUnoPreview(r,ms).gpio.find(p=>p.pin===13),{pin:13,configured:false,high:false});
 for(const ms of [5,10,20,100]){
  const s=sampleUnoPreview(r,ms);
  assert.equal(s.d13Configured,false);assert.equal(s.high,false);
  assert.deepEqual(s.gpio.find(p=>p.pin===13),{pin:13,configured:true,high:false,mode:'INPUT'});
  assert.equal(s.gpio.find(p=>p.pin===14).mode,'INPUT');
 }
 const only=compileUnoPreview('void setup(){pinMode(2,INPUT);}void loop(){delay(1);}');
 assert.ok(only.ok,only.reason);
});
test('input writes, mode changes and reads remain explicitly unsupported',()=>{
 for(const s of [
  'void setup(){pinMode(2,INPUT);digitalWrite(2,HIGH);}void loop(){delay(1);}',
  'void setup(){pinMode(2,INPUT);}void loop(){digitalWrite(2,LOW);delay(1);}',
  'void setup(){pinMode(2,INPUT);pinMode(2,OUTPUT);}void loop(){delay(1);}',
  'void setup(){pinMode(2,OUTPUT);pinMode(2,INPUT);}void loop(){delay(1);}',
  'void setup(){pinMode(2,INPUT);}void loop(){pinMode(2,OUTPUT);delay(1);}',
  'void setup(){pinMode(2,INPUT);}void loop(){digitalRead(2);delay(1);}',
  'void setup(){pinMode(0,INPUT);Serial.begin(9600);}void loop(){delay(1);}'
 ])assert.equal(compileUnoPreview(s).ok,false,s);
});

test('fixed INPUT_PULLUP preserves setup timestamp, rejects writes and mode changes',()=>{
 const r=compileUnoPreview('void setup(){delay(5);pinMode(13,INPUT_PULLUP);pinMode(A0,INPUT_PULLUP);delay(2);}void loop(){delay(10);}');
 assert.ok(r.ok,r.reason);assert.equal(r.d13Configured,false);
 assert.deepEqual(sampleUnoPreview(r,4).gpio.find(p=>p.pin===13),{pin:13,configured:false,high:false});
 for(const ms of [5,7,17,100]){
  const f=sampleUnoPreview(r,ms);
  assert.equal(f.d13Configured,false);assert.equal(f.high,false);
  assert.deepEqual(f.gpio.find(p=>p.pin===13),{pin:13,configured:true,high:false,mode:'INPUT_PULLUP'});
  assert.equal(f.gpio.find(p=>p.pin===14).mode,'INPUT_PULLUP');
 }
 for(const setup of ['pinMode(2,INPUT_PULLUP);digitalWrite(2,HIGH);','pinMode(2,INPUT_PULLUP);pinMode(2,INPUT);','pinMode(2,INPUT);pinMode(2,INPUT_PULLUP);','pinMode(2,OUTPUT);pinMode(2,INPUT_PULLUP);','pinMode(0,INPUT_PULLUP);Serial.begin(9600);'])
  assert.equal(compileUnoPreview('void setup(){'+setup+'}void loop(){delay(1);}').ok,false);
 assert.equal(compileUnoPreview('void setup(){pinMode(2,INPUT_PULLUP);}void loop(){digitalWrite(2,LOW);delay(1);}').ok,false);
});

test('loop serial digitalRead stores explicit read events, aliases and event times',()=>{
 const r=compileUnoPreview('void setup(){pinMode(A0,INPUT);pinMode(6,OUTPUT);Serial.begin(9600);delay(5);}void loop(){digitalWrite(6,HIGH);Serial.print("in=");Serial.println(digitalRead(A0));delay(10);digitalWrite(6,LOW);Serial.println(digitalRead(14));delay(10);}');
 assert.ok(r.ok,r.reason);
 assert.deepEqual(r.loopSerial.filter(e=>e.readPin!==undefined).map(e=>[e.offsetMs,e.readPin]),[[0,14],[10,14]]);
 const resolve=(pin,time)=>{assert.equal(pin,14);return sampleUnoPreview(r,time).gpio.find(p=>p.pin===6).high?'1':'0';};
 assert.deepEqual(sampleUnoSerial(r,25,resolve).lines,[{timeMs:5,text:'in=1'},{timeMs:15,text:'0'},{timeMs:25,text:'in=1'}]);
 assert.deepEqual(sampleUnoSerial(r,4,resolve).lines,[]);
 assert.equal(sampleUnoSerial(r,5).lines[0].text,'in=[UNRESOLVED]');
});
test('serial digitalRead rejects unsupported grammar and ambiguous same-time writes',()=>{
 const setup='void setup(){pinMode(2,INPUT_PULLUP);pinMode(6,OUTPUT);Serial.begin(9600);}';
 for(const body of ['Serial.println(digitalRead(6));delay(1);','Serial.println(digitalRead(3));delay(1);','Serial.println(digitalRead(2)+1);delay(1);','Serial.println(digitalRead(2));digitalWrite(6,HIGH);delay(1);','delay(1);Serial.println(digitalRead(2));'])
  assert.equal(compileUnoPreview(setup+'void loop(){'+body+'}').ok,false,body);
 assert.equal(compileUnoPreview('void setup(){pinMode(2,INPUT);Serial.begin(9600);Serial.println(digitalRead(2));}void loop(){delay(1);}').ok,false);
});

test('fixed input branch validates aliases, setup timing and both possible output states',()=>{
 const source='void setup(){pinMode(A0,INPUT_PULLUP);pinMode(13,OUTPUT);delay(5);}void loop(){if(digitalRead(A0)==LOW){digitalWrite(LED_BUILTIN,HIGH);}else{digitalWrite(13,LOW);}delay(10);}';
 assert.equal(compileUnoPreview(source).ok,false);
 const calls=[];
 const result=compileUnoPreview(source,(f,pin)=>{calls.push([f.elapsedMs,pin,f.high,f.gpio.find(p=>p.pin===13).high]);return 'LOW';});
 assert.ok(result.ok,result.reason);
 assert.deepEqual(calls,[[5,14,false,false],[5,14,true,true]]);
 assert.deepEqual(result.inputBranch,{inputPin:14,outputPin:13,inputHigh:false});
 assert.equal(sampleUnoPreview(result,4).high,false);
 for(const time of [5,14,15,25,1000])assert.equal(sampleUnoPreview(result,time).high,true);
 assert.equal(sampleUnoPreview(compileUnoPreview(source,()=> 'HIGH'),5).high,false);
 assert.equal(compileUnoPreview(source,f=>f.high?'HIGH':'LOW').ok,false);
 assert.equal(compileUnoPreview(source,()=>null).ok,false);
});
test('bounded branch rejects different target pins, non-inputs, equal branches and extra loop operations',()=>{
 const prefix='void setup(){pinMode(A0,INPUT);pinMode(6,OUTPUT);pinMode(7,OUTPUT);}void loop(){';
 const branch='if(digitalRead(A0)==HIGH){digitalWrite(6,HIGH);}else{digitalWrite(6,LOW);}delay(10);';
 for(const body of [branch.replace('digitalWrite(6,LOW)','digitalWrite(7,LOW)'),branch.replace('digitalRead(A0)','digitalRead(6)'),branch.replace('digitalWrite(6,LOW)','digitalWrite(6,HIGH)'),branch+'delay(1);',branch.replace('delay(10)','delay(0)'),branch.replace('==HIGH','!=HIGH')])
  assert.equal(compileUnoPreview(prefix+body+'}',()=> 'HIGH').ok,false,body);
});

test('serial analogRead accepts fixed Uno channels and aliases without pinMode, rejects unsupported grammar',()=>{
 const r=compileUnoPreview('#define SENSOR 15\nvoid setup(){Serial.begin(9600);}void loop(){Serial.print(analogRead(0));Serial.println(analogRead(SENSOR));delay(10);Serial.println(analogRead(19));delay(10);}');
 assert.ok(r.ok,r.reason);
 assert.deepEqual(r.loopSerial.map(e=>e.analogPin),[14,15,19]);
 assert.deepEqual(sampleUnoSerial(r,10,undefined,(pin,at)=>String(pin*10+at)).lines,[{timeMs:0,text:'140150'},{timeMs:10,text:'200'}]);
 assert.equal(sampleUnoSerial(r,0).lines[0].text,'[UNRESOLVED][UNRESOLVED]');
 for(const body of ['Serial.println(analogRead(6));delay(1);','Serial.println(analogRead(A6));delay(1);','Serial.println(analogRead(A0)+1);delay(1);','Serial.println(analogRead(A0));digitalWrite(6,HIGH);delay(1);','Serial.println(analogRead(A1));delay(1);','delay(1);Serial.println(analogRead(A0));']){
  assert.equal(compileUnoPreview('void setup(){pinMode(6,OUTPUT);pinMode(A1,OUTPUT);Serial.begin(9600);}void loop(){'+body+'}').ok,false,body);
 }
 assert.equal(compileUnoPreview('void setup(){Serial.begin(9600);Serial.println(analogRead(A0));}void loop(){delay(1);}').ok,false);
});

test('loop-local ADC serial capture preserves declaration time and integer division per cycle',async()=>{
 const {stepUnoTimeline}=await import('../.test-dist/core/uno-timeline.js');
 const r=compileUnoPreview('void setup(){Serial.begin(9600);pinMode(6,OUTPUT);delay(5);}void loop(){delay(2);digitalWrite(6,HIGH);int value=analogRead(A0);delay(3);digitalWrite(6,LOW);Serial.print(value);Serial.println(value / 4);delay(5);}');
 assert.ok(r.ok,r.reason);
 assert.deepEqual(r.loopSerial.map(e=>[e.offsetMs,e.analogPin,e.analogCaptureMs,e.analogDivisor]),[[5,14,2,1],[5,14,2,4]]);
 const read=(pin,at)=>{assert.equal(pin,14);assert.equal(sampleUnoPreview(r,at).gpio.find(p=>p.pin===6).high,true);return at===7?'511':'1023';};
 assert.deepEqual(sampleUnoSerial(r,20,undefined,read).lines,[{timeMs:10,text:'511127'},{timeMs:20,text:'1023255'}]);
 for(const marker of ['[UNWIRED]','[FLOATING]','[UNRESOLVED]','[BUDGET]'])assert.equal(sampleUnoSerial(r,10,undefined,()=>marker).lines[0].text,marker+marker);
 const capture=compileUnoPreview('void setup(){Serial.begin(9600);}void loop(){delay(2);int value=analogRead(A0);delay(3);Serial.println(value);delay(5);}');
 assert.ok(capture.ok,capture.reason);assert.equal(stepUnoTimeline(capture,0,1),2);assert.equal(stepUnoTimeline(capture,2,1),5);
});
test('ADC locals reject forward references, shadowing, mutation, unsafe arithmetic and ambiguous reads',()=>{
 const setup='void setup(){Serial.begin(9600);pinMode(6,OUTPUT);pinMode(A1,OUTPUT);}void loop(){';
 const declaration='int value=analogRead(A0);';
 for(const body of [
  'Serial.println(value);'+declaration, declaration+'value=1;Serial.println(value);',
  declaration+declaration+'Serial.println(value);', 'int A0=analogRead(A0);Serial.println(A0);',
  'int analogRead=analogRead(A0);Serial.println(analogRead);','int value=analogRead(A1);Serial.println(value);',
  declaration+'digitalWrite(6,HIGH);Serial.println(value);',declaration+'Serial.println(value/0);',
  declaration+'Serial.println(value/32768);',declaration+'Serial.println(value+1);',
  declaration+'Serial.println(window.alert(value));',declaration+'for(int value=0;value<2;value++){Serial.println(value);}',
  'for(int i=0;i<2;i++){'+declaration+'Serial.println(value);}',declaration
 ])assert.equal(compileUnoPreview(setup+body+'delay(10);}').ok,false,body);
 assert.equal(compileUnoPreview('void setup(){Serial.begin(9600);'+declaration+'}void loop(){delay(10);}').ok,false);
});

test('literal Uno PWM samples nominal timer phase, retains duty across cycles and digitalWrite cancels it',async()=>{
 const {sampleUnoPwm,isUnoPwmPin}=await import('../.test-dist/core/uno-pwm.js');
 assert.deepEqual(Array.from({length:20},(_,i)=>i).filter(isUnoPwmPin),[3,5,6,9,10,11]);
 for(const pin of [3,5,6,9,10,11]){
  for(const t of [0,1,2,3,100,3600000]){
   assert.equal(sampleUnoPwm(pin,0,t),false);assert.equal(sampleUnoPwm(pin,255,t),true);
  }
 }
 assert.equal(sampleUnoPwm(9,128,0),true);assert.equal(sampleUnoPwm(9,128,1),false);
 assert.equal(sampleUnoPwm(9,128,2),true);
 assert.equal(sampleUnoPwm(5,128,1),false);assert.equal(sampleUnoPwm(5,128,22),true);
 const r=compileUnoPreview('void setup(){pinMode(9,OUTPUT);analogWrite(9,128);delay(3);}void loop(){delay(2);analogWrite(9,64);delay(2);digitalWrite(9,HIGH);delay(2);}');
 assert.ok(r.ok,r.reason);
 const pin=t=>sampleUnoPreview(r,t).gpio.find(p=>p.pin===9);
 assert.deepEqual(pin(1),{pin:9,configured:true,high:false,pwmDuty:128});
 assert.equal(pin(3).pwmDuty,128);assert.equal(pin(5).pwmDuty,64);
 assert.deepEqual(pin(7),{pin:9,configured:true,high:true});
 assert.equal(pin(9).pwmDuty,undefined);assert.equal(pin(11).pwmDuty,64);
 const {stepUnoTimeline}=await import('../.test-dist/core/uno-timeline.js');
 assert.equal(stepUnoTimeline(r,3,1),5);
});
test('literal PWM rejects non PWM pins, missing OUTPUT, out-of-range or dynamic duty and ambiguous reads',()=>{
 const setup='void setup(){pinMode(9,OUTPUT);pinMode(8,OUTPUT);pinMode(5,INPUT);Serial.begin(9600);}void loop(){';
 for(const body of ['analogWrite(8,128);','analogWrite(5,128);','analogWrite(6,128);','analogWrite(9,-1);','analogWrite(9,256);','analogWrite(9,1.5);','analogWrite(9,analogRead(A0));','Serial.println(analogRead(A0));analogWrite(9,128);'])
  assert.equal(compileUnoPreview(setup+body+'delay(10);}').ok,false,body);
 assert.equal(compileUnoPreview(setup+'delay(10);analogWrite(9,128);}').ok,false);
 const r=compileUnoPreview(setup+'analogWrite(9,0);delay(10);analogWrite(9,255);delay(10);}');
 assert.ok(r.ok,r.reason);assert.equal(sampleUnoPreview(r,0).gpio.find(p=>p.pin===9).high,false);
 assert.equal(sampleUnoPreview(r,10).gpio.find(p=>p.pin===9).high,true);
});

test('independent ADC local controls bounded PWM with capture timing and no arbitrary execution',async()=>{
 const {stepUnoTimeline}=await import('../.test-dist/core/uno-timeline.js');
 const sketch='void setup(){pinMode(9,OUTPUT);Serial.begin(9600);delay(5);}void loop(){delay(2);int value=analogRead(A0);delay(3);analogWrite(9,value/4);Serial.println(value);delay(5);}';
 assert.equal(compileUnoPreview(sketch).ok,false);
 for(const adc of [0,1,3,4,511,512,1023]){
  const calls=[];
  const r=compileUnoPreview(sketch,undefined,(f,pin)=>{calls.push([f.elapsedMs,pin,f.gpio.find(p=>p.pin===9).high]);return adc;});
  assert.ok(r.ok,r.reason);assert.deepEqual(calls,[[7,14,false],[7,14,true]]);
  assert.equal(r.adcPwm.duty,Math.trunc(adc/4));
  assert.equal(sampleUnoPreview(r,9).gpio.find(p=>p.pin===9).pwmDuty,undefined);
  assert.equal(sampleUnoPreview(r,10).gpio.find(p=>p.pin===9).pwmDuty,Math.trunc(adc/4));
  assert.equal(sampleUnoPreview(r,15).gpio.find(p=>p.pin===9).pwmDuty,Math.trunc(adc/4));
  assert.equal(stepUnoTimeline(r,5,1),7);
  assert.equal(sampleUnoSerial(r,10,undefined,()=>String(adc)).lines[0].text,String(adc));
 }
 for(const resolver of [()=>null,()=>NaN,()=>1024,()=>-1,()=>1.5,f=>f.gpio.find(p=>p.pin===9).high?1023:0])
  assert.equal(compileUnoPreview(sketch,undefined,resolver).ok,false);
 for(const invalid of [sketch.replace('value/4','value/3'),sketch.replace('value/4','value+4'),
  sketch.replace('delay(5);}', 'digitalWrite(9,LOW);delay(5);}'),
  sketch.replace('pinMode(9,OUTPUT);','pinMode(9,OUTPUT);pinMode(6,OUTPUT);'),
  sketch.replace('Serial.println(value);','Serial.println(analogRead(A0));')])
  assert.equal(compileUnoPreview(invalid,undefined,()=>511).ok,false,invalid);
 const same='void setup(){pinMode(9,OUTPUT);}void loop(){int value=analogRead(A0);analogWrite(9,value/4);delay(10);}';
 const r=compileUnoPreview(same,undefined,()=>1023);assert.ok(r.ok,r.reason);
 assert.equal(sampleUnoPreview(r,0).gpio.find(p=>p.pin===9).pwmDuty,255);
});
