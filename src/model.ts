import { UNO_WIREABLE_PINS } from './core/uno-pin-layout.js';

export type Kind = 'battery' | 'resistor' | 'led' | 'breadboard' | 'arduino' | 'switch' | 'pushbutton' | 'potentiometer' | 'capacitor' | 'buzzer' | 'multimeter' | 'ammeter' | 'servo';
export type LedColor='red'|'green'|'yellow'|'orange'|'blue'|'white';
/** Resistor input prefix; electrical values remain stored in ohms. */
export type ResistanceUnit='p'|'n'|'u'|'m'|'ohm'|'k'|'M'|'G';
export const MAX_SCHEMATIC_VIA=3;
export interface SchematicBend { pinId:string; x:number; y:number; via?:{x:number;y:number}[]; approachX?:number }
export const POT_DEFAULT_OHMS=10000;
export const POT_DEFAULT_POSITION=50;
export interface Part { wiperPercent?:number; id:string; kind:Kind; x:number; y:number; value?:number; name?:string; resistanceUnit?:ResistanceUnit; initialVolts?:number; closed?:boolean; contactOhms?:number; rotation:number; ledColor?:LedColor; schematicPosition?:{x:number;y:number}; schematicBends?:SchematicBend[] }
export interface Endpoint { componentId:string; pinId:string }
/** Wire connector types affect drawing hardware only, never electrical connectivity. */
export type WireType='normal'|'hookup'|'alligator'|'automatic';
/** Optional orthogonal direction/type; absent preserves legacy SVG paths and wire style. */
export interface Wire { id:string; from:Endpoint; to:Endpoint; color:string; bends?:{x:number;y:number}[]; routing?:'horizontal'|'vertical'; autoAvoid?:boolean; type?:WireType }
export interface Insertion { componentId:string; pinId:string; boardId:string; holeId:string }
/** Free-position teaching annotation. It has no terminals and never belongs to a net. */
export interface CircuitNote { id:string; x:number; y:number; text:string }
export interface Project { schemaVersion?:2; name:string; parts:Part[]; wires:Wire[]; code:string; insertions?:Insertion[]; notes?:CircuitNote[] }
export const parts:Kind[] = ['battery','resistor','led','breadboard','arduino','switch','pushbutton','potentiometer','capacitor','buzzer','multimeter','ammeter','servo'];
export const size:Record<Kind,[number,number]>={battery:[92,135],resistor:[140,60],led:[110,100],breadboard:[440,210],arduino:[205,175],switch:[140,90],pushbutton:[110,110],potentiometer:[120,115],capacitor:[95,105],buzzer:[110,110],multimeter:[145,160],ammeter:[145,160],servo:[150,120]};
export const labels:Record<Kind,string>={battery:'9V 电池',resistor:'电阻',led:'LED',breadboard:'面包板',arduino:'Arduino Uno',switch:'拨动开关',pushbutton:'按钮开关',potentiometer:'电位器',capacitor:'电容',buzzer:'蜂鸣器',multimeter:'万用表',ammeter:'串联电流表',servo:'伺服电机'};
const breadboardPins:Record<string,[number,number]>={plus:[30,26],minus:[30,178]};
for(let column=0;column<22;column++){
  const x=28+column*18;
  for(const [name,y] of [['top-plus',26],['top-minus',48],['bottom-plus',165],['bottom-minus',187]] as const){
    breadboardPins[`${name}-${column}`]=[x,y];
  }
  for(let row=0;row<10;row++){
    breadboardPins[`hole-${'abcdefghij'[row]}-${column}`]=[x,67+row*9];
  }
}
export const pins:Record<Kind,Record<string,[number,number]>>={
  battery:{positive:[90,38],negative:[90,100]},resistor:{a:[0,30],b:[140,30]},led:{anode:[0,65],cathode:[110,65]},
  breadboard:breadboardPins,arduino:UNO_WIREABLE_PINS,
  switch:{a:[0,55],b:[140,55]},pushbutton:{a:[0,65],a2:[0,35],b:[110,65],b2:[110,35]},
  potentiometer:{a:[0,90],wiper:[60,108],b:[120,90]},
  capacitor:{a:[0,79],b:[95,79]},buzzer:{positive:[0,90],negative:[110,90]},
  multimeter:{positive:[45,158],negative:[104,158]},ammeter:{positive:[45,158],negative:[104,158]},servo:{signal:[0,75],positive:[0,95],negative:[0,115]}
};
export function demo():Project{return {schemaVersion:2,name:'我的第一个电路',parts:[
 {id:'b1',kind:'battery',x:100,y:170,rotation:0,value:9},
 {id:'r1',kind:'resistor',x:430,y:215,rotation:0,value:330},
 {id:'l1',kind:'led',x:750,y:170,rotation:0},
 {id:'a1',kind:'arduino',x:100,y:470,rotation:0},
 {id:'bb1',kind:'breadboard',x:480,y:470,rotation:0}
],wires:[
 {id:'w1',from:{componentId:'b1',pinId:'positive'},to:{componentId:'r1',pinId:'a'},color:'#e45454'},
 {id:'w2',from:{componentId:'r1',pinId:'b'},to:{componentId:'l1',pinId:'anode'},color:'#e45454'},
 {id:'w3',from:{componentId:'l1',pinId:'cathode'},to:{componentId:'b1',pinId:'negative'},color:'#273748'}
],code:'void setup() { pinMode(13, OUTPUT); }\nvoid loop() { digitalWrite(13, HIGH); delay(1000); digitalWrite(13, LOW); delay(1000); }'} }
/** Import validation keeps attacker-controlled JSON away from SVG template generation. */
export function validProject(v:unknown):v is Project {
 if(!v||typeof v!=='object')return false;
 const p=v as Partial<Project>;
 if(p.schemaVersion!==undefined&&p.schemaVersion!==2)return false;
 if(!(typeof p.name==='string'&&p.name.length<=120&&typeof p.code==='string'&&p.code.length<=300000&&Array.isArray(p.parts)&&p.parts.length<=300&&Array.isArray(p.wires)&&p.wires.length<=2000))return false;
 const ids=new Set<string>();
 for(const c of p.parts){
   if(!c||typeof c.id!=='string'||!/^[\w-]{1,80}$/.test(c.id)||ids.has(c.id)||(c.name!==undefined&&(typeof c.name!=='string'||c.name.length>80||/[\u0000-\u001f\u007f]/.test(c.name)))||!parts.includes(c.kind)||!Number.isFinite(c.x)||!Number.isFinite(c.y)||!Number.isFinite(c.rotation)||Math.abs(c.x)>100000||Math.abs(c.y)>100000||(c.closed!==undefined&&typeof c.closed!=='boolean')||(c.contactOhms!==undefined&&(c.kind!=='switch'||!Number.isFinite(c.contactOhms)||c.contactOhms<0||c.contactOhms>1e6||(c.contactOhms>0&&c.contactOhms<0.1)))||(c.kind==='ammeter'&&c.value!==undefined)||(c.ledColor!==undefined&&(c.kind!=='led'||!['red','green','yellow','orange','blue','white'].includes(c.ledColor)))||(c.resistanceUnit!==undefined&&(c.kind!=='resistor'||!['p','n','u','m','ohm','k','M','G'].includes(c.resistanceUnit)))||(c.initialVolts!==undefined&&(c.kind!=='capacitor'||!Number.isFinite(c.initialVolts)||Math.abs(c.initialVolts)>1000))||c.value!==undefined&&(!Number.isFinite(c.value)||Math.abs(c.value)>1e12))return false;
   if(c.wiperPercent!==undefined&&(c.kind!=='potentiometer'||!Number.isInteger(c.wiperPercent)||c.wiperPercent<0||c.wiperPercent>100))return false;
   if(c.schematicPosition!==undefined){
     const pos=c.schematicPosition;
     if(c.kind==='breadboard'||!pos||!Number.isInteger(pos.x)||!Number.isInteger(pos.y)||pos.x<38||pos.y<93||pos.x>8000||pos.y>20000)return false;
   }
   if(c.schematicBends!==undefined){
     const bends=c.schematicBends,usedPins=new Set<string>();
     if(c.kind==='breadboard'||!Array.isArray(bends)||bends.length>Object.keys(pins[c.kind]).length)return false;
     for(const b of bends){
       if(!b||typeof b.pinId!=='string'||!Object.hasOwn(pins[c.kind],b.pinId)||usedPins.has(b.pinId)||
          !Number.isInteger(b.x)||!Number.isInteger(b.y)||b.x<38||b.x>8500||b.y<89||b.y>20500)return false;
       if(b.via!==undefined){
         if(!Array.isArray(b.via)||b.via.length>MAX_SCHEMATIC_VIA)return false;
         let x=b.x;
         for(const point of b.via){
           if(!point||!Number.isInteger(point.x)||!Number.isInteger(point.y)||point.x<=x||point.x>8500||point.y<89||point.y>20500)return false;
           x=point.x;
         }
       }
       if(b.approachX!==undefined&&(!Number.isInteger(b.approachX)||b.approachX<=(b.via?.at(-1)?.x??b.x)||b.approachX>8500))return false;
       usedPins.add(b.pinId);
     }
   }
   ids.add(c.id);
 }
 if(p.insertions!==undefined){
   if(!Array.isArray(p.insertions)||p.insertions.length>1200)return false;
   const used=new Set<string>();
   for(const insertion of p.insertions){
     if(!insertion||typeof insertion.componentId!=='string'||typeof insertion.pinId!=='string'||
       typeof insertion.boardId!=='string'||typeof insertion.holeId!=='string')return false;
     const owner=p.parts.find(c=>c.id===insertion.componentId);
     const board=p.parts.find(c=>c.id===insertion.boardId);
     const key=insertion.componentId+'::'+insertion.pinId;
     if(!owner||!['resistor','led','pushbutton'].includes(owner.kind)||!Object.hasOwn(pins[owner.kind],insertion.pinId)||
       !board||board.kind!=='breadboard'||!Object.hasOwn(pins.breadboard,insertion.holeId)||
       insertion.holeId==='plus'||insertion.holeId==='minus'||used.has(key))return false;
     used.add(key);
   }
   for(const owner of p.parts.filter(c=>c.kind==='pushbutton')){
     const contacts=p.insertions.filter(i=>i.componentId===owner.id);
     if(contacts.length&&(contacts.length!==4||
       contacts.some(i=>i.boardId!==contacts[0].boardId||!i.holeId.startsWith('hole-'))||
       new Set(contacts.map(i=>i.holeId)).size!==4))return false;
   }
 }
 if(p.notes!==undefined){
   if(!Array.isArray(p.notes)||p.notes.length>120)return false;
   const noteIds=new Set<string>();
   for(const note of p.notes){
     if(!note||typeof note.id!=='string'||!/^[\w-]{1,80}$/.test(note.id)||
       noteIds.has(note.id)||typeof note.text!=='string'||note.text.length>500||
       !Number.isFinite(note.x)||!Number.isFinite(note.y)||
       Math.abs(note.x)>100000||Math.abs(note.y)>100000)return false;
     noteIds.add(note.id);
   }
 }
 const wireIds=new Set<string>();
 for(const w of p.wires){
   if(!w||typeof w.id!=='string'||!/^[\w-]{1,80}$/.test(w.id)||wireIds.has(w.id)||!w.from||!w.to||!/^#[0-9a-fA-F]{6}$/.test(w.color))return false;
   if(w.routing!==undefined&&w.routing!=='horizontal'&&w.routing!=='vertical')return false;
   if(w.autoAvoid!==undefined&&(typeof w.autoAvoid!=='boolean'||(w.autoAvoid&&!w.routing)))return false;
   if(w.type!==undefined&&w.type!=='normal'&&w.type!=='hookup'&&w.type!=='alligator'&&w.type!=='automatic')return false;
   if(w.bends!==undefined&&(!Array.isArray(w.bends)||w.bends.length>32||w.bends.some(b=>!b||!Number.isFinite(b.x)||!Number.isFinite(b.y)||Math.abs(b.x)>100000||Math.abs(b.y)>100000)))return false;
   const from=p.parts.find(c=>c.id===w.from.componentId),to=p.parts.find(c=>c.id===w.to.componentId);
   if(!from||!to||!Object.hasOwn(pins[from.kind],w.from.pinId)||!Object.hasOwn(pins[to.kind],w.to.pinId)||w.from.componentId===w.to.componentId&&w.from.pinId===w.to.pinId)return false;
   wireIds.add(w.id);
 }
 return true;
}

export function blankProject():Project{return {schemaVersion:2,name:'未命名电路',parts:[],wires:[],code:demo().code}}
