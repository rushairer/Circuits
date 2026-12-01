import {test} from 'node:test';
import assert from 'node:assert/strict';
import {demo,validProject} from '../.test-dist/model.js';
import {createSchematic} from '../.test-dist/core/schematic.js';
import {enableManualSchematic,moveSchematicComponent,resetManualSchematic,manualSchematic} from '../.test-dist/core/schematic-layout.js';
import {schematicSvg,manualSchematicPreview} from '../.test-dist/ui/schematic-panel.js';
import {buildNetlist} from '../.test-dist/core/netlist.js';

test('manual positions are independent of circuit geometry, exact net IDs and export',()=>{
 const original=demo(),diagram=createSchematic(original);
 assert.equal(diagram.ok,true);
 const manual=enableManualSchematic(original,diagram),layout=createSchematic(manual);
 assert.equal(layout.manualLayout,true);
 assert.equal(validProject(manual),true);
 const moved=moveSchematicComponent(manual,layout,'r1',{x:1000,y:750});
 assert.ok(moved);
 const result=createSchematic(moved);
 assert.equal(result.manualLayout,true);
 const resistor=result.components.find(c=>c.id==='r1');
 assert.equal(resistor.x,1000);assert.equal(resistor.y,750);
 const strip=p=>p.parts.map(({schematicPosition,...part})=>part);
 assert.deepEqual(strip(moved),original.parts);
 assert.deepEqual(moved.wires,original.wires);
 for(const c of diagram.components)for(const t of c.terminals){
  const corresponding=result.components.find(p=>p.id===c.id).terminals.find(p=>p.pinId===t.pinId);
  assert.equal(corresponding.netId,t.netId);
  assert.equal(buildNetlist(moved).netOf(t),buildNetlist(original).netOf(t));
 }
 const svg=schematicSvg(result);
 assert.match(svg,/data-schematic-route-mode="manual-(labels|mixed|orthogonal)"/);
 assert.equal(svg,schematicSvg(result));
 assert.deepEqual(resetManualSchematic(moved),original);
});

test('manual layout rejects collisions and invalid positions, resolves imported overlaps without losing terminals',()=>{
 const original=demo(),manual=enableManualSchematic(original,createSchematic(original));
 const layout=createSchematic(manual),other=layout.components.find(c=>c.id==='b1');
 assert.equal(moveSchematicComponent(manual,layout,'r1',{x:other.x,y:other.y}),null);
 assert.equal(moveSchematicComponent(manual,layout,'r1',{x:NaN,y:100}),null);
 const imported=structuredClone(manual);
 imported.parts.find(p=>p.id==='r1').schematicPosition={...imported.parts.find(p=>p.id==='b1').schematicPosition};
 assert.equal(validProject(imported),true);
 const resolved=createSchematic(imported);
 assert.equal(resolved.manualLayout,true);
 assert.deepEqual(resolved.components.map(c=>[c.id,c.terminals.map(t=>[t.pinId,t.netId])]),layout.components.map(c=>[c.id,c.terminals.map(t=>[t.pinId,t.netId])]));
 for(const a of resolved.components)for(const b of resolved.components)if(a!==b)
  assert.ok(a.x>=b.x+b.width+18||b.x>=a.x+a.width+18||a.y>=b.y+b.height+18||b.y>=a.y+a.height+18);
 assert.equal(new Set(resolved.components.map(c=>c.x+':'+c.y)).size,resolved.components.length);
 imported.parts.find(p=>p.id==='r1').schematicPosition={x:1000,y:750,id:'spoof',width:0};
 const sanitized=createSchematic(imported).components.find(c=>c.id==='r1');
 assert.equal(sanitized.width,405);assert.equal(sanitized.id,'r1');
 imported.parts.find(p=>p.id==='r1').schematicPosition.x=-1;
 assert.equal(validProject(imported),false);
});

test('manual drag reprojects captured netlist without changing it and matches committed route markup',()=>{
 const original=demo(),manual=enableManualSchematic(original,createSchematic(original));
 const captured=createSchematic(manual),snapshot=structuredClone(captured);
 const moved=moveSchematicComponent(manual,captured,'r1',{x:1000,y:750});
 assert.ok(moved);
 const preview=manualSchematic(moved,captured),committed=createSchematic(moved);
 assert.deepEqual(captured,snapshot);
 assert.deepEqual(preview,committed);
 const markup=manualSchematicPreview(preview),svg=schematicSvg(committed);
 assert.ok(svg.includes('<g data-manual-route-layer="">'+markup.routes+'</g>'));
 assert.ok(svg.includes('<g data-manual-net-layer="">'+markup.nets+'</g>'));
 assert.ok(svg.includes('data-schematic-route-mode="'+markup.mode+'"'));
 assert.doesNotMatch(svg,/data-layout-(route|net)-preview/);
 assert.deepEqual(moved.wires,original.wires);
});
