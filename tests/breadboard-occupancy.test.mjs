import test from 'node:test';
import assert from 'node:assert/strict';
import { detectInsertions, reconcileInsertions, snapPartToBreadboard, hasBreadboardContactConflict } from '../.test-dist/core/placement.js';
import { buildNetlist } from '../.test-dist/core/netlist.js';
import { validProject } from '../.test-dist/model.js';

const board={id:'board',kind:'breadboard',x:0,y:0,rotation:0};
const resistor={id:'r',kind:'resistor',x:28,y:37,rotation:0};
const led={id:'l',kind:'led',x:28,y:2,rotation:0};
const button={id:'pb',kind:'pushbutton',x:28,y:29,rotation:0};
const project=(parts,insertions=[])=>({schemaVersion:2,name:'Occupancy',parts,wires:[],code:'',insertions});
const contacts=(p,id)=>p.insertions.filter(i=>i.componentId===id);
const hole=(p,id,pin)=>contacts(p,id).find(i=>i.pinId===pin)?.holeId;
const exclusive=p=>assert.equal(new Set(p.insertions.map(i=>i.boardId+'::'+i.holeId)).size,p.insertions.length);

test('existing lead wins over earlier part in array; releasing the owner frees the socket',()=>{
 const original=reconcileInsertions(project([board,resistor]));
 assert.equal(hole(original,'r','a'),'hole-a-0');
 const overlap={...original,parts:[board,led,resistor]};
 const snapshot=structuredClone(overlap);
 const next=reconcileInsertions(overlap);
 assert.deepEqual(overlap,snapshot);
 assert.equal(hole(next,'r','a'),'hole-a-0');
 assert.equal(hole(next,'l','anode'),undefined);
 assert.equal(hole(next,'l','cathode'),'hole-a-6');
 assert.equal(hasBreadboardContactConflict(next,'l'),true);
 assert.equal(hasBreadboardContactConflict(next,'r'),false);
 const net=buildNetlist(next),node=(componentId,pinId)=>net.netOf({componentId,pinId});
 assert.equal(node('r','a'),node('board','hole-a-0'));
 assert.notEqual(node('l','anode'),node('board','hole-a-0'));
 assert.equal(node('l','cathode'),node('board','hole-a-6'));
 exclusive(next);
 assert.deepEqual(reconcileInsertions(next),next);
 const released=reconcileInsertions({...next,parts:[board,led,{...resistor,y:300}]});
 assert.equal(hole(released,'l','anode'),'hole-a-0');
 assert.equal(contacts(released,'r').length,0);
 exclusive(released);
});

test('legacy overlapping explicit contacts remain importable and normalize deterministically',()=>{
 const r=reconcileInsertions(project([board,resistor]));
 const l=reconcileInsertions(project([board,led]));
 const legacy=project([board,resistor,led],[...l.insertions,...r.insertions]);
 assert.ok(validProject(legacy));
 const next=reconcileInsertions(legacy);
 assert.equal(hole(next,'r','a'),'hole-a-0');
 assert.equal(hole(next,'l','anode'),undefined);
 assert.ok(validProject(next));
 exclusive(next);
 assert.deepEqual(reconcileInsertions(next),next);
});

test('single-part snapping cannot claim another lead; distinct holes on the same strip remain usable',()=>{
 const p=reconcileInsertions(project([board,resistor]));
 const moved={...p,parts:[board,resistor,{...led,x:29}]};
 const next=snapPartToBreadboard(moved,'l');
 assert.equal(hole(next,'r','a'),'hole-a-0');
 assert.equal(hole(next,'l','anode'),undefined);
 assert.equal(hole(next,'l','cathode'),'hole-a-6');
 exclusive(next);
 const adjacent=snapPartToBreadboard({...p,parts:[board,resistor,{...led,y:11}]},'l');
 assert.equal(hole(adjacent,'l','anode'),'hole-b-0');
 assert.equal(hole(adjacent,'r','a'),'hole-a-0');
 exclusive(adjacent);
});

test('four-pin button mount is atomic and retained mounts win over newly placed leads',()=>{
 const occupied=reconcileInsertions(project([board,resistor,button]));
 const rejected=snapPartToBreadboard(occupied,'pb',1);
 assert.equal(contacts(rejected,'pb').length,0);
 assert.equal(hasBreadboardContactConflict(rejected,'pb'),true);
 assert.equal(hole(rejected,'r','a'),'hole-a-0');
 const mounted=snapPartToBreadboard(project([board,button]),'pb',1);
 assert.deepEqual(contacts(mounted,'pb').map(i=>i.holeId),['hole-d-0','hole-a-0','hole-d-6','hole-a-6']);
 const overlap=reconcileInsertions({...mounted,parts:[board,resistor,button]});
 assert.equal(contacts(overlap,'pb').length,4);
 assert.equal(hole(overlap,'r','a'),undefined);
 exclusive(overlap);
 // Move the retained button off-board; none of its pins may stay connected.
 const removed=reconcileInsertions({...overlap,parts:[board,resistor,{...button,y:300}]});
 assert.equal(contacts(removed,'pb').length,0);
 assert.equal(hole(removed,'r','a'),'hole-a-0');
});

test('occupancy is per board and physical hole, not per wire or conductive strip',()=>{
 const second={...board,id:'board2',x:500};
 const r2={...resistor,id:'r2',x:528};
 const p=project([board,second,resistor,r2]);
 p.wires=[{id:'w',from:{componentId:'board',pinId:'hole-a-0'},to:{componentId:'board',pinId:'hole-b-0'},color:'#35b65d'}];
 const next=reconcileInsertions(p);
 assert.equal(hole(next,'r','a'),'hole-a-0');
 assert.equal(hole(next,'r2','a'),'hole-a-0');
 assert.equal(contacts(next,'r2')[0].boardId,'board2');
 assert.deepEqual(next.wires,p.wires);
 exclusive(next);
 assert.deepEqual(detectInsertions(next),next.insertions);
});
