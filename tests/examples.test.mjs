import test from 'node:test';
import assert from 'node:assert/strict';
import { validProject, size, demo } from '../.test-dist/model.js';
import { visibleWireVertices } from '../.test-dist/core/wire-visibility.js';
import { wirePoints } from '../.test-dist/core/geometry.js';
import { exampleCatalog,createExample } from '../.test-dist/core/examples.js';
import { analyzeDC } from '../.test-dist/core/dc-analysis.js';
import { analyzeRC } from '../.test-dist/core/rc-transient.js';
import { analyzeRCNetwork } from '../.test-dist/core/rc-network.js';
import { analyzeGpioD13 } from '../.test-dist/core/gpio-d13.js';
import { compileUnoPreview, sampleUnoSerial } from '../.test-dist/core/uno-preview.js';
import { compileUnoCircuitPreview,analyzeUnoGpioDisplay,unoGpioGlowOpacity,sampleUnoSerialWithInputs } from '../.test-dist/core/gpio-preview.js';
import { sampleUnoPreview } from '../.test-dist/core/uno-preview.js';
import { createScopeCapture } from '../.test-dist/core/scope.js';
import { readRcVoltageProbe, readRcCurrentProbe } from '../.test-dist/core/rc-probes.js';

test('all documented example circuits are valid versioned JSON projects',()=>{
 assert.equal(exampleCatalog.length,16);
 const ids=new Set(exampleCatalog.map(e=>e.id));
 assert.equal(ids.size,16);
 for(const e of exampleCatalog){
  const p=createExample(e.id);
  assert.ok(p,e.id);
  assert.ok(validProject(p),e.id);
  assert.equal(p.schemaVersion,2);
  const result=e.id==='uno-pot-pwm'?compileUnoCircuitPreview(p):(e.id==='uno-serial'||e.id==='uno-for-pulse')?compileUnoPreview(p.code):e.id==='gpio-d13-led'?analyzeGpioD13(p,true):
    e.id==='rc-parallel'||e.id==='rc-series'?analyzeRCNetwork(p):
    e.id.startsWith('rc-')?analyzeRC(p):analyzeDC(p);
  assert.equal(result.ok,true,e.id+': '+result.reason);
 }
 assert.equal(createExample('nonexistent'),null);
});
test('dual-LED parallel example uses two limiting resistors and two independent currents',()=>{
 const p=createExample('parallel'),r=analyzeDC(p);
 assert.equal(p.parts.filter(x=>x.kind==='resistor').length,2);
 assert.equal(p.parts.filter(x=>x.kind==='led').length,2);
 assert.ok(r.leds.l1.currentMilliAmps>r.leds.l2.currentMilliAmps);
 assert.equal(r.leds.l1.lit,true);assert.equal(r.leds.l2.lit,true);
});
test('series example has equal currents through both LEDs',()=>{
 const r=analyzeDC(createExample('series'));
 assert.ok(Math.abs(r.leds.l1.currentMilliAmps-r.leds.l2.currentMilliAmps)<0.005);
});
test('meter example shows 9 volts without adding an electrically active load',()=>{
 const p=createExample('voltmeter');
 const r=analyzeDC(p);
 assert.equal(r.meters.m1.status,'measured');
 assert.equal(r.meters.m1.volts,9);
 assert.equal(r.leds.l1.status,'normal');
});

test('RC starter examples have correct 0.1s charging/discharging response',()=>{
 const charging=analyzeRC(createExample('rc-charge'));
 const discharging=analyzeRC(createExample('rc-discharge'));
 assert.equal(charging.ok,true,charging.reason);
 assert.equal(discharging.ok,true,discharging.reason);
 assert.ok(Math.abs(charging.tauSeconds-0.1)<1e-8);
 assert.ok(Math.abs(discharging.tauSeconds-0.1)<1e-8);
 assert.ok(Math.abs(charging.steadyVolts-9)<1e-8);
 assert.ok(Math.abs(discharging.steadyVolts)<1e-8);
 assert.equal(charging.samples[0].voltageVolts,0);
 assert.equal(discharging.samples[0].voltageVolts,9);
});

test('two-capacitor teaching fixtures exhibit independent parallel and series responses',()=>{
 const parallel=analyzeRCNetwork(createExample('rc-parallel'),{durationSeconds:.6});
 const series=analyzeRCNetwork(createExample('rc-series'),{durationSeconds:.5});
 assert.equal(parallel.ok,true,parallel.reason);
 assert.equal(series.ok,true,series.reason);
 const atOneTauParallel=parallel.samples[50];
 assert.ok(Math.abs(atOneTauParallel.capacitors.c1.voltageVolts-5.689)<.025);
 assert.ok(Math.abs(atOneTauParallel.capacitors.c2.voltageVolts-5.689)<.025);
 const atOneTauSeries=series.samples[10];
 assert.ok(Math.abs(atOneTauSeries.capacitors.c1.voltageVolts-2.8445)<.025);
 assert.ok(Math.abs(atOneTauSeries.capacitors.c2.voltageVolts-2.8445)<.025);
});

test('resistor-voltage example measures 9V initially, then 3.31V at one time constant',()=>{
 const p=createExample('rc-resistor-meter'),analysis=analyzeRC(p);
 assert.equal(analysis.ok,true,analysis.reason);
 const capture=createScopeCapture(analysis);
 assert.equal(readRcVoltageProbe(p,capture,'m1',0).status,'measured');
 assert.equal(readRcVoltageProbe(p,capture,'m1',0).volts,9);
 const result=readRcVoltageProbe(p,capture,'m1',20);
 assert.equal(result.status,'measured');
 assert.ok(Math.abs(result.volts-9*Math.exp(-1))<.002);
});

test('series ammeter and lossy-switch examples have meaningful computed results',()=>{
 const dc=analyzeDC(createExample('dc-ammeter'));
 assert.equal(dc.ok,true,dc.reason);
 assert.equal(dc.ammeters.i1.status,'measured');
 assert.ok(dc.ammeters.i1.milliAmps>0);
 const rcDoc=createExample('rc-ammeter'),rc=analyzeRC(rcDoc);
 assert.equal(rc.ok,true,rc.reason);
 const current=readRcCurrentProbe(rcDoc,createScopeCapture(rc),'i1',0);
 assert.equal(current.status,'measured',current.reason);
 assert.ok(current.milliAmps>8.9&&current.milliAmps<9.01);
 const switched=analyzeRC(createExample('rc-contact-switch'));
 assert.equal(switched.ok,true,switched.reason);
 assert.ok(Math.abs(switched.tauSeconds-.110)<1e-7);
});

test('Arduino D13 external LED fixture lights only at HIGH and preserves user sketch',()=>{
 const p=createExample('gpio-d13-led');
 assert.equal(validProject(p),true);
 assert.ok(p.code.includes('digitalWrite(13, HIGH)'));
 assert.equal(p.parts.filter(x=>x.kind==='arduino').length,1);
 assert.equal(p.parts.filter(x=>x.kind==='battery').length,0);
 const on=analyzeGpioD13(p,true),off=analyzeGpioD13(p,false);
 assert.equal(on.ok,true,on.reason);
 assert.equal(off.ok,true,off.reason);
 assert.equal(on.leds.l1.status,'normal');
 assert.ok(on.leds.l1.currentMilliAmps>7&&on.leds.l1.currentMilliAmps<11);
 assert.equal(off.leds.l1.lit,false);
});

test('serial-only teaching sample uses deterministic logs with no GPIO D13 requirement',()=>{
 const p=createExample('uno-serial'),parsed=compileUnoPreview(p.code);
 assert.equal(p.parts.length,1);
 assert.equal(p.parts[0].kind,'arduino');
 assert.equal(parsed.ok,true,parsed.reason);
 assert.equal(parsed.d13Configured,false);
 assert.equal(parsed.serialBaud,9600);
 assert.deepEqual(sampleUnoSerial(parsed,0).lines.map(x=>x.text),['Serial ready','tick,42']);
 assert.deepEqual(sampleUnoSerial(parsed,500).lines.map(x=>x.text),['Serial ready','tick,42','tick,42']);
});

test('bounded for sample previews three D13 pulses with a valid stored project',()=>{
 const p=createExample('uno-for-pulse'),r=compileUnoPreview(p.code);
 assert.equal(validProject(p),true);
 assert.equal(p.parts.length,1);
 assert.equal(r.ok,true,r.reason);
 assert.equal(r.periodMs,1000);
 assert.equal(r.events.length,6);
 assert.deepEqual(sampleUnoSerial(r,400).lines.map(x=>x.text),['pulse','pulse','pulse']);
});


// All current starter parts have cardinal rotation zero. Check real body
// bounds independently of the production clearance router.
const bounds=p=>({left:p.x,right:p.x+size[p.kind][0],top:p.y,bottom:p.y+size[p.kind][1]});
const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
const crosses=(a,b,r)=>a.y===b.y?
 a.y>r.top&&a.y<r.bottom&&Math.max(Math.min(a.x,b.x),r.left)<Math.min(Math.max(a.x,b.x),r.right):
 a.x===b.x&&a.x>r.left&&a.x<r.right&&Math.max(Math.min(a.y,b.y),r.top)<Math.min(Math.max(a.y,b.y),r.bottom);
test('new starter circuits have non-overlapping bodies and visible orthogonal leads',()=>{
 for(const {id} of exampleCatalog){
  const p=createExample(id),before=structuredClone(p);
  for(let i=0;i<p.parts.length;i++){
   assert.equal(p.parts[i].rotation,0,id);
   for(const other of p.parts.slice(i+1))
    assert.equal(overlaps(bounds(p.parts[i]),bounds(other)),false,id+': '+p.parts[i].id+' overlaps '+other.id);
  }
  for(const w of p.wires){
   assert.equal(w.autoAvoid,true,id+': '+w.id);
   assert.equal(w.bends,undefined);
   const points=visibleWireVertices(w,p.parts),terminals=wirePoints(w,p.parts);
   assert.deepEqual(points[0],terminals[0]);
   assert.deepEqual(points.at(-1),terminals.at(-1));
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    assert.ok(a.x===b.x||a.y===b.y,id+': diagonal '+w.id);
    for(const part of p.parts){
     if(part.id===w.from.componentId||part.id===w.to.componentId||part.kind==='breadboard')continue;
     assert.equal(crosses(a,b,bounds(part)),false,id+': '+w.id+' crosses '+part.id);
    }
   }
  }
  assert.deepEqual(p,before);
  assert.equal(validProject(p),true,id);
 }
});
test('opening a routed starter preserves the original demo and its electrical endpoints',()=>{
 const original=demo(),before=structuredClone(original),starter=createExample('basic');
 assert.deepEqual(starter.parts,original.parts);
 assert.deepEqual(starter.wires.map(({id,from,to,color})=>({id,from,to,color})),original.wires);
 assert.deepEqual(analyzeDC(starter),analyzeDC(original));
 assert.deepEqual(original,before);
 assert.deepEqual(demo(),before);
});

test('ADC PWM starter is a real wired, immutable project with three distinct brightness levels',()=>{
 const p=createExample('uno-pot-pwm'),before=structuredClone(p);
 assert.ok(validProject(p));
 assert.equal(p.parts.length,4);assert.equal(p.wires.length,6);
 const glows=[];
 for(const [position,adc,duty] of [[100,0,0],[50,511,127],[0,1023,255]]){
  const runtime={...p,parts:p.parts.map(x=>x.id==='pot'?{...x,wiperPercent:position}:x)};
  const r=compileUnoCircuitPreview(runtime);assert.ok(r.ok,r.reason);
  assert.equal(r.adcPwm.adc,adc);assert.equal(r.adcPwm.duty,duty);
  const display=analyzeUnoGpioDisplay(runtime,sampleUnoPreview(r,37));
  assert.ok(display.ok,display.reason);assert.ok(display.pwmAverage?.ok);
  glows.push(Number(unoGpioGlowOpacity(display,'l1')));
  assert.equal(sampleUnoSerialWithInputs(runtime,r,37).lines.at(-1).text,String(adc));
 }
 assert.equal(glows[0],0);assert.ok(glows[1]>0&&glows[1]<.28);assert.equal(glows[2],.28);
 assert.deepEqual(p,before);assert.deepEqual(createExample('uno-pot-pwm'),before);
});
