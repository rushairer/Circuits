import test from 'node:test';
import assert from 'node:assert/strict';
import {blankProject,validProject} from '../.test-dist/model.js';
import {snapPartToBreadboard,reconcileInsertions} from '../.test-dist/core/placement.js';
import {buildNetlist} from '../.test-dist/core/netlist.js';
import {compileUnoCircuitPreview} from '../.test-dist/core/gpio-preview.js';
const fixture=()=>({...blankProject(),parts:[
 {id:'board',kind:'breadboard',x:0,y:0,rotation:0},
 {id:'pb',kind:'pushbutton',x:30,y:32,rotation:0}
],wires:[]});
const mount=()=>snapPartToBreadboard(fixture(),'pb');
const ep=(componentId,pinId)=>({componentId,pinId});
test('legacy geometry alone does not mount; explicit placement fits four distinct main holes',()=>{
 const p=fixture(),before=structuredClone(p);
 assert.equal(reconcileInsertions(p).insertions.length,0);
 const q=snapPartToBreadboard(p,'pb');
 assert.deepEqual(p,before);assert.ok(validProject(q));
 assert.deepEqual(q.insertions.map(i=>[i.pinId,i.holeId]),[
  ['a','hole-d-0'],['a2','hole-a-0'],['b','hole-d-6'],['b2','hole-a-6']
 ]);
 assert.deepEqual(reconcileInsertions(q),q);
 const open=buildNetlist(q),held=buildNetlist(q,new Set(['pb']));
 assert.equal(open.netOf(ep('pb','a')),open.netOf(ep('board','hole-a-0')));
 assert.notEqual(open.netOf(ep('pb','a')),open.netOf(ep('pb','b')));
 assert.equal(held.netOf(ep('board','hole-a-0')),held.netOf(ep('board','hole-a-6')));
 assert.deepEqual(q.wires,[]);
});
test('incompatible rotation, partial overlap, movement and board deletion release all contacts',()=>{
 const p=mount(),move=(x,y,rotation)=>({...p,parts:p.parts.map(t=>t.id==='pb'?{...t,x,y,rotation}:t)});
 for(const q of [move(28,29,90),move(28,-30,0),move(900,900,0)])
  assert.equal(snapPartToBreadboard(q,'pb').insertions.length,0);
 assert.equal(reconcileInsertions({...p,parts:p.parts.filter(t=>t.id!=='board')}).insertions.length,0);
 assert.equal(snapPartToBreadboard(move(28,29,180),'pb').insertions.length,4);
 const together={...p,parts:p.parts.map(t=>({...t,x:t.x+80,y:t.y+40}))};
 assert.deepEqual(reconcileInsertions(together).insertions,p.insertions);
});
test('import rejects partial, duplicate-hole, rail and mixed-board mounts',()=>{
 const p=mount(),bad=changes=>({...p,insertions:changes});
 assert.equal(validProject(bad(p.insertions.slice(1))),false);
 assert.equal(validProject(bad(p.insertions.map((i,n)=>n===1?{...i,holeId:p.insertions[0].holeId}:i))),false);
 assert.equal(validProject(bad(p.insertions.map((i,n)=>n===1?{...i,holeId:'top-plus-0'}:i))),false);
 assert.equal(validProject({...bad(p.insertions.map((i,n)=>n===1?{...i,boardId:'other'}:i)),parts:[...p.parts,{...p.parts[0],id:'other'}]}),false);
});
test('board-only button contacts drive fixed Arduino pull-up branch via board wiring',()=>{
 const p=mount();
 p.parts.push({id:'uno',kind:'arduino',x:500,y:300,rotation:0});
 p.wires=[{id:'w1',from:ep('uno','a0'),to:ep('board','hole-b-0'),color:'#35b65d'},
 {id:'w2',from:ep('uno','gnd'),to:ep('board','hole-b-6'),color:'#35b65d'}];
 p.code='void setup(){pinMode(A0,INPUT_PULLUP);pinMode(6,OUTPUT);}void loop(){if(digitalRead(A0)==LOW){digitalWrite(6,HIGH);}else{digitalWrite(6,LOW);}delay(10);}';
 const before=structuredClone(p),open=compileUnoCircuitPreview(p),held=compileUnoCircuitPreview(p,new Set(['pb']));
 assert.ok(open.ok,open.reason);assert.ok(held.ok,held.reason);
 assert.equal(open.inputBranch.inputHigh,true);assert.equal(held.inputBranch.inputHigh,false);
 assert.deepEqual(p,before);
});
