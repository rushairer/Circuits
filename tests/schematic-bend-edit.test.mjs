import {test} from 'node:test';
import assert from 'node:assert/strict';
import {demo,validProject} from '../.test-dist/model.js';
import {createSchematic} from '../.test-dist/core/schematic.js';
import {enableManualSchematic,resetManualSchematic,moveSchematicComponent} from '../.test-dist/core/schematic-layout.js';
import {editSchematicBend,editSchematicBendAt,schematicBendDragOrigin,parseSchematicVia} from '../.test-dist/core/schematic-bend-edit.js';
import {routeManualSchematic} from '../.test-dist/core/schematic-manual-routing.js';
import {schematicSvg,manualSchematicPreview} from '../.test-dist/ui/schematic-panel.js';

function fixture(){
 const original=demo();
 original.parts=original.parts.slice(0,2);original.wires=original.wires.slice(0,1);
 return {original,manual:enableManualSchematic(original,createSchematic(original))};
}
test('one stored real-pin corner is orthogonal, independent, exported and reversible',()=>{
 const {original,manual}=fixture(),diagram=createSchematic(manual);
 const point={x:451,y:245},next=editSchematicBend(manual,diagram,'b1','positive',point);
 assert.ok(next);assert.ok(validProject(next));
 assert.deepEqual(next.parts[0].schematicBends,[{pinId:'positive',...point}]);
 assert.deepEqual(next.wires,original.wires);
 assert.deepEqual(next.parts.map(({schematicBends,...p})=>p),manual.parts);
 const updated=createSchematic(JSON.parse(JSON.stringify(next))),r=routeManualSchematic(updated);
 assert.deepEqual(r.unroutedNetIds,[]);
 const path=r.paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.ok(path.points.some(p=>p.x===point.x&&p.y===point.y));
 assert.ok(path.points.slice(1).every((p,i)=>p.x===path.points[i].x||p.y===path.points[i].y));
 assert.match(schematicSvg(updated),/data-route-terminal="b1::positive"/);
 assert.ok(schematicSvg(updated).includes(manualSchematicPreview(updated).routes));
 assert.equal(editSchematicBend(next,updated,'b1','positive',point),next);
 assert.deepEqual(editSchematicBend(next,updated,'b1','positive',null),manual);
 assert.deepEqual(resetManualSchematic(next),original);
});
test('invalid, NC and obstructed edits are atomic; imported values are bounded',()=>{
 const {manual}=fixture(),d=createSchematic(manual),before=structuredClone(manual);
 for(const p of [{x:100,y:245},{x:500,y:160},{x:451,y:155},{x:451,y:NaN},{x:451,y:100000}])
  assert.equal(editSchematicBend(manual,d,'b1','positive',p),null);
 assert.equal(editSchematicBend(manual,d,'b1','negative',{x:451,y:245}),null);
 assert.deepEqual(manual,before);
 const bad=structuredClone(manual);bad.parts[0].schematicBends=[{pinId:'bogus',x:451,y:245}];
 assert.equal(validProject(bad),false);
 bad.parts[0].schematicBends=[{pinId:'positive',x:451,y:245},{pinId:'positive',x:451,y:246}];
 assert.equal(validProject(bad),false);
});
test('moving a component can invalidate a stored corner; reset recovers without changing connectivity',()=>{
 const {manual}=fixture(),d=createSchematic(manual);
 const next=editSchematicBend(manual,d,'b1','positive',{x:451,y:245});
 assert.ok(next);
 const moved=moveSchematicComponent(next,createSchematic(next),'b1',{x:200,y:300});
 assert.ok(moved);
 const projection=createSchematic(moved);
 assert.ok(routeManualSchematic(projection).unroutedNetIds.includes(projection.components.find(c=>c.id==='b1').terminals[0].netId));
 const reset=editSchematicBend(moved,projection,'b1','positive',null);
 assert.ok(reset);assert.deepEqual(reset.wires,manual.wires);
 assert.equal(reset.parts[0].schematicBends,undefined);
});

test('selected routed terminal has an unstored escape seed; creation uses the canonical validator',()=>{
 const {manual}=fixture(),d=createSchematic(manual);
 const origin=schematicBendDragOrigin(d,'b1','positive','b1');
 assert.deepEqual(origin,{x:451,y:155});
 assert.equal(schematicBendDragOrigin(d,'b1','positive','r1'),null);
 assert.equal(schematicBendDragOrigin(d,'b1','negative','b1'),null);
 assert.equal(schematicBendDragOrigin(createSchematic(demo()),'b1','positive','b1'),null);
 assert.equal(editSchematicBend(manual,d,'b1','positive',origin),null);
 const next=editSchematicBend(manual,d,'b1','positive',{x:origin.x,y:origin.y+90});
 assert.ok(next);assert.deepEqual(next.wires,manual.wires);
 assert.deepEqual(schematicBendDragOrigin(createSchematic(next),'b1','positive',''),{x:451,y:245});
 assert.equal(manual.parts[0].schematicBends,undefined);
});

test('ordered additional corners are persisted, constrained and preserved by first-handle edits',()=>{
 const {manual}=fixture(),d=createSchematic(manual);
 const first={x:451,y:245},via=[{x:600,y:260},{x:720,y:280}];
 const next=editSchematicBend(manual,d,'b1','positive',first,via);
 assert.ok(next);assert.ok(validProject(next));
 assert.deepEqual(next.parts[0].schematicBends,[{pinId:'positive',...first,via}]);
 const loaded=createSchematic(JSON.parse(JSON.stringify(next)));
 const path=routeManualSchematic(loaded).paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.ok(path);let i=-1;
 for(const p of [first,...via]){i=path.points.findIndex((q,j)=>j>i&&q.x===p.x&&q.y===p.y);assert.ok(i>=0);}
 assert.ok(path.points.slice(1).every((p,i)=>p.x===path.points[i].x||p.y===path.points[i].y));
 assert.match(schematicSvg(loaded),/L600 260.*L720 280/);
 const moved=editSchematicBend(next,loaded,'b1','positive',{x:451,y:255});
 assert.ok(moved);assert.deepEqual(moved.parts[0].schematicBends[0].via,via);
 assert.deepEqual(moved.wires,manual.wires);
 assert.equal(editSchematicBend(next,loaded,'b1','positive',first,via),next);
 assert.equal(editSchematicBend(next,loaded,'b1','positive',first,[{x:500,y:160}]),null);
 assert.equal(editSchematicBend(next,loaded,'b1','positive',first,[{x:450,y:260}]),null);
 const malformed=structuredClone(next);malformed.parts[0].schematicBends[0].via=[{x:600,y:260},{x:600,y:280}];
 assert.equal(validProject(malformed),false);
 const cleared=editSchematicBend(next,loaded,'b1','positive',first,[]);
 assert.ok(cleared);assert.deepEqual(cleared.parts[0].schematicBends,[{pinId:'positive',...first}]);
 assert.deepEqual(editSchematicBend(next,loaded,'b1','positive',null),manual);
});
test('additional-corner text parser rejects malformed or excessive lists',()=>{
 assert.deepEqual(parseSchematicVia(' 600,260; 720,280 '),[{x:600,y:260},{x:720,y:280}]);
 assert.deepEqual(parseSchematicVia(' '),[]);
 for(const text of ['600,','600,260;','600,260;700,280;800,300;900,320','NaN,10','1.5,2','-5,2'])assert.equal(parseSchematicVia(text),null);
});

test('indexed corner edits retain siblings, reject unsafe promotion and preserve real wires',()=>{
 const {manual}=fixture(),d=createSchematic(manual);
 const first={x:451,y:245},via=[{x:600,y:260},{x:720,y:280}];
 const next=editSchematicBend(manual,d,'b1','positive',first,via);
 assert.ok(next);
 const diagram=createSchematic(next);
 assert.deepEqual(schematicBendDragOrigin(diagram,'b1','positive','',1),via[0]);
 assert.deepEqual(schematicBendDragOrigin(diagram,'b1','positive','',2),via[1]);
 assert.equal(schematicBendDragOrigin(diagram,'b1','positive','',3),null);
 const moved=editSchematicBendAt(next,diagram,'b1','positive',1,{x:600,y:270});
 assert.ok(moved);
 assert.deepEqual(moved.parts[0].schematicBends,[{pinId:'positive',...first,via:[{x:600,y:270},via[1]]}]);
 assert.ok(validProject(moved));
 assert.deepEqual(moved.wires,manual.wires);
 const projection=createSchematic(moved);
 assert.ok(routeManualSchematic(projection).paths.find(p=>p.componentId==='b1'&&p.pinId==='positive').points.some(p=>p.x===600&&p.y===270));
 for(const index of [-1,3,1.5,NaN])assert.equal(editSchematicBendAt(next,diagram,'b1','positive',index,first),null);
 assert.equal(editSchematicBendAt(next,diagram,'b1','positive',1,{x:721,y:270}),null);
 assert.equal(editSchematicBendAt(next,diagram,'b1','positive',0,null),null);
 const removed=editSchematicBendAt(moved,projection,'b1','positive',1,null);
 assert.ok(removed);assert.deepEqual(removed.parts[0].schematicBends,[{pinId:'positive',...first,via:[via[1]]}]);
 const single=editSchematicBendAt(removed,createSchematic(removed),'b1','positive',1,null);
 assert.ok(single);assert.deepEqual(single.parts[0].schematicBends,[{pinId:'positive',...first}]);
 assert.deepEqual(editSchematicBendAt(single,createSchematic(single),'b1','positive',0,null),manual);
 assert.deepEqual(next.parts[0].schematicBends,[{pinId:'positive',...first,via}]);
});

test('selected routed tail exposes an unstored append seed and appends atomically',()=>{
 const {manual}=fixture(),d=createSchematic(manual);
 const first={x:451,y:245};
 const one=editSchematicBend(manual,d,'b1','positive',first);
 assert.ok(one);
 const layout=createSchematic(one);
 const seed=schematicBendDragOrigin(layout,'b1','positive','b1',1);
 assert.ok(seed);assert.equal(seed.y,245);assert.ok(seed.x>first.x);
 assert.equal(schematicBendDragOrigin(layout,'b1','positive','r1',1),null);
 assert.equal(schematicBendDragOrigin(layout,'b1','positive','b1',2),null);
 const corner={x:seed.x,y:265};
 const two=editSchematicBendAt(one,layout,'b1','positive',1,corner);
 assert.ok(two);assert.ok(validProject(two));
 assert.deepEqual(two.parts[0].schematicBends,[{pinId:'positive',...first,via:[corner]}]);
 assert.deepEqual(two.wires,one.wires);
 assert.deepEqual(one.parts[0].schematicBends,[{pinId:'positive',...first}]);
 assert.equal(editSchematicBendAt(one,layout,'b1','positive',1,null),null);
 assert.equal(editSchematicBendAt(one,layout,'b1','positive',1,{x:450,y:265}),null);
 const path=routeManualSchematic(createSchematic(two)).paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.ok(path.points.some(p=>p.x===corner.x&&p.y===corner.y));
 const full=editSchematicBend(one,layout,'b1','positive',first,[{x:600,y:260},{x:720,y:280},{x:800,y:290}]);
 assert.ok(full);
 const fullLayout=createSchematic(full);
 assert.equal(schematicBendDragOrigin(fullLayout,'b1','positive','b1',4),null);
 assert.equal(editSchematicBendAt(full,fullLayout,'b1','positive',4,{x:820,y:300}),null);
});

test('internal segment grips use exact routed legs and reject ambiguous targets',async()=>{
 const {schematicSegmentGrips,constrainSchematicSegmentPoint}=await import('../.test-dist/core/schematic-segment-grips.js');
 const a={x:451,y:245},b={x:600,y:300},elbow={x:600,y:245};
 const path=[{x:436,y:155},{x:451,y:155},a,elbow,b,{x:900,y:300}];
 const expected=[{index:0,axis:'vertical',center:{x:451,y:200}},{index:0,axis:'horizontal',center:{x:525.5,y:245}},{index:1,axis:'vertical',center:{x:600,y:272.5}}];
 assert.deepEqual(schematicSegmentGrips(path,[a,b],[],[]),expected);
 assert.deepEqual(schematicSegmentGrips(path,[a,b],[expected[1].center],[]),[expected[0],expected[2]]);
 assert.deepEqual(schematicSegmentGrips(path,[a,b],[],[[{x:525,y:200},{x:525,y:300}]]),[expected[0],expected[2]]);
 assert.deepEqual(schematicSegmentGrips(path,[a,b],[],[[elbow,b]]),[expected[0],expected[1]]);
 assert.deepEqual(schematicSegmentGrips([a,b],[a,b],[],[]),[]);
 assert.deepEqual(schematicSegmentGrips(path,[a],[],[]),[expected[0],expected[1]]);
 assert.deepEqual(schematicSegmentGrips(path,[a],[expected[0].center],[]),[expected[1]]);
 assert.deepEqual(schematicSegmentGrips(path,[a],[],[[{x:430,y:200},{x:470,y:200}]]),[expected[1]]);
 assert.deepEqual(schematicSegmentGrips([{x:436,y:155},{x:451,y:155},{x:451,y:175}],[{x:451,y:175}],[],[]),[]);
 assert.deepEqual(schematicSegmentGrips([{x:436,y:155},{x:452,y:155},a],[a],[],[]),[]);
 assert.deepEqual(schematicSegmentGrips(path,[],[],[]),[]);
 assert.deepEqual(constrainSchematicSegmentPoint(a,{x:471,y:265},'horizontal'),{x:451,y:265});
 assert.deepEqual(constrainSchematicSegmentPoint(b,{x:620,y:280},'vertical'),{x:620,y:300});
 const {manual}=fixture(),first=editSchematicBend(manual,createSchematic(manual),'b1','positive',a,[{x:600,y:260}]);
 assert.ok(first);
 const d=createSchematic(first),r=routeManualSchematic(d);
 const own=r.paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.ok(own);
 const grip=schematicSegmentGrips(own.points,[a,{x:600,y:260}],r.junctions.concat(r.crossings),r.paths.filter(p=>p!==own).map(p=>p.points)).find(g=>g.axis==='horizontal');
 assert.ok(grip);
 const moved=editSchematicBendAt(first,d,'b1','positive',grip.index,constrainSchematicSegmentPoint(a,{x:471,y:265},grip.axis));
 assert.ok(moved);assert.ok(validProject(moved));assert.deepEqual(moved.wires,first.wires);
 assert.deepEqual(moved.parts[0].schematicBends,[{pinId:'positive',x:451,y:265,via:[{x:600,y:260}]}]);
});


test('the authored entry detour slides with only one corner and preserves real pins',async()=>{
 const {schematicSegmentGrips,constrainSchematicSegmentPoint}=await import('../.test-dist/core/schematic-segment-grips.js');
 const {manual}=fixture(),first={x:451,y:245};
 const one=editSchematicBend(manual,createSchematic(manual),'b1','positive',first);
 assert.ok(one);
 const d=createSchematic(one),r=routeManualSchematic(d);
 const own=r.paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.ok(own);
 const grip=schematicSegmentGrips(own.points,[first],r.junctions.concat(r.crossings),r.paths.filter(p=>p!==own).map(p=>p.points)).find(g=>g.axis==='vertical');
 assert.ok(grip);assert.equal(grip.index,0);
 const moved=editSchematicBendAt(one,d,'b1','positive',0,constrainSchematicSegmentPoint(first,{x:471,y:265},grip.axis));
 assert.ok(moved);assert.ok(validProject(moved));
 assert.deepEqual(moved.parts[0].schematicBends,[{pinId:'positive',x:471,y:245}]);
 assert.deepEqual(moved.wires,one.wires);
 const updated=routeManualSchematic(createSchematic(moved)).paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.ok(updated);
 assert.deepEqual(updated.points.slice(0,3),[own.points[0],{x:471,y:own.points[0].y},{x:471,y:245}]);
 assert.deepEqual(updated.points.at(-1),own.points.at(-1));
 assert.equal(editSchematicBendAt(one,d,'b1','positive',0,{x:431,y:245}),null);
 assert.deepEqual(one.parts[0].schematicBends,[{pinId:'positive',...first}]);
});


test('horizontal tail grip uses the exact final dogleg and avoids the append seed',async()=>{
 const {schematicSegmentGrips:g}=await import('../.test-dist/core/schematic-segment-grips.js');
 const pin={x:436,y:155},escape={x:451,y:155},a={x:451,y:245},b={x:600,y:300};
 const path=[pin,escape,a,{x:600,y:245},b,{x:900,y:300}];
 const expected=g(path,[a,b],[],[]);
 const tail=[...path,{x:900,y:118},{x:940,y:118}];
 const grip=x=>({index:1,axis:'horizontal',center:{x,y:300}});
 assert.deepEqual(g(tail,[a,b],[],[]),[...expected,grip(750)]);
 assert.deepEqual(g(tail,[a,b],[{x:750,y:300}],[]),[...expected,grip(700)]);
 assert.deepEqual(g(tail,[a,b],[{x:750,y:300},{x:700,y:300}],[]),[...expected,grip(800)]);
 assert.deepEqual(g(tail,[a,b],[{x:750,y:300}],[[{x:680,y:300},{x:820,y:300}]]),expected);
 assert.deepEqual(g(tail,[a,b],[{x:750,y:300},{x:700,y:300},{x:800,y:300}],[]),expected);
 assert.deepEqual(g([...path,{x:900,y:118},{x:900,y:140}],[a,b],[],[]),expected);
 assert.deepEqual(g([...path.slice(0,-1),{x:630,y:300},{x:630,y:118},{x:940,y:118}],[a,b],[],[]),expected);
 const one=[pin,escape,a,{x:751,y:245},{x:751,y:118},{x:790,y:118}];
 assert.deepEqual(g(one,[a],[{x:601,y:245}],[]),[expected[0],{index:0,axis:'horizontal',center:{x:551,y:245}}]);
});

test('horizontal tail edit changes only the last authored Y, keeps endpoints and rejects invalid edits',async()=>{
 const {schematicSegmentGrips,constrainSchematicSegmentPoint}=await import('../.test-dist/core/schematic-segment-grips.js');
 const {manual}=fixture(),first={x:451,y:245},last={x:600,y:260};
 const two=editSchematicBend(manual,createSchematic(manual),'b1','positive',first,[last]);
 assert.ok(two);
 const d=createSchematic(two),r=routeManualSchematic(d);
 const own=r.paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.ok(own);
 const seed=schematicBendDragOrigin(d,'b1','positive','b1',2);
 assert.ok(seed);
 const grip=schematicSegmentGrips(own.points,[first,last],[seed,...r.junctions,...r.crossings],r.paths.filter(p=>p!==own).map(p=>p.points)).find(g=>g.axis==='horizontal'&&g.index===1);
 assert.ok(grip);
 const moved=editSchematicBendAt(two,d,'b1','positive',1,constrainSchematicSegmentPoint(last,{x:620,y:280},grip.axis));
 assert.ok(moved);assert.ok(validProject(moved));
 assert.deepEqual(moved.parts[0].schematicBends,[{pinId:'positive',...first,via:[{x:600,y:280}]}]);
 assert.deepEqual(moved.wires,two.wires);
 const updated=routeManualSchematic(createSchematic(moved)).paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.ok(updated);
 assert.deepEqual(updated.points[0],own.points[0]);
 assert.deepEqual(updated.points.at(-1),own.points.at(-1));
 assert.equal(editSchematicBendAt(two,d,'b1','positive',1,{x:600,y:100000}),null);
 assert.deepEqual(two.parts[0].schematicBends,[{pinId:'positive',...first,via:[last]}]);
});


test('optional approach grip is independent of authored corners and rejects shared legs',async()=>{
 const {schematicSegmentGrips:g}=await import('../.test-dist/core/schematic-segment-grips.js');
 const a={x:451,y:245},path=[{x:436,y:155},{x:451,y:155},a,{x:762,y:245},{x:762,y:118},{x:770,y:118}];
 const approach=(blocked=[],others=[])=>g(path,[a],blocked,others,true).find(g=>g.kind==='approach');
 assert.deepEqual(approach(),{index:-1,axis:'vertical',center:{x:762,y:181.5},kind:'approach'});
 assert.equal(g(path,[a],[],[]).some(g=>g.kind==='approach'),false);
 assert.equal(approach([],[[{x:762,y:120},{x:762,y:140}]]),undefined);
 assert.equal(approach([{x:762,y:181.5},{x:762,y:245-127/3},{x:762,y:245-254/3}]),undefined);
});

test('fixed label approach is schema-compatible, exact, reversible and electrically neutral',async()=>{
 const {editSchematicApproach,schematicApproachDragOrigin}=await import('../.test-dist/core/schematic-bend-edit.js');
 const original=demo();original.parts=original.parts.filter(p=>p.id==='b1'||p.id==='bb1');
 original.wires=[{...original.wires[0],to:{componentId:'bb1',pinId:'top-plus-0'}}];
 const manual=enableManualSchematic(original,createSchematic(original)),first={x:451,y:245};
 const one=editSchematicBend(manual,createSchematic(manual),'b1','positive',first);
 assert.ok(one);
 const d=createSchematic(one),own=routeManualSchematic(d).paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.ok(own);
 const lane=own.points.at(-2).x;
 assert.equal(schematicApproachDragOrigin(d,'b1','positive','b1').x,lane);
 assert.equal(schematicApproachDragOrigin(d,'b1','positive','bb1'),null);
 assert.equal(editSchematicApproach(one,d,'b1','positive',lane),one);
 let moved=null;
 for(const dx of [-10,-20,-30,10,20]){moved=editSchematicApproach(one,d,'b1','positive',lane+dx);if(moved&&moved!==one)break;}
 assert.ok(moved&&moved!==one);
 const bend=moved.parts[0].schematicBends[0],x=bend.approachX;
 assert.ok(validProject(moved));assert.deepEqual(moved.wires,one.wires);
 assert.deepEqual(bend,{pinId:'positive',...first,approachX:x});
 const loaded=createSchematic(JSON.parse(JSON.stringify(moved))),route=routeManualSchematic(loaded).paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.equal(route.points.at(-2).x,x);assert.equal(route.points.at(-3).x,x);
 assert.deepEqual(route.points[0],own.points[0]);assert.deepEqual(route.points.at(-1),own.points.at(-1));
 assert.equal(editSchematicApproach(moved,loaded,'b1','positive',451),null);
 assert.equal(editSchematicApproach(moved,loaded,'b1','positive',100000),null);
 const bad=structuredClone(moved);bad.parts[0].schematicBends[0].approachX=451;
 assert.equal(validProject(bad),false);
 assert.deepEqual(editSchematicApproach(moved,loaded,'b1','positive',null),one);
 assert.deepEqual(resetManualSchematic(moved),resetManualSchematic(one));
});


test('automatic horizontal grips use the real corridor and reject shared or ambiguous strokes',async()=>{
 const {schematicAutomaticGrip:g}=await import('../.test-dist/core/schematic-automatic-grip.js');
 const pin={x:436,y:155},escape={x:451,y:155},lane={x:751,y:155},approach={x:751,y:118},label={x:790,y:118};
 const flat=[pin,escape,lane,approach,label],detour={x:451,y:245};
 assert.deepEqual(g(flat,451,[],[]),{origin:escape,center:{x:601,y:155}});
 assert.deepEqual(g([pin,escape,detour,{x:751,y:245},approach,label],451,[],[]),{origin:detour,center:{x:601,y:245}});
 assert.deepEqual(g(flat,451,[{x:601,y:155}],[]),{origin:escape,center:{x:551,y:155}});
 assert.equal(g(flat,451,[],[[{x:470,y:155},{x:490,y:155}]]),null);
 assert.equal(g(flat,451,[],[[{x:470,y:120},{x:470,y:180}]]),null);
 assert.equal(g(flat,451,[{x:601,y:155},{x:551,y:155},{x:651,y:155}],[]),null);
 assert.equal(g(flat,452,[],[]),null);
 assert.equal(g([pin,escape,{x:470,y:155},{x:470,y:118},label],451,[],[]),null);
 assert.equal(g([pin,escape,lane,{x:752,y:118},label],451,[],[]),null);
 assert.deepEqual(g([pin,escape,{x:451,y:118},approach,label],451,[],[]),{origin:{x:451,y:118},center:{x:601,y:118}});
 assert.deepEqual(g([pin,escape,lane,{x:790,y:155}],451,[],[]),{origin:escape,center:{x:601,y:155}});
});

test('automatic corridor editing authors one real terminal corner and preserves the physical project',async()=>{
 const {schematicAutomaticDragOrigin}=await import('../.test-dist/core/schematic-bend-edit.js');
 const {constrainSchematicSegmentPoint}=await import('../.test-dist/core/schematic-segment-grips.js');
 const original=demo();original.parts=original.parts.filter(p=>p.id==='b1'||p.id==='bb1');
 original.wires=[{...original.wires[0],to:{componentId:'bb1',pinId:'top-plus-0'}}];
 const manual=enableManualSchematic(original,createSchematic(original)),d=createSchematic(manual);
 const origin=schematicAutomaticDragOrigin(d,'b1','positive','b1');
 assert.ok(origin);assert.equal(origin.x,451);
 assert.equal(schematicAutomaticDragOrigin(d,'b1','positive','bb1'),null);
 assert.equal(schematicAutomaticDragOrigin(d,'b1','negative','b1'),null);
 const own=routeManualSchematic(d).paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 const next=editSchematicBendAt(manual,d,'b1','positive',0,constrainSchematicSegmentPoint(origin,{x:471,y:245},'horizontal'));
 assert.ok(next);assert.ok(validProject(next));
 assert.deepEqual(next.parts.find(p=>p.id==='b1').schematicBends,[{pinId:'positive',x:451,y:245}]);
 assert.deepEqual(next.wires,manual.wires);
 const updated=createSchematic(next),route=routeManualSchematic(updated).paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.deepEqual(route.points[0],own.points[0]);assert.deepEqual(route.points.at(-1),own.points.at(-1));
 assert.equal(schematicAutomaticDragOrigin(updated,'b1','positive','b1'),null);
 assert.deepEqual(editSchematicBendAt(next,updated,'b1','positive',0,null),manual);
});


test('automatic vertical entry grip uses the actual detour and rejects ambiguous geometry',async()=>{
 const {schematicAutomaticEntryGrip:g}=await import('../.test-dist/core/schematic-automatic-grip.js');
 const pin={x:436,y:155},escape={x:451,y:155},corner={x:451,y:245},end={x:762,y:245};
 const path=[pin,escape,corner,end,{x:762,y:118},{x:770,y:118}];
 assert.deepEqual(g(path,451,[],[]),{origin:corner,center:{x:451,y:200}});
 assert.deepEqual(g(path,451,[{x:451,y:200}],[]),{origin:corner,center:{x:451,y:185}});
 assert.deepEqual(g(path,451,[{x:451,y:200},{x:451,y:185}],[]),{origin:corner,center:{x:451,y:215}});
 assert.equal(g(path,451,[{x:451,y:200},{x:451,y:185},{x:451,y:215}],[]),null);
 assert.equal(g(path,451,[],[[{x:451,y:160},{x:451,y:170}]]),null);
 assert.equal(g(path,451,[],[[{x:430,y:170},{x:470,y:170}]]),null);
 assert.equal(g(path,451,[],[[{x:460,y:155},{x:460,y:245}]]),null);
 assert.equal(g(path,452,[],[]),null);
 assert.equal(g([pin,escape,{x:451,y:175},{x:762,y:175}],451,[],[]),null);
 assert.equal(g([pin,escape,end],451,[],[]),null);
 assert.deepEqual(g([pin,escape,{x:451,y:118},{x:762,y:118},{x:770,y:118}],451,[],[]),{origin:{x:451,y:118},center:{x:451,y:136.5}});
 assert.equal(g([pin,escape,corner,{x:762,y:240}],451,[],[]),null);
});

test('automatic vertical entry converts to an authored corner without changing its row or electrical wires',async()=>{
 const {schematicAutomaticDragOrigin}=await import('../.test-dist/core/schematic-bend-edit.js');
 const original=demo();original.parts=original.parts.filter(p=>p.id==='b1'||p.id==='bb1');
 original.wires=[{...original.wires[0],to:{componentId:'bb1',pinId:'top-plus-0'}}];
 const manual=enableManualSchematic(original,createSchematic(original)),d=createSchematic(manual);
 const own=routeManualSchematic(d).paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.ok(own);
 const origin=schematicAutomaticDragOrigin(d,'b1','positive','b1',true);
 assert.ok(origin);assert.deepEqual(origin,own.points[2]);
 assert.equal(schematicAutomaticDragOrigin(d,'b1','positive','bb1',true),null);
 const next=editSchematicBendAt(manual,d,'b1','positive',0,{x:origin.x+20,y:origin.y});
 assert.ok(next);assert.ok(validProject(next));assert.deepEqual(next.wires,manual.wires);
 assert.deepEqual(next.parts.find(p=>p.id==='b1').schematicBends,[{pinId:'positive',x:origin.x+20,y:origin.y}]);
 const loaded=createSchematic(JSON.parse(JSON.stringify(next)));
 const route=routeManualSchematic(loaded).paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.deepEqual(route.points.slice(0,3),[own.points[0],{x:origin.x+20,y:own.points[0].y},{x:origin.x+20,y:origin.y}]);
 assert.deepEqual(route.points.at(-1),own.points.at(-1));
 assert.deepEqual(editSchematicBendAt(next,loaded,'b1','positive',0,null),manual);
});


test('automatic approach grip rejects shared/intersecting or malformed final legs',async()=>{
 const {schematicAutomaticApproachGrip:g}=await import('../.test-dist/core/schematic-automatic-grip.js');
 const pin={x:436,y:245},escape={x:451,y:245},lane={x:762,y:245},end={x:762,y:118},label={x:770,y:118};
 const path=[pin,escape,lane,end,label];
 assert.deepEqual(g(path,451,[],[]),{origin:escape,center:{x:762,y:181.5}});
 assert.deepEqual(g([{x:436,y:155},{x:451,y:155},escape,lane,end,label],451,[],[]),{origin:escape,center:{x:762,y:181.5}});
 assert.equal(g(path,452,[],[]),null);
 assert.equal(g(path.slice(0,4),451,[],[]),null);
 assert.equal(g(path,451,[],[[{x:762,y:120},{x:762,y:140}]]),null);
 assert.equal(g(path,451,[],[[{x:740,y:140},{x:780,y:140}]]),null);
 assert.equal(g(path,451,[],[[{x:770,y:118},{x:770,y:245}]]),null);
 assert.equal(g(path,451,[{x:762,y:181.5},{x:762,y:118+127/3},{x:762,y:118+254/3}],[]),null);
 assert.ok(Math.abs(g(path,451,[{x:762,y:181.5}],[]).center.y-(118+127/3))<1e-8);
 assert.equal(g([pin,escape,lane,{x:763,y:118},label],451,[],[]),null);
});

test('automatic label approach is fixed without a fabricated detour and reset restores automatic geometry',async()=>{
 const {schematicApproachDragOrigin,editSchematicApproach}=await import('../.test-dist/core/schematic-bend-edit.js');
 const original=demo();original.parts=original.parts.filter(p=>['b1','r1','bb1'].includes(p.id));
 original.wires=[{...original.wires[0],to:{componentId:'bb1',pinId:'top-plus-0'}}];
 const manual=enableManualSchematic(original,createSchematic(original));
 const b=manual.parts.find(p=>p.id==='b1'),r=manual.parts.find(p=>p.id==='r1');
 b.schematicPosition={x:38,y:300};r.schematicPosition={x:500,y:93};
 const d=createSchematic(manual),own=routeManualSchematic(d).paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.ok(own);assert.equal(own.points.length,5);
 const grip=schematicApproachDragOrigin(d,'b1','positive','b1');assert.ok(grip);
 assert.equal(editSchematicApproach(manual,d,'b1','positive',grip.x),manual);
 const next=editSchematicApproach(manual,d,'b1','positive',grip.x-20);
 assert.ok(next);assert.ok(validProject(next));assert.deepEqual(next.wires,manual.wires);
 assert.deepEqual(next.parts.find(p=>p.id==='b1').schematicBends,[{pinId:'positive',...own.points[1],approachX:grip.x-20}]);
 const loaded=createSchematic(JSON.parse(JSON.stringify(next)));
 const route=routeManualSchematic(loaded).paths.find(p=>p.componentId==='b1'&&p.pinId==='positive');
 assert.deepEqual(route.points,[...own.points.slice(0,2),{x:grip.x-20,y:own.points[2].y},{x:grip.x-20,y:own.points[3].y},own.points[4]]);
 assert.equal(editSchematicApproach(next,loaded,'b1','positive',451),null);
 assert.deepEqual(editSchematicApproach(next,loaded,'b1','positive',null),manual);
});


test('shared final lane requires actual overlapping vertical legs and rejects non-final overlap',async()=>{
 const {sharedSchematicApproachLanes:g}=await import('../.test-dist/core/schematic-shared-approach.js');
 const path=(id,y,x=900,netId='N1')=>({netId,componentId:id,pinId:'p',points:[{x:100,y},{x:120,y},{x,y},{x,y:118},{x:950,y:118}]});
 const a=path('a',250),b=path('b',320),c=path('c',75),d=path('d',350,880);
 assert.deepEqual(g([a,b,c,d],'N1'),[{x:900,members:[a,b,c]}]);
 assert.deepEqual(g([a,c,d],'N1'),[]);
 assert.deepEqual(g([a,path('b',320,900,'N2')],'N1'),[]);
 const blocker={...d,points:[{x:700,y:200},{x:900,y:200},{x:900,y:220},{x:920,y:220},{x:920,y:118},{x:950,y:118}]};
 assert.deepEqual(g([a,b,blocker],'N1'),[]);
 assert.deepEqual(g([a,b],'bad'),[]);
});

test('shared approach moves actual overlapping terminal routes atomically and preserves connectivity',async()=>{
 const {sharedSchematicApproachLanes,moveSharedSchematicApproach}=await import('../.test-dist/core/schematic-shared-approach.js');
 const {manual}=fixture();
 manual.parts[0].schematicPosition={x:38,y:300};
 manual.parts[1].schematicPosition={x:500,y:93};
 // Equal net membership alone does not imply overlapping final vertical legs.
 const separate=createSchematic(manual);
 const net=separate.components.find(c=>c.id==='b1').terminals.find(t=>t.pinId==='positive').netId;
 assert.deepEqual(sharedSchematicApproachLanes(routeManualSchematic(separate).paths,net),[]);
 // Stack the connected devices below an unconnected obstacle that blocks
 // the early escape-to-label row. The real router must share a final lane.
 manual.parts[1].schematicPosition={x:38,y:500};
 manual.parts.push({...manual.parts[1],id:'r2',x:700,y:430,schematicPosition:{x:450,y:150}});
 const d=createSchematic(manual),before=structuredClone(manual),routing=routeManualSchematic(d);
 assert.ok(validProject(manual));assert.deepEqual(routing.unroutedNetIds,[]);
 const group=sharedSchematicApproachLanes(routing.paths,net)[0];
 assert.ok(group);assert.equal(group.x,912);assert.equal(group.members.length,2);
 assert.deepEqual(group.members.map(p=>p.componentId),['b1','r1']);
 assert.ok(routing.junctions.some(j=>j.netId===net&&j.x===group.x&&j.y===362));
 assert.equal(moveSharedSchematicApproach(manual,d,net,group.x,group.x),manual);
 const next=moveSharedSchematicApproach(manual,d,net,group.x,group.x-20);
 assert.ok(next);assert.ok(validProject(next));assert.deepEqual(next.wires,manual.wires);
 assert.deepEqual(next.parts.map(({schematicBends,...p})=>p),manual.parts);
 assert.deepEqual(manual,before);
 const updated=routeManualSchematic(createSchematic(JSON.parse(JSON.stringify(next))));
 for(const member of group.members){
  const path=updated.paths.find(p=>p.componentId===member.componentId&&p.pinId===member.pinId);
  assert.ok(path);assert.deepEqual(path.points.slice(0,-3),member.points.slice(0,-3));
  assert.equal(path.points.at(-2).x,group.x-20);assert.deepEqual(path.points.at(-1),member.points.at(-1));
 }
 assert.equal(moveSharedSchematicApproach(manual,d,net,group.x,1),null);
 assert.equal(moveSharedSchematicApproach(manual,d,net,group.x,100000),null);
 assert.equal(moveSharedSchematicApproach(manual,d,'bad',group.x,group.x-20),null);
});

test('shared approach grip lies on real overlap, not its unshared extension or a crowded junction',async()=>{
 const {sharedSchematicApproachLanes,sharedSchematicApproachGrip:g}=await import('../.test-dist/core/schematic-shared-approach.js');
 const path=(id,y)=>({netId:'N1',componentId:id,pinId:'p',points:[{x:100,y},{x:120,y},{x:900,y},{x:900,y:118},{x:950,y:118}]});
 const a=path('a',250),b=path('b',320),paths=[a,b],lane=sharedSchematicApproachLanes(paths,'N1')[0];
 assert.deepEqual(g(lane,paths,[]),{x:900,y:184});
 assert.deepEqual(g(lane,paths,[{x:900,y:184}]),{x:900,y:162});
 assert.deepEqual(g(lane,paths,[{x:900,y:184},{x:900,y:162}]),{x:900,y:206});
 assert.equal(g(lane,paths,[{x:900,y:184},{x:900,y:162},{x:900,y:206}]),null);
 const crossing={netId:'N2',componentId:'c',pinId:'p',points:[{x:850,y:184},{x:960,y:184}]};
 assert.deepEqual(g(lane,[...paths,crossing],[]),{x:900,y:162});
 const short=[path('a',145),b];
 assert.equal(g(sharedSchematicApproachLanes(short,'N1')[0],short,[]),null);
});


test('shared junction grips accept only real T junctions on the member lane',async()=>{
 const {sharedSchematicJunctionGrips:g}=await import('../.test-dist/core/schematic-shared-approach.js');
 const path=(id,y,netId='N1')=>({netId,componentId:id,pinId:'p',points:[{x:100,y},{x:120,y},{x:900,y},{x:900,y:118},{x:950,y:118}]});
 const p=path('a',250),q=path('b',320),lane={x:900,members:[p,q]},j={x:900,y:250,netId:'N1'};
 const run=(paths=[p,q],js=[j],blocked=[])=>g(lane,paths,js,blocked);
 assert.deepEqual(run(),[{x:900,y:250}]);
 assert.deepEqual(run([p,q],[]),[]);
 assert.deepEqual(run([p,q],[{...j,netId:'N2'}]),[]);
 assert.deepEqual(run([p,q],[{...j,y:320}]),[]);
 assert.deepEqual(run([p,q],[{...j,y:118}]),[]);
 assert.deepEqual(run([p,q],[j],[{x:901,y:252}]),[]);
 assert.deepEqual(run([p,q],[j,{...j,y:260}]),[]);
 assert.deepEqual(run([p,q,{...path('c',250,'N2'),points:[{x:910,y:245},{x:910,y:265}]}]),[]);
 assert.deepEqual(run([p,q,{...path('c',250),points:[{x:900,y:250},{x:950,y:250}]}]),[]);
 assert.deepEqual(run([p,q],[j],[{x:900,y:200}]),[{x:900,y:250}]);
});

test('real routed shared junction follows the atomic lane edit',async()=>{
 const {sharedSchematicApproachLanes,sharedSchematicJunctionGrips,moveSharedSchematicApproach}=await import('../.test-dist/core/schematic-shared-approach.js');
 const {manual}=fixture();
 manual.parts[0].schematicPosition={x:38,y:300};
 manual.parts[1].schematicPosition={x:38,y:500};
 manual.parts.push({...manual.parts[1],id:'r2',x:700,y:430,schematicPosition:{x:450,y:150}});
 const d=createSchematic(manual),routing=routeManualSchematic(d);
 const net=d.components.find(c=>c.id==='b1').terminals.find(t=>t.pinId==='positive').netId;
 const lane=sharedSchematicApproachLanes(routing.paths,net)[0];
 assert.ok(lane);
 assert.deepEqual(sharedSchematicJunctionGrips(lane,routing.paths,routing.junctions,routing.crossings),[{x:912,y:362}]);
 const moved=moveSharedSchematicApproach(manual,d,net,912,892);
 assert.ok(moved);assert.ok(validProject(moved));assert.deepEqual(moved.wires,manual.wires);
 assert.ok(routeManualSchematic(createSchematic(moved)).junctions.some(j=>j.netId===net&&j.x===892&&j.y===362));
});


test('shared horizontal rows require a common real tail and reject non-tail overlaps',async()=>{
 const {sharedSchematicHorizontalRows:g}=await import('../.test-dist/core/schematic-shared-row.js');
 const p=(id,x,y=450,netId='N1',lane=912)=>({componentId:id,pinId:'p',netId,points:[{x:x-15,y:360},{x,y:360},{x,y},{x:lane,y},{x:lane,y:118},{x:920,y:118}]});
 const first=p('a',451),second=p('b',475),other=p('c',480,450,'N2');
 assert.deepEqual(g([first,second],'N1'),[{y:450,members:[first,second]}]);
 assert.deepEqual(g([first],'N1'),[]);
 assert.deepEqual(g([first,p('b',475,460)],'N1'),[]);
 assert.deepEqual(g([first,other],'N1'),[]);
 assert.deepEqual(g([first,second,other],'N1'),[]);
 assert.deepEqual(g([first,second],'bad'),[]);
 assert.deepEqual(g([first,p('b',915,450,'N1',918)],'N1'),[]);
 assert.deepEqual(g([first,{...second,points:second.points.slice(1)}],'N1'),[]);
 assert.deepEqual(g([first,second,p('c',500,460)],'N1'),[{y:450,members:[first,second]}]);
});

test('shared horizontal tail edit moves both authored rows atomically and preserves all other geometry',async()=>{
 const {sharedSchematicHorizontalRows,moveSharedSchematicHorizontalRow}=await import('../.test-dist/core/schematic-shared-row.js');
 const {manual}=fixture();
 manual.parts[0].schematicPosition={x:38,y:300};
 manual.parts[1].schematicPosition={x:38,y:500};
 manual.parts.push({...manual.parts[1],id:'r2',x:700,y:430,schematicPosition:{x:450,y:150}});
 let d=createSchematic(manual);
 const net=d.components.find(c=>c.id==='b1').terminals.find(t=>t.pinId==='positive').netId;
 const other=d.components.find(c=>c.id==='r1').terminals.find(t=>t.netId===net);
 assert.ok(other);
 manual.parts[0].schematicBends=[{pinId:'positive',x:451,y:450,approachX:912}];
 manual.parts[1].schematicBends=[{pinId:other.pinId,x:475,y:450,approachX:912}];
 d=createSchematic(manual);
 const before=structuredClone(manual),routing=routeManualSchematic(d);
 assert.ok(validProject(manual));assert.deepEqual(routing.unroutedNetIds,[]);
 const group=sharedSchematicHorizontalRows(routing.paths,net)[0];
 assert.ok(group);assert.equal(group.y,450);assert.equal(group.members.length,2);
 assert.equal(moveSharedSchematicHorizontalRow(manual,d,net,450,450),manual);
 assert.equal(moveSharedSchematicHorizontalRow(manual,d,net,450,1),null);
 assert.equal(moveSharedSchematicHorizontalRow(manual,d,net,450,362),null);
 assert.equal(moveSharedSchematicHorizontalRow(manual,d,'bad',450,460),null);
 const next=moveSharedSchematicHorizontalRow(manual,d,net,450,460);
 assert.ok(next);assert.ok(validProject(next));
 assert.deepEqual(next.wires,manual.wires);assert.deepEqual(next.parts[2],manual.parts[2]);
 assert.deepEqual(next.parts.slice(0,2).map(p=>p.schematicBends[0]),manual.parts.slice(0,2).map(p=>({...p.schematicBends[0],y:460})));
 assert.deepEqual(manual,before);
 const loaded=routeManualSchematic(createSchematic(JSON.parse(JSON.stringify(next))));
 assert.deepEqual(loaded.unroutedNetIds,[]);
 const moved=sharedSchematicHorizontalRows(loaded.paths,net)[0];assert.ok(moved);assert.equal(moved.y,460);
 for(const member of group.members){
  const path=moved.members.find(p=>p.componentId===member.componentId&&p.pinId===member.pinId);
  assert.ok(path);
  assert.deepEqual(path.points,[...member.points.slice(0,-4),{...member.points.at(-4),y:460},{...member.points.at(-3),y:460},...member.points.slice(-2)]);
 }
});

test('shared horizontal grip stays on common tail and avoids nearby strokes and controls',async()=>{
 const {sharedSchematicHorizontalRows:g,sharedSchematicHorizontalGrip:grip}=await import('../.test-dist/core/schematic-shared-row.js');
 const p=(id,x,lane=912)=>({componentId:id,pinId:'p',netId:'N1',points:[{x:x-15,y:360},{x,y:360},{x,y:450},{x:lane,y:450},{x:lane,y:118},{x:920,y:118}]});
 const paths=[p('a',451),p('b',480,900)];
 const row=g(paths,'N1')[0];assert.ok(row);
 assert.deepEqual(grip(row,paths,[]),{x:690,y:450});
 assert.deepEqual(grip(row,paths,[{x:690,y:450}]),{x:620,y:450});
 assert.equal(grip(row,paths,[{x:690,y:450},{x:620,y:450},{x:760,y:450}]),null);
 const crossing=x=>({componentId:'c'+x,pinId:'q',netId:'N2',points:[{x,y:400},{x,y:500}]});
 assert.deepEqual(grip(row,[...paths,crossing(690)],[]),{x:620,y:450});
 assert.equal(grip(row,[...paths,crossing(690),crossing(620),crossing(760)],[]),null);
 const short=[p('a',870),p('b',875,900)];
 assert.equal(grip(g(short,'N1')[0],short,[]),null);
 assert.equal(grip({...row,members:[paths[0]]},paths,[]),null);
});

test('horizontal T junction replaces only its own exact final-corner control',async()=>{
 const {sharedSchematicHorizontalJunctionGrips:g}=await import('../.test-dist/core/schematic-shared-row.js');
 const p=(id,x,start=360,netId='N1')=>({componentId:id,pinId:'p',netId,points:[{x:x-15,y:start},{x,y:start},{x,y:450},{x:912,y:450},{x:912,y:118},{x:920,y:118}]});
 const a=p('a',451),b=p('b',475,562),row={y:450,members:[a,b]},j={x:475,y:450,netId:'N1'},corner={x:475,y:450};
 const run=(paths=[a,b],js=[j],blocked=[],replaceable=[])=>g(row,paths,js,blocked,replaceable);
 assert.deepEqual(run(),[{x:475,y:450}]);
 assert.deepEqual(run([a,b],[]),[]);
 assert.deepEqual(run([a,b],[{...j,netId:'N2'}]),[]);
 assert.deepEqual(run([a,b],[{...j,x:451}]),[]);
 assert.deepEqual(run([a,b],[{...j,x:600}]),[]);
 assert.deepEqual(run([a,b],[j],[corner]),[]);
 assert.deepEqual(run([a,b],[j],[corner],[corner]),[{x:475,y:450}]);
 assert.deepEqual(run([a,b],[j],[{...corner}],[corner]),[]);
 assert.deepEqual(run([a,b],[j],[corner,{x:480,y:453}],[corner]),[]);
 assert.deepEqual(run([a,b],[j,{...j,x:480}]),[]);
 assert.deepEqual(run([a,b,{...p('c',475),netId:'N2',points:[{x:475,y:420},{x:475,y:480}]}]),[]);
 const c=p('c',475,360);assert.deepEqual(g({y:450,members:[a,b,c]},[a,b,c],[j],[]),[]);
});
