import test from 'node:test';
import assert from 'node:assert/strict';
import {unoTimelineEnd,clampUnoTimelineTime,stepUnoTimeline} from '../.test-dist/core/uno-timeline.js';
const timeline={periodMs:12003,events:[{offsetMs:0},{offsetMs:6001}],loopSerial:[{offsetMs:3},{offsetMs:6001}]};
test('timeline covers two long cycles and retains exact millisecond resolution',()=>{
 assert.equal(unoTimelineEnd(timeline),24006);
 assert.equal(unoTimelineEnd({...timeline,periodMs:3}),5000);
 assert.equal(clampUnoTimelineTime(timeline,6001),6001);
 assert.equal(clampUnoTimelineTime(timeline,6000.6),6001);
 assert.equal(clampUnoTimelineTime(timeline,-1),0);
 assert.equal(clampUnoTimelineTime(timeline,1e9),24006);
 for(const bad of [NaN,Infinity,-Infinity])assert.equal(clampUnoTimelineTime(timeline,bad),null);
});
test('event stepping merges GPIO and serial events and crosses cycle boundaries',()=>{
 for(const [from,to] of [[0,3],[3,6001],[6000,6001],[6001,12003],[12003,12006],[12006,18004],[18004,24006],[24006,24006]])
  assert.equal(stepUnoTimeline(timeline,from,1),to);
 for(const [from,to] of [[0,0],[3,0],[6001,3],[12003,6001],[12006,12003],[18004,12006],[24006,18004]])
  assert.equal(stepUnoTimeline(timeline,from,-1),to);
});
test('very short or event-free loops navigate by cycle boundaries without replay',()=>{
 const short={periodMs:1,events:[],loopSerial:[]};
 assert.equal(stepUnoTimeline(short,4999,1),5000);
 assert.equal(stepUnoTimeline(short,5000,-1),4999);
 assert.equal(stepUnoTimeline({...short,periodMs:3000},3000,1),6000);
});

test('setup timeline navigates one-time events and shifted loop boundaries',()=>{
 const t={periodMs:3000,setupDurationMs:12000,setupEvents:[{offsetMs:5000}],setupSerial:[{offsetMs:9000}],d13ConfiguredAtMs:2000,serialStartedAtMs:4000,events:[{offsetMs:1000}],loopSerial:[]};
 assert.equal(unoTimelineEnd(t),18000);
 for(const [from,to] of [[0,2000],[2000,4000],[4000,5000],[5000,9000],[9000,12000],[12000,13000],[13000,15000],[15000,16000],[16000,18000]])assert.equal(stepUnoTimeline(t,from,1),to);
 for(const [from,to] of [[18000,16000],[15000,13000],[12000,9000],[9000,5000],[5000,4000],[2000,0]])assert.equal(stepUnoTimeline(t,from,-1),to);
});

test('timeline visits non-D13 setup configuration and writes in every cycle',()=>{
 const t={periodMs:10,setupDurationMs:12,events:[],loopSerial:[],gpio:[
  {configuredAtMs:2,setupEvents:[{offsetMs:5}],events:[{offsetMs:3}]},
  {configuredAtMs:7,setupEvents:[{offsetMs:9}],events:[{offsetMs:8}]}
 ]};
 for(const [from,to] of [[0,2],[2,5],[5,7],[7,9],[9,12],[12,15],[15,20],[20,22],[22,25],[25,30]])
  assert.equal(stepUnoTimeline(t,from,1),to);
 for(const [from,to] of [[30,25],[25,22],[22,20],[20,15],[15,12],[12,9],[9,7],[7,5],[5,2],[2,0]])
  assert.equal(stepUnoTimeline(t,from,-1),to);
});
