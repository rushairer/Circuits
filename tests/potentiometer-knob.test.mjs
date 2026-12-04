import test from 'node:test';
import assert from 'node:assert/strict';
import {knobPositionFromScreen} from '../.test-dist/ui/potentiometer-knob.js';

test('rotary screen mapping accepts legacy SVGMatrix coefficients without DOMMatrix methods',()=>{
 const matrices=[
  {a:1,b:0,c:0,d:1,e:0,f:0},
  {a:0,b:2,c:-2,d:0,e:500,f:300},
  {a:1.25,b:0.75,c:-0.4,d:1.5,e:-81,f:234},
 ];
 const points=[[60,30,50],[84,54,83],[36,54,17],[84,78,100],[36,78,0],[60,78,null],[60,54,null]];
 for(const m of matrices)for(const [x,y,expected] of points){
  const screenX=m.a*x+m.c*y+m.e,screenY=m.b*x+m.d*y+m.f;
  assert.equal(knobPositionFromScreen(m,screenX,screenY),expected);
 }
});
test('rotary screen mapping rejects singular or nonfinite transforms and coordinates',()=>{
 const m={a:1,b:0,c:0,d:1,e:0,f:0};
 assert.equal(knobPositionFromScreen({...m,d:0},60,30),null);
 assert.equal(knobPositionFromScreen({...m,a:Infinity},60,30),null);
 assert.equal(knobPositionFromScreen({...m,e:NaN},60,30),null);
 assert.equal(knobPositionFromScreen(m,Infinity,30),null);
});
