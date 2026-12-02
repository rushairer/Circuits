import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyUnoInput} from '../.test-dist/core/gpio-input.js';

test('conservative Uno input bands use raw voltage and inclusive boundaries',()=>{
 for(const [volts,level] of [[0,'LOW'],[1.5,'LOW'],[1.500001,'INDETERMINATE'],[2.5,'INDETERMINATE'],[2.999999,'INDETERMINATE'],[3,'HIGH'],[5,'HIGH']])
  assert.equal(classifyUnoInput(volts),level);
});
test('unresolved and invalid voltages never become a digital bit',()=>{
 assert.equal(classifyUnoInput(null),'FLOATING');
 for(const volts of [NaN,Infinity,-Infinity,-0.01,5.01])assert.equal(classifyUnoInput(volts),'INVALID');
 assert.equal(classifyUnoInput(-1e-12),'LOW');
 assert.equal(classifyUnoInput(5+1e-12),'HIGH');
});
