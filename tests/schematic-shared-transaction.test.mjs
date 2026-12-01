import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preservesSharedSchematicRoutes as preserves,sameSharedSchematicMembers as same} from '../.test-dist/core/schematic-shared-transaction.js';

const path=(id,x,netId='N1')=>({netId,componentId:id,pinId:'p',points:[{x:0,y:10},{x,y:10},{x,y:0}]});
const a=path('a',20),b=path('b',20),c=path('c',60,'N2'),m=path('a',30),n=path('b',30);
const routes=(paths,unroutedNetIds=[])=>({paths,unroutedNetIds,junctions:[],crossings:[]});
const before=routes([a,b,c]),expected=new Map([[a,m.points],[b,n.points]]);

test('shared edits must preserve every unedited route and exactly match edited geometry',()=>{
 assert.equal(preserves(before,routes([m,n,c]),expected),true);
 assert.equal(preserves(before,routes([c,n,m]),expected),true);
 assert.equal(preserves(before,routes([m,n,path('c',70,'N2')]),expected),false);
 assert.equal(preserves(before,routes([m,b,c]),expected),false);
 assert.equal(preserves(before,routes([m,n]),expected),false);
 assert.equal(preserves(before,routes([m,n,c],['N3']),expected),false);
 assert.equal(preserves(before,routes([m,n,{...c,netId:'N3'}]),expected),false);
});
test('shared group membership cannot change as a side effect of a move',()=>{
 assert.equal(same([a,b],[n,m]),true);
 assert.equal(same([a,b],[m,n,c]),false);
 assert.equal(same([a,b],[m,c]),false);
 assert.equal(same([a,b],[m,{...n,pinId:'q'}]),false);
});
