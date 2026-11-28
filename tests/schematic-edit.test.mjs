import test from 'node:test';
import assert from 'node:assert/strict';
import {blankProject,demo,validProject} from '../.test-dist/model.js';
import {buildNetlist} from '../.test-dist/core/netlist.js';
import {connectSchematicTerminals,deleteSchematicWire,reconnectSchematicWire} from '../.test-dist/core/schematic-edit.js';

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

test('delete one stored wire without deleting an alternate path or any contacts',()=>{
 const p=demo();
 p.wires.push({id:'via1',from:{componentId:'b1',pinId:'positive'},to:{componentId:'bb1',pinId:'hole-a-3'},color:'#35b65d'},
 {id:'via2',from:{componentId:'bb1',pinId:'hole-e-3'},to:{componentId:'r1',pinId:'a'},color:'#35b65d'});
 const before=structuredClone(p),r=deleteSchematicWire(p,'w1');
 assert.equal(r.ok,true);assert.deepEqual(p,before);
 assert.deepEqual(r.project.wires,p.wires.filter(w=>w.id!=='w1'));
 assert.equal(r.project.parts,p.parts);assert.equal(r.project.insertions,p.insertions);
 const net=buildNetlist(r.project);
 assert.equal(net.netOf({componentId:'b1',pinId:'positive'}),net.netOf({componentId:'r1',pinId:'a'}));
 assert.equal(deleteSchematicWire(r.project,'w1').ok,false);
});
test('reconnect exactly one endpoint and preserve identity, style, bends and unrelated wires',()=>{
 const p=demo();
 Object.assign(p.wires[0],{type:'hookup',routing:'horizontal',autoAvoid:true,bends:[{x:220,y:210}]});
 const before=structuredClone(p),r=reconnectSchematicWire(p,'w1','to','a1::d13');
 assert.equal(r.ok,true);assert.deepEqual(p,before);
 assert.deepEqual(r.project.wires[0],{...p.wires[0],to:{componentId:'a1',pinId:'d13'}});
 assert.deepEqual(r.project.wires.slice(1),p.wires.slice(1));assert.ok(validProject(r.project));
 const net=buildNetlist(r.project);
 assert.equal(net.netOf({componentId:'b1',pinId:'positive'}),net.netOf({componentId:'a1',pinId:'d13'}));
 assert.notEqual(net.netOf({componentId:'b1',pinId:'positive'}),net.netOf({componentId:'r1',pinId:'a'}));
});
test('retarget checks remaining graph rather than rejecting the old wire equivalence class',()=>{
 const p=demo();
 p.wires.push({id:'branch',from:{componentId:'r1',pinId:'a'},to:{componentId:'a1',pinId:'d13'},color:'#35b65d'});
 assert.equal(reconnectSchematicWire(p,'w1','to','a1::d13').ok,true);
 p.wires.push({id:'via1',from:{componentId:'b1',pinId:'positive'},to:{componentId:'bb1',pinId:'hole-a-3'},color:'#35b65d'},
 {id:'via2',from:{componentId:'bb1',pinId:'hole-e-3'},to:{componentId:'a1',pinId:'d13'},color:'#35b65d'});
 const before=structuredClone(p);
 for(const [id,side,target] of [['w1','to','a1::d13'],['w1','to','r1::a'],['w1','to','b1::positive'],
 ['missing','to','a1::d13'],['w1','wrong','a1::d13'],['w1','to','bb1::hole-a-3'],['w1','to','N1']]){
  assert.equal(reconnectSchematicWire(p,id,side,target).ok,false);
 }
 assert.deepEqual(p,before);
});
