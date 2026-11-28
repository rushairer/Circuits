import test from 'node:test';
import assert from 'node:assert/strict';
import {changePartProperties} from '../.test-dist/core/part-properties.js';

const part=(id,kind,extra={})=>({id,kind,x:100,y:200,rotation:90,...extra});
const fixture=()=>({schemaVersion:2,name:'Properties',code:'',parts:[part('r','resistor',{value:330}),part('c','capacitor'),part('b','battery',{value:9}),part('l','led'),part('s','switch')],wires:[{id:'w',from:{componentId:'r',pinId:'a'},to:{componentId:'b',pinId:'positive'},color:'#35b65d'}]});
const change=(field,raw,unit)=>({field,raw,unit});

test('shared property edits preserve original project and electrical endpoint identities',()=>{
 const p=fixture(),before=structuredClone(p);
 const result=changePartProperties(p,'r',[change('part-name',' Filter '),change('value','4.7','k')]);
 assert.deepEqual(p,before);
 assert.deepEqual(result.parts[0],{...p.parts[0],name:'Filter',value:4700,resistanceUnit:'k'});
 assert.equal(result.wires,p.wires);
 assert.equal(result.parts[1],p.parts[1]);
 assert.equal(changePartProperties(result,'r',[change('part-name','Filter'),change('value','4.7','k')]),result);
});

test('capacitor, source, LED and switch properties use canonical values',()=>{
 const p=fixture();
 const c=changePartProperties(p,'c',[change('value','47'),change('rc-initial','-2')]);
 assert.equal(c.parts[1].value,47);assert.equal(c.parts[1].initialVolts,-2);
 assert.equal(changePartProperties(p,'b',[change('value','5')]).parts[2].value,5);
 assert.equal(changePartProperties(p,'l',[change('led-color','blue')]).parts[3].ledColor,'blue');
 const s=changePartProperties(p,'s',[change('switch-contact','0.2'),change('switch-state','true')]);
 assert.equal(s.parts[4].contactOhms,0.2);assert.equal(s.parts[4].closed,true);
 assert.equal(changePartProperties(p,'c',[change('value','100'),change('rc-initial','0')]),p);
});

test('invalid fields reject entire batch without partial edits',()=>{
 const p=fixture(),before=structuredClone(p);
 for(const [id,invalid] of [['r',change('value','0','ohm')],['r',change('value','5','bad')],['c',change('value','0.0001')],['c',change('rc-initial','1001')],['c',change('rc-initial','')],['s',change('switch-contact','0.01')],['s',change('switch-state','yes')],['l',change('led-color','purple')],['b',change('value','Infinity')],['l',change('value','5')],['missing',change('part-name','x')]]){
  assert.equal(changePartProperties(p,id,[change('part-name','changed'),invalid]),null);
 }
 assert.deepEqual(p,before);
});
