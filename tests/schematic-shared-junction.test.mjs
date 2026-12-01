import {test} from 'node:test';
import assert from 'node:assert/strict';
import {demo,validProject} from '../.test-dist/model.js';
import {createSchematic} from '../.test-dist/core/schematic.js';
import {enableManualSchematic} from '../.test-dist/core/schematic-layout.js';
import {routeManualSchematic} from '../.test-dist/core/schematic-manual-routing.js';
import {sharedSchematicDualJunctions as junctions,moveSharedSchematicDualJunction as move} from '../.test-dist/core/schematic-shared-junction.js';

const from={x:912,y:450},to={x:892,y:460};
function fixture(){
 const p=demo();p.parts=p.parts.slice(0,2);p.wires=p.wires.slice(0,1);
 const manual=enableManualSchematic(p,createSchematic(p));
 const [b,r]=manual.parts;
 b.schematicPosition={x:38,y:300};r.schematicPosition={x:38,y:500};
 manual.parts.push({...r,id:'r2',x:700,y:430,schematicPosition:{x:450,y:150}},
  {...r,id:'r3',x:700,y:600,schematicPosition:{x:38,y:700}});
 manual.wires.push({...manual.wires[0],id:'w4',to:{componentId:'r3',pinId:'a'}});
 b.schematicBends=[{pinId:'positive',x:451,y:450,approachX:912}];
 r.schematicBends=[{pinId:'a',x:475,y:450,approachX:912}];
 manual.parts[3].schematicBends=[{pinId:'a',x:475,y:650,approachX:912}];
 const d=createSchematic(manual),net=d.components.find(c=>c.id==='b1').terminals.find(t=>t.pinId==='positive').netId;
 return {manual,d,net};
}

test('dual-axis junction requires the complete shared row entering a real shared lane',()=>{
 const p=(id,x,y,lane=912)=>({netId:'N1',componentId:id,pinId:'p',points:[{x:x-15,y:360},{x,y:360},{x,y},{x:lane,y},{x:lane,y:118},{x:950,y:118}]});
 const paths=[p('a',451,450),p('b',475,450),p('c',490,650)];
 const routes={paths,junctions:[{netId:'N1',...from}],crossings:[],unroutedNetIds:[]};
 assert.deepEqual(junctions(routes,'N1').map(j=>j.point),[from]);
 assert.deepEqual(junctions({...routes,junctions:[]},'N1'),[]);
 assert.deepEqual(junctions(routes,'N2'),[]);
 assert.deepEqual(junctions({...routes,paths:paths.slice(0,2)},'N1'),[]);
 assert.deepEqual(junctions({...routes,paths:[paths[0],p('b',475,450,880),paths[2]]},'N1'),[]);
 assert.deepEqual(junctions({...routes,crossings:[{...from,horizontalNet:'N2',verticalNet:'N3'}]},'N1'),[]);
});

test('real shared T junction moves both axes in a single immutable visual transaction',()=>{
 const {manual,d,net}=fixture(),before=structuredClone(manual),routing=routeManualSchematic(d);
 assert.ok(validProject(manual));assert.deepEqual(routing.unroutedNetIds,[]);
 const source=junctions(routing,net).find(j=>j.point.x===from.x&&j.point.y===from.y);
 assert.ok(source);assert.equal(source.row.members.length,2);assert.equal(source.lane.members.length,3);
 assert.equal(move(manual,d,net,from,from),manual);
 assert.equal(move(manual,d,net,from,{x:1,y:460}),null);
 assert.equal(move(manual,d,net,from,{x:892,y:1}),null);
 assert.equal(move(manual,d,net,from,{x:892.5,y:460}),null);
 assert.equal(move(manual,d,net,{x:911,y:450},to),null);
 const next=move(manual,d,net,from,to);
 assert.ok(next);assert.ok(validProject(next));assert.deepEqual(manual,before);
 assert.deepEqual(next.wires,manual.wires);assert.deepEqual(next.parts[2],manual.parts[2]);
 assert.deepEqual([0,1,3].map(i=>next.parts[i].schematicBends[0].approachX),[892,892,892]);
 assert.deepEqual([0,1,3].map(i=>next.parts[i].schematicBends[0].y),[460,460,650]);
 const updated=routeManualSchematic(createSchematic(JSON.parse(JSON.stringify(next))));
 assert.deepEqual(updated.unroutedNetIds,[]);
 assert.ok(junctions(updated,net).some(j=>j.point.x===to.x&&j.point.y===to.y));
 for(const path of routing.paths){
  const after=updated.paths.find(p=>p.componentId===path.componentId&&p.pinId===path.pinId&&p.netId===path.netId);
  assert.ok(after);
  assert.deepEqual(after.points[0],path.points[0]);assert.deepEqual(after.points.at(-1),path.points.at(-1));
  if(!source.lane.members.includes(path))assert.deepEqual(after.points,path.points);
 }
});
