import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate} from '../.test-dist/core/dc.js';
import {analyzeDC} from '../.test-dist/core/dc-analysis.js';

const part=(id,kind,value)=>({id,kind,x:0,y:0,rotation:0,...(value===undefined?{}:{value})});
const wire=(id,a,ap,b,bp)=>({id,from:{componentId:a,pinId:ap},to:{componentId:b,pinId:bp},color:'#35b65d'});
function circuit(){
 return {schemaVersion:2,name:'Button DC',code:'',parts:[part('b','battery',9),part('pb','pushbutton'),part('r','resistor',330),part('l','led')],wires:[
 wire('w1','b','positive','pb','a2'),wire('w2','pb','b2','r','a'),
 wire('w3','r','b','l','anode'),wire('w4','l','cathode','b','negative')]};
}
test('classic and nonlinear DC follow a transient four-pin series contact without persisting it',()=>{
 const p=circuit(),before=JSON.stringify(p),pressed=new Set(['pb']);
 assert.equal(evaluate(p).lit,false);
 const closed=evaluate(p,pressed);
 assert.equal(closed.lit,true);assert.equal(closed.currentMilliAmps,21.21);
 assert.equal(evaluate(p,new Set(['other'])).lit,false);
 assert.equal(evaluate(p).lit,false);
 assert.equal(analyzeDC(p).leds.l.lit,false);
 const nonlinear=analyzeDC(p,{pressedButtons:pressed});
 assert.equal(nonlinear.ok,true);assert.equal(nonlinear.leds.l.lit,true);
 assert.equal(analyzeDC(p).leds.l.lit,false);
 assert.equal(JSON.stringify(p),before);
});
test('classic DC detects a short through the momentary contact and ignores imported closed state',()=>{
 const p=circuit();p.parts[1].closed=true;
 p.wires[1]=wire('w2','pb','b2','b','negative');
 assert.notEqual(evaluate(p).reason,'检测到电源短路');
 assert.equal(evaluate(p,new Set(['pb'])).reason,'检测到电源短路');
 assert.notEqual(evaluate(p).reason,'检测到电源短路');
});
