import { POT_DEFAULT_OHMS,POT_DEFAULT_POSITION,type Part,type Project } from '../model.js';
import { renamePart } from './part-name.js';
import { changeResistorValue, isResistanceUnit } from './resistance-units.js';
import { changeLedColor, isLedColor } from './led-colors.js';

export type PartPropertyField='part-name'|'led-color'|'value'|'rc-initial'|'switch-contact'|'switch-state'|'pot-position';
export interface PartPropertyChange {field:PartPropertyField;raw:string;unit?:string}

/** Both editor views use these validators. Apply a batch atomically: an invalid
 * field rejects the entire edit, including previously validated fields. */
export function changePartProperties(project:Project,id:string,changes:readonly PartPropertyChange[]):Project|null {
 let next=project;
 for(const {field,raw,unit} of changes){
  const part=next.parts.find(p=>p.id===id);
  if(!part)return null;
  if(field==='part-name'||field==='led-color'||(field==='value'&&part.kind==='resistor')){
   const updated=field==='part-name'?renamePart(next,id,raw):field==='led-color'?
    (isLedColor(raw)?changeLedColor(next,id,raw):null):
    (raw.trim()&&isResistanceUnit(unit)?changeResistorValue(next,id,Number(raw),unit):null);
   if(!updated)return null;
   next=updated;continue;
  }
  let patch:Partial<Part>;
  if(field==='switch-state'){
   if(part.kind!=='switch'||(raw!=='true'&&raw!=='false'))return null;
   const closed=raw==='true';
   if(Boolean(part.closed)===closed)continue;
   patch={closed};
  }else{
   if(!raw.trim())return null;
   const value=Number(raw);
   if(!Number.isFinite(value))return null;
   if(field==='pot-position'){
    if(part.kind!=='potentiometer'||!Number.isInteger(value)||value<0||value>100)return null;
    if((part.wiperPercent??POT_DEFAULT_POSITION)===value)continue;
    patch={wiperPercent:value};
   }else if(field==='value'&&part.kind==='potentiometer'){
    if(value<1||value>1e9)return null;
    if((part.value??POT_DEFAULT_OHMS)===value)continue;
    patch={value};
   }else if(field==='value'){
    if((part.kind!=='battery'&&part.kind!=='capacitor')||value<=0||value>(part.kind==='capacitor'?1e6:1e12)||(part.kind==='capacitor'&&value<0.001))return null;
    if((part.value??(part.kind==='capacitor'?100:1))===value)continue;
    patch={value};
   }else if(field==='rc-initial'){
    if(part.kind!=='capacitor'||Math.abs(value)>1000)return null;
    if((part.initialVolts??0)===value)continue;
    patch={initialVolts:value};
   }else if(field==='switch-contact'){
    if(part.kind!=='switch'||!(value===0||(value>=0.1&&value<=1e6)))return null;
    if((part.contactOhms??0)===value)continue;
    patch={contactOhms:value};
   }else return null;
  }
  next={...next,parts:next.parts.map(p=>p.id===id?{...p,...patch}:p)};
 }
 return next;
}
