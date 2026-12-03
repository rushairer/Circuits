import test from 'node:test';
import assert from 'node:assert/strict';
import {validProject} from '../.test-dist/model.js';
import {potentiometerBranches} from '../.test-dist/core/resistive-branches.js';
import {analyzeDC} from '../.test-dist/core/dc-analysis.js';
import {evaluate} from '../.test-dist/core/dc.js';
import {analyzeGpioOutputs} from '../.test-dist/core/gpio-output.js';
import {changePartProperties} from '../.test-dist/core/part-properties.js';
const part=(id,kind,props={})=>({id,kind,x:0,y:0,rotation:0,...props});
const wire=(id,a,ap,b,bp)=>({id,from:{componentId:a,pinId:ap},to:{componentId:b,pinId:bp},color:'#35b65d'});
const divider=()=>({schemaVersion:2,name:'divider',code:'',parts:[part('b','battery',{value:9}),part('p','potentiometer'),part('m','multimeter')],wires:[
wire('w1','b','positive','p','a'),wire('w2','p','b','b','negative'),wire('w3','p','wiper','m','positive'),wire('w4','m','negative','b','negative')]});
test('linear potentiometer default, endpoint floor and loaded divider',()=>{
 const p=divider();assert.ok(validProject(p));const before=structuredClone(p);
 for(const [position,volts] of [[undefined,4.5],[25,6.75],[75,2.25],[0,8.99991],[100,0.00009]]){
  const d=structuredClone(p);if(position!==undefined)d.parts[1].wiperPercent=position;
  const branches=potentiometerBranches(d);assert.equal(branches.length,2);
  assert.ok(Math.abs(branches[0].ohms+branches[1].ohms-10000)<1e-7);
  assert.ok(branches.every(x=>x.ohms>=0.1));
  const r=analyzeDC(d);assert.ok(r.ok,r.reason);assert.ok(Math.abs(r.meters.m.volts-volts)<0.00011);assert.equal(r.resistorsMilliAmps.p,undefined);
 }
 p.parts.push(part('r','resistor',{value:10000}));p.wires.push(wire('w5','p','wiper','r','a'),wire('w6','r','b','b','negative'));
 const loaded=analyzeDC(p);assert.ok(loaded.ok,loaded.reason);assert.ok(Math.abs(loaded.meters.m.volts-3.6)<1e-4);
 assert.deepEqual(divider(),before);
});
test('legacy two-terminal rheostat drives fixed-drop LED and invalid values fail closed',()=>{
 const p={...divider(),parts:[part('b','battery',{value:9}),part('p','potentiometer',{value:1000,wiperPercent:50}),part('l','led')],wires:[wire('w1','b','positive','p','a'),wire('w2','p','wiper','l','anode'),wire('w3','l','cathode','b','negative')]};
 assert.equal(evaluate(p).currentMilliAmps,14);assert.ok(evaluate(p).lit);
 p.parts[1].value=0;assert.equal(evaluate(p).lit,false);assert.equal(analyzeDC(p).ok,false);
});
test('GPIO input voltage bands follow the actual divider without changing project',()=>{
 const p={...divider(),parts:[part('u','arduino'),part('p','potentiometer')],wires:[wire('w1','u','v5','p','a'),wire('w2','p','b','u','gnd'),wire('w3','p','wiper','u','a0')]};
 for(const [position,level] of [[10,'HIGH'],[50,'INDETERMINATE'],[90,'LOW']]){
  p.parts[1].wiperPercent=position;const before=structuredClone(p);
  const r=analyzeGpioOutputs(p,[{pin:14,configured:true,high:false,mode:'INPUT'}]);
  assert.ok(r.ok,r.reason);assert.equal(r.inputLevels[14],level);assert.deepEqual(p,before);
 }
});
test('position validation and atomic property changes preserve legacy project and endpoints',()=>{
 const p=divider();const before=structuredClone(p);
 for(const n of [-1,101,2.5,NaN,'50']){const d=structuredClone(p);d.parts[1].wiperPercent=n;assert.equal(validProject(d),false);}
 const wrong=structuredClone(p);wrong.parts[0].wiperPercent=50;assert.equal(validProject(wrong),false);
 const next=changePartProperties(p,'p',[{field:'value',raw:'20000'},{field:'pot-position',raw:'25'}]);
 assert.ok(next);assert.equal(next.parts[1].value,20000);assert.equal(next.parts[1].wiperPercent,25);assert.deepEqual(next.wires,p.wires);
 assert.equal(changePartProperties(p,'p',[{field:'value',raw:'20000'},{field:'pot-position',raw:'101'}]),null);
 assert.deepEqual(p,before);
});
