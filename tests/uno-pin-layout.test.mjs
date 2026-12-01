import {test} from 'node:test';
import assert from 'node:assert/strict';
import {UNO_DIGITAL_PINS,UNO_PIN_ALIASES,isUnoDigitalPin,unoBoardLevel,UNO_BOARD_LEVEL_FILL,unoBoardIndicators} from '../.test-dist/core/uno-pin-layout.js';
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
 assert.equal(new Set(Object.values(UNO_BOARD_LEVEL_FILL)).size,3);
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
