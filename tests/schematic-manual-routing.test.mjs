import {test} from 'node:test';
import assert from 'node:assert/strict';
import {routeManualSchematic as route} from '../.test-dist/core/schematic-manual-routing.js';
import {demo} from '../.test-dist/model.js';
import {createSchematic} from '../.test-dist/core/schematic.js';
import {enableManualSchematic,moveSchematicComponent} from '../.test-dist/core/schematic-layout.js';
import {schematicSvg} from '../.test-dist/ui/schematic-panel.js';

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
 assert.deepEqual(route(many),{paths:[],junctions:[],unroutedNetIds:['N1']});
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
 const moved=moveSchematicComponent(manual,d,'r1',{x:1000,y:600});
 assert.ok(moved);
 assert.deepEqual(moved.wires,project.wires);
 assert.notEqual(schematicSvg(createSchematic(moved)),svg);
});
