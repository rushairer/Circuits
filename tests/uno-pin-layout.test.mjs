import {test} from 'node:test';
import assert from 'node:assert/strict';
import {UNO_DIGITAL_PINS,UNO_PIN_ALIASES,UNO_WIREABLE_PINS,UNO_SOCKET_HIT_RADIUS,isUnoDigitalPin,unoBoardLevel,UNO_BOARD_LEVEL_FILL,unoBoardIndicators} from '../.test-dist/core/uno-pin-layout.js';
test('Uno digital identities, aliases and indicator positions are unique and bounded',()=>{
 assert.equal(UNO_DIGITAL_PINS.length,20);
 assert.deepEqual(UNO_DIGITAL_PINS.map(p=>p.pin),Array.from({length:20},(_,i)=>i));
 assert.equal(new Set(UNO_DIGITAL_PINS.map(p=>p.id)).size,20);
 assert.equal(new Set(UNO_DIGITAL_PINS.map(p=>p.x+','+p.y)).size,20);
 assert.ok(UNO_DIGITAL_PINS.every(p=>p.x>=5&&p.x<=200&&p.y>=5&&p.y<=170));
 assert.deepEqual(new Map(UNO_PIN_ALIASES),new Map([['LED_BUILTIN',13],['A0',14],['A1',15],['A2',16],['A3',17],['A4',18],['A5',19]]));
 for(const p of UNO_DIGITAL_PINS)assert.ok(isUnoDigitalPin(p.pin));
 for(const n of [-1,20,Infinity,NaN,1.5,'13',null])assert.equal(isUnoDigitalPin(n),false);
});
test('board readouts distinguish unconfigured pins from LOW and independently track HIGH',()=>{
 const frame=[{pin:6,configured:true,high:true},{pin:14,configured:true,high:false},{pin:13,configured:false,high:true}];
 assert.equal(unoBoardLevel(frame,6),'HIGH');
 assert.equal(unoBoardLevel(frame,14),'LOW');
 assert.equal(unoBoardLevel(frame,13),'UNCONFIGURED');
 assert.equal(unoBoardLevel(frame,7),'UNCONFIGURED');
 assert.equal(unoBoardLevel([],6),'UNCONFIGURED');
 assert.equal(unoBoardLevel([{pin:13,configured:true,high:false,mode:'INPUT'}],13),'INPUT');
 assert.equal(unoBoardLevel([{pin:13,configured:true,high:false,mode:'INPUT_PULLUP'}],13),'INPUT_PULLUP');
 assert.equal(new Set(Object.values(UNO_BOARD_LEVEL_FILL)).size,5);
});
test('board overlay contains all 20 independently labelled and noninteractive indicators',()=>{
 const svg=unoBoardIndicators([{pin:6,configured:true,high:true}]);
 assert.equal((svg.match(/data-uno-board-pin=/g)||[]).length,20);
 assert.match(svg,/pointer-events="none"/);
 assert.doesNotMatch(svg,/data-part=|data-pin=|class="pin/);
 assert.match(svg,/data-uno-board-pin="6" data-level="HIGH"/);
 assert.match(svg,/data-uno-board-pin="14" data-level="UNCONFIGURED"/);
 assert.match(svg,/>A5<\/text>/);
});

test('all digital sockets preserve legacy endpoints, have distinct real net identities and do not steal adjacent hits',async()=>{
 const {blankProject,pins,validProject}=await import('../.test-dist/model.js');
 const {pinWorld}=await import('../.test-dist/core/geometry.js');
 const {nearestTerminal,appendConnection}=await import('../.test-dist/core/connections.js');
 const {buildNetlist}=await import('../.test-dist/core/netlist.js');
 const {createSchematic}=await import('../.test-dist/core/schematic.js');
 const {connectedSchematicSymbol}=await import('../.test-dist/ui/schematic-symbols.js');
 assert.equal(Object.keys(UNO_WIREABLE_PINS).length,22);
 assert.deepEqual(Object.keys(UNO_WIREABLE_PINS).slice(0,3),['d13','gnd','v5']);
 assert.deepEqual(UNO_WIREABLE_PINS.d13,[166,8]);
 assert.deepEqual(UNO_WIREABLE_PINS.gnd,[70,165]);
 assert.deepEqual(UNO_WIREABLE_PINS.v5,[105,165]);
 assert.equal(pins.arduino,UNO_WIREABLE_PINS);
 const entries=Object.entries(UNO_WIREABLE_PINS);
 for(const [id,[x,y]] of entries)for(const [other,[a,b]] of entries)
  if(id!==other)assert.ok(Math.hypot(x-a,y-b)>2*UNO_SOCKET_HIT_RADIUS);
 const p=blankProject();p.parts=[{id:'uno',kind:'arduino',x:100,y:200,rotation:0},{id:'r',kind:'resistor',x:500,y:300,rotation:0,value:330}];
 const root=buildNetlist(p);
 assert.equal(new Set(entries.map(([pinId])=>root.netOf({componentId:'uno',pinId}))).size,22);
 for(const rotation of [0,90,180,270]){
  p.parts[0].rotation=rotation;
  for(const [pinId] of entries){
   const endpoint={componentId:'uno',pinId},point=pinWorld(endpoint,p.parts);
   assert.deepEqual(nearestTerminal(p,point,13,undefined,'uno')?.endpoint,endpoint);
   assert.equal(nearestTerminal(p,point,13,endpoint,'uno'),null);
  }
 }
 const next=appendConnection(p,{id:'wire',from:{componentId:'uno',pinId:'d6'},to:{componentId:'r',pinId:'a'},color:'#35b65d'});
 assert.ok(validProject(next));assert.equal(p.wires.length,0);
 const loaded=JSON.parse(JSON.stringify(next));
 const g=buildNetlist(loaded);
 assert.equal(g.netOf({componentId:'uno',pinId:'d6'}),g.netOf({componentId:'r',pinId:'a'}));
 assert.notEqual(g.netOf({componentId:'uno',pinId:'d6'}),g.netOf({componentId:'uno',pinId:'a0'}));
 const diagram=createSchematic(loaded),uno=diagram.components.find(c=>c.id==='uno');
 assert.equal(uno.terminals.length,22);assert.equal(connectedSchematicSymbol(uno).leads.size,22);
 assert.equal(uno.terminals.filter(t=>t.netId===null).length,21);
 assert.equal(uno.terminals.find(t=>t.pinId==='d6').netId,diagram.components.find(c=>c.id==='r').terminals.find(t=>t.pinId==='a').netId);
});
