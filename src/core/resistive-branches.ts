import { POT_DEFAULT_OHMS,POT_DEFAULT_POSITION,type Project } from '../model.js';

/** Virtual ammeter is a physically modeled 0.1 Ω shunt, never an ideal short. */
export const AMMETER_SHUNT_OHMS = 0.1;
export const AMMETER_WARNING_MILLIAMPS = 200;
export type ResistiveKind = 'resistor' | 'ammeter' | 'switch';
export interface ResistiveBranch {
  id:string;
  kind:ResistiveKind;
  fromPin:'a'|'positive';
  toPin:'b'|'negative';
  ohms:number;
}
/**
 * Passive branches exposed to all circuit solvers and probe reconstruction.
 * Closed ideal switches (default, contactOhms=0) are already unioned in
 * buildNetlist; open switches are absent. A nonzero-contact switch is not
 * unioned and appears here as a proper resistive branch.
 */
export function resistiveBranches(doc:Project):ResistiveBranch[] {
  const result:ResistiveBranch[]=[];
  for(const part of doc.parts){
    if(part.kind==='resistor')result.push({
      id:part.id,kind:'resistor',fromPin:'a',toPin:'b',ohms:part.value??220
    });
    else if(part.kind==='ammeter')result.push({
      id:part.id,kind:'ammeter',fromPin:'positive',toPin:'negative',
      ohms:AMMETER_SHUNT_OHMS
    });
    else if(part.kind==='switch'&&part.closed&&(part.contactOhms??0)>0)result.push({
      id:part.id,kind:'switch',fromPin:'a',toPin:'b',
      ohms:part.contactOhms!
    });
  }
  return result;
}

/** Linear three-terminal potentiometer. A finite 0.1-ohm end-contact floor
 * avoids ideal zero-ohm branches; the two sections sum to the authored total.
 * Separate from shared RC branches until transient support is validated. */
export function potentiometerBranches(doc:Project):Array<{id:string;fromPin:'a'|'wiper';toPin:'wiper'|'b';ohms:number}> {
 const wired=new Set(doc.wires.flatMap(w=>[w.from.componentId,w.to.componentId]));
 return doc.parts.filter(p=>p.kind==='potentiometer'&&wired.has(p.id)).flatMap(p=>{
  const total=p.value??POT_DEFAULT_OHMS,percent=p.wiperPercent??POT_DEFAULT_POSITION;
  const valid=Number.isFinite(total)&&total>=1&&total<=1e9&&Number.isInteger(percent)&&percent>=0&&percent<=100;
  const left=valid?Math.max(0.1,Math.min(total-0.1,total*percent/100)):NaN;
  const right=valid?Math.max(0.1,total-left):NaN;
  return [{id:p.id,fromPin:'a' as const,toPin:'wiper' as const,ohms:left},
   {id:p.id,fromPin:'wiper' as const,toPin:'b' as const,ohms:right}];
 });
}
