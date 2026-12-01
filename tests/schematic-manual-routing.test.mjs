import {test} from 'node:test';
import assert from 'node:assert/strict';
import {routeManualSchematic as route} from '../.test-dist/core/schematic-manual-routing.js';
import {demo} from '../.test-dist/model.js';
import {createSchematic} from '../.test-dist/core/schematic.js';
import {enableManualSchematic,moveSchematicComponent} from '../.test-dist/core/schematic-layout.js';
import {schematicSvg,manualSchematicPreview} from '../.test-dist/ui/schematic-panel.js';
import {safeManualCrossings} from '../.test-dist/core/schematic-manual-crossings.js';

const card=(id,x,y,netId)=>({id,x,y,width:405,height:140,terminals:[{netId,x:x+398,y:y+62}]});
const net=(id,x,y)=>({id,x,y});
const fixture=()=>({height:500,components:[card('a',38,93,'N1'),card('b',488,93,'N1')],nets:[net('N1',958,118)]});
test('manual routing detours around neighboring cards and joins exact same-net terminals',()=>{
 const d=fixture(),before=structuredClone(d),r=route(d);
 assert.equal(r.paths.length,2);assert.equal(r.unroutedNetIds.length,0);assert.ok(r.junctions.length);
 assert.deepEqual(route(d),r);assert.deepEqual(d,before);
 for(const [index,p] of r.paths.entries()){
  assert.equal(p.netId,'N1');assert.deepEqual(p.points[0],{x:d.components[index].terminals[0].x,y:d.components[index].terminals[0].y});
  assert.deepEqual(p.points.at(-1),{x:958,y:118});
  for(let i=1;i<p.points.length;i++)assert.ok(p.points[i].x===p.points[i-1].x||p.points[i].y===p.points[i-1].y);
 }
 for(let i=1;i<r.paths[0].points.length;i++){
  const a=r.paths[0].points[i-1],b=r.paths[0].points[i];
  assert.ok(Math.max(a.x,b.x)<488||Math.min(a.x,b.x)>893||Math.max(a.y,b.y)<93||Math.min(a.y,b.y)>233);
 }
});
test('unavoidable conflicts fall back for the complete affected net, never a partial misleading path',()=>{
 const d={height:600,components:[card('a',38,93,'N1'),card('b',488,93,null),card('c',38,300,'N2')],nets:[net('N1',958,118),net('N2',958,174)]};
 const r=route(d);assert.equal(r.paths.length,1);assert.deepEqual(r.unroutedNetIds,['N2']);
 assert.ok(r.paths.every(p=>p.netId==='N1'));
});
test('separated foreign nets route independently without crossings',()=>{
 const d={height:600,components:[card('a',38,93,'N1'),card('b',38,300,'N2')],nets:[net('N1',508,118),net('N2',508,362)]};
 const r=route(d);assert.equal(r.paths.length,2);assert.equal(r.unroutedNetIds.length,0);
 assert.ok(r.paths[0].points.every(p=>p.y<200));assert.ok(r.paths[1].points.every(p=>p.y>300));
});
test('moving a component recomputes its pin origin and bounded routing safely degrades',()=>{
 const d=fixture(),moved={...d,components:[d.components[0],card('b',488,300,'N1')]};
 const r=route(moved);assert.equal(r.paths.length,2);assert.equal(r.paths[1].points[0].y,362);assert.notDeepEqual(r,route(d));
 const many={...d,components:Array.from({length:17},(_,i)=>card('a'+i,38,93+i*180,'N1'))};
 assert.deepEqual(route(many),{paths:[],junctions:[],crossings:[],unroutedNetIds:['N1']});
});
test('real manual demo emits routed SVG or explicit complete-net fallback without altering topology',()=>{
 const project=demo(),manual=enableManualSchematic(project,createSchematic(project)),d=createSchematic(manual);
 const r=route(d),svg=schematicSvg(d);
 assert.ok(r.paths.length>0);
 assert.match(svg,/data-schematic-route-mode="manual-(mixed|orthogonal)"/);
 assert.match(svg,/<path class="sch-link"/);
 for(const net of d.nets){
  const count=d.components.flatMap(c=>c.terminals).filter(t=>t.netId===net.id).length;
  assert.equal(r.paths.filter(p=>p.netId===net.id).length,r.unroutedNetIds.includes(net.id)?0:count);
 }
 // The full Uno card now occupies the formerly vacant y=600 slot.
 const snapshot=structuredClone(manual);
 assert.equal(moveSchematicComponent(manual,d,'r1',{x:1000,y:600}),null);
 assert.deepEqual(manual,snapshot);
 const moved=moveSchematicComponent(manual,d,'r1',{x:1000,y:750});
 assert.ok(moved);
 assert.deepEqual(moved.wires,project.wires);
 assert.notEqual(schematicSvg(createSchematic(moved)),svg);
});

const seg=(netId,x1,y1,x2,y2)=>({netId,a:{x:x1,y:y1},b:{x:x2,y:y2}});
const h=seg('N1',0,50,100,50),v=seg('N2',50,0,50,100);
test('safe bridge geometry deduplicates crossings and rejects ambiguous intersections',()=>{
 const expected=[{x:50,y:50,horizontalNet:'N1',verticalNet:'N2'}];
 assert.deepEqual(safeManualCrossings([h,v],[]),expected);
 assert.deepEqual(safeManualCrossings([h,v,h],[]),expected);
 for(const s of [seg('N2',50,50,50,100),seg('N2',20,50,90,50),seg('N2',0,53,100,53),seg('N2',50,0,50,47)])
  assert.equal(safeManualCrossings([h,s],[]),null);
});
test('bridge backdrop cannot conceal a branch, third stroke, neighboring bridge or obstacle',()=>{
 for(const s of [seg('N1',50,50,50,80),seg('N1',45,50,95,50),seg('N3',60,0,60,100)])
  assert.equal(safeManualCrossings([h,v,s],[]),null);
 assert.equal(safeManualCrossings([h,v],[{left:61,right:70,top:48,bottom:52}]),null);
 const lines=Array.from({length:25},(_,i)=>seg('N'+(i+2),50+i*30,0,50+i*30,100));
 assert.equal(safeManualCrossings([seg('N1',0,50,900,50),...lines],[]),null);
});
test('retry recovers an omitted net through a safe bridge without changing baseline routes',()=>{
 const d={height:700,components:[card('a',38,93,'N1'),card('b',488,93,'N2')],nets:[net('N1',1000,118),net('N2',1000,286)]};
 const before=structuredClone(d),r=route(d);
 assert.equal(r.paths.length,2);assert.deepEqual(r.unroutedNetIds,[]);
 assert.deepEqual(r.crossings,[{x:976,y:241,horizontalNet:'N1',verticalNet:'N2'}]);
 assert.deepEqual(r.paths[0],route({...d,components:[d.components[0],card('b',488,93,null)]}).paths[0]);
 assert.equal(r.junctions.length,0);
 assert.deepEqual(route(d),r);assert.deepEqual(d,before);
 // A complete synthetic diagram exercises the same SVG used by drag preview and export.
 const diagram={...d,ok:true,manualLayout:true,name:'Insulated crossing fixture',width:1220,
  components:d.components.map((c,i)=>({...c,kind:'resistor',reference:'R'+(i+1),label:'Resistor',specification:'220 Ω',
   terminals:[{...c.terminals[0],componentId:c.id,pinId:'a'},{netId:null,x:c.x+398,y:c.y+85,componentId:c.id,pinId:'b'}]})),
  nets:d.nets.map((n,i)=>({...n,endpointKeys:[d.components[i].id+'::a'],boardContacts:['board::hole-'+i]})),
  unconnectedTerminals:2,wireCount:2,insertionCount:0,warnings:[]};
 const svg=schematicSvg(diagram),preview=manualSchematicPreview(diagram);
 assert.equal(preview.mode,'manual-orthogonal');
 assert.match(preview.routes,/class="sch-crossover" data-horizontal-net="N1" data-vertical-net="N2"/);
 assert.ok(svg.includes(preview.routes));
 assert.doesNotMatch(preview.routes,/class="sch-junction"/);
});
