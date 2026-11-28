import test from 'node:test';
import assert from 'node:assert/strict';
import {blankProject,demo,validProject} from '../.test-dist/model.js';
import {buildNetlist} from '../.test-dist/core/netlist.js';
import {connectSchematicTerminals} from '../.test-dist/core/schematic-edit.js';

test('schematic edit appends a real immutable autorouted jumper using actual pins',()=>{
 const p=demo(),before=structuredClone(p);
 const result=connectSchematicTerminals(p,'a1::d13','r1::a','added','#35b65d','hookup');
 assert.equal(result.ok,true);
 assert.deepEqual(p,before);
 assert.deepEqual(result.project.wires.slice(0,-1),p.wires);
 assert.deepEqual(result.project.wires.at(-1),{id:'added',from:{componentId:'a1',pinId:'d13'},to:{componentId:'r1',pinId:'a'},color:'#35b65d',routing:'horizontal',autoAvoid:true,type:'hookup'});
 assert.ok(validProject(result.project));
 const net=buildNetlist(result.project);
 assert.equal(net.netOf({componentId:'a1',pinId:'d13'}),net.netOf({componentId:'b1',pinId:'positive'}));
});

test('schematic edit rejects stale IDs, duplicate nets, self links, board-only pins and invalid wire data',()=>{
 const p=demo(),before=structuredClone(p);
 for(const [from,to,id,color] of [
  ['r1::a','b1::positive','new','#35b65d'],['r1::a','r1::a','new','#35b65d'],
  ['N1','r1::a','new','#35b65d'],['missing::a','r1::a','new','#35b65d'],
  ['bb1::hole-a-0','r1::a','new','#35b65d'],['a1::d13','r1::a','w1','#35b65d'],
  ['a1::d13','r1::a','new','bad']]){
  assert.equal(connectSchematicTerminals(p,from,to,id,color).ok,false);
 }
 assert.deepEqual(p,before);
});

test('schematic edit respects inserted breadboard contacts and ideal switch equivalence',()=>{
 const p=blankProject();
 p.parts=[{id:'bb',kind:'breadboard',x:0,y:0,rotation:0},
  {id:'r1',kind:'resistor',x:0,y:0,rotation:0},{id:'r2',kind:'resistor',x:0,y:0,rotation:0},
  {id:'s',kind:'switch',x:0,y:0,rotation:0,closed:true}];
 p.insertions=[{componentId:'r1',pinId:'a',boardId:'bb',holeId:'hole-a-3'},{componentId:'r2',pinId:'a',boardId:'bb',holeId:'hole-e-3'}];
 assert.equal(connectSchematicTerminals(p,'r1::a','r2::a','new','#35b65d').ok,false);
 assert.equal(connectSchematicTerminals(p,'s::a','s::b','new','#35b65d').ok,false);
 assert.equal(connectSchematicTerminals(p,'r1::a','r2::b','new','#35b65d').ok,true);
});
