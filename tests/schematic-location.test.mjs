import test from 'node:test';
import assert from 'node:assert/strict';
import {blankProject,demo} from '../.test-dist/model.js';
import {createSchematic} from '../.test-dist/core/schematic.js';
import {schematicNetLocation} from '../.test-dist/core/schematic-location.js';

const netOf=(project,id,pin)=>createSchematic(project).components.find(p=>p.id===id).terminals.find(t=>t.pinId===pin).netId;
test('physical network location uses exact wire and terminal identity without changing project',()=>{
 const project=demo(),before=structuredClone(project);
 const id=netOf(project,'r1','a'),focus=schematicNetLocation(project,id);
 assert.deepEqual([...focus.wireIds],['w1']);
 assert.deepEqual([...focus.terminalKeys].sort(),['b1::positive','r1::a']);
 assert.deepEqual([...focus.partIds].sort(),['b1','r1']);
 assert.equal(schematicNetLocation(project,'NC'),null);
 assert.equal(schematicNetLocation(project,'N999'),null);
 assert.deepEqual(project,before);
});

test('physical location expands breadboard strips and split rails, including inserted leads, not crossings',()=>{
 const project=blankProject();
 project.parts=[{id:'bb',kind:'breadboard',x:0,y:0,rotation:0},
  ...['r1','r2','r3'].map((id,i)=>({id,kind:'resistor',x:100+i*200,y:400,rotation:0,value:330}))];
 project.insertions=[{componentId:'r1',pinId:'a',boardId:'bb',holeId:'hole-a-3'}];
 const wire=(id,from,pin,to,hole)=>({id,from:{componentId:from,pinId:pin},to:{componentId:to,pinId:hole},color:'#35b65d',bends:[{x:150,y:150}]});
 project.wires=[wire('w1','bb','hole-e-3','bb','top-plus-0'),wire('w2','r2','a','bb','top-plus-10'),wire('w3','r3','a','bb','top-plus-11')];
 const focus=schematicNetLocation(project,netOf(project,'r1','a'));
 assert.deepEqual([...focus.wireIds],['w1','w2']);
 assert.deepEqual([...focus.partIds].sort(),['bb','r1','r2']);
 assert.equal(focus.terminalKeys.size,18);
 assert.ok(focus.terminalKeys.has('bb::hole-c-3'));
 assert.ok(focus.terminalKeys.has('bb::top-plus-7'));
 for(const key of ['bb::hole-f-3','bb::hole-a-4','bb::top-plus-11','bb::plus','r3::a','r1::b'])
   assert.equal(focus.terminalKeys.has(key),false,key);
});

test('ideal switch joins physical terminals but resistive switch remains separate; no-wire net is supported',()=>{
 const p=blankProject();
 p.parts=[{id:'s',kind:'switch',x:0,y:0,rotation:0,closed:true}];
 const focus=schematicNetLocation(p,netOf(p,'s','a'));
 assert.deepEqual([...focus.terminalKeys],['s::a','s::b']);
 assert.equal(focus.wireIds.size,0);
 p.parts[0].contactOhms=10;
 assert.equal(schematicNetLocation(p,focus.id),null);
});
