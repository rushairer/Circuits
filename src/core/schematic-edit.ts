import { type Endpoint, type Project, type WireType } from '../model.js';
import { appendConnection, reconnectEndpoint, validTerminal } from './connections.js';
import { buildNetlist } from './netlist.js';
import { removeWires } from './wire-batch.js';

export type SchematicConnectionResult={ok:true;project:Project}|{ok:false;reason:string};

/** Create a real jumper from two displayed device terminal identities.
 * Network names and SVG coordinates are never persisted as endpoints.
 * Reject already-connected equivalence classes, including board strips,
 * insertion contacts and ideal closed switches. No mutation on failure.
 */
export function connectSchematicTerminals(
 project:Project,fromKey:string,toKey:string,id:string,color:string,type:WireType='normal'
):SchematicConnectionResult {
 const fail=(reason:string):SchematicConnectionResult=>({ok:false,reason});
 const resolve=(key:string):Endpoint|null=>{
  const fields=key.split('::');
  if(fields.length!==2)return null;
  const [componentId,pinId]=fields;
  const endpoint={componentId,pinId};
  return project.parts.some(p=>p.id===componentId&&p.kind!=='breadboard')&&validTerminal(project,endpoint)?endpoint:null;
 };
 const from=resolve(fromKey),to=resolve(toKey);
 if(!from||!to)return fail('请选择两个有效的器件引脚。');
 if(fromKey===toKey)return fail('不能连接同一个引脚。');
 if(project.wires.length>=2000)return fail('导线已达到工程上限（2000）。');
 if(!/^[\w-]{1,80}$/.test(id)||!/^#[0-9a-f]{6}$/i.test(color))
  return fail('导线标识或颜色无效。');
 const netlist=buildNetlist(project);
 if(netlist.netOf(from)===netlist.netOf(to))return fail('两个引脚已属于同一电气网络，无需重复接线。');
 const next=appendConnection(project,{id,from,to,color,routing:'horizontal',autoAvoid:true,
  ...(type==='normal'?{}:{type})});
 return next?{ok:true,project:next}:fail('无法创建导线：端点或导线标识无效。');
}

/** Remove exactly one stored physical jumper, not an entire schematic net.
 * Other conductors, board contacts and ideal switch unions are untouched.
 */
export function deleteSchematicWire(project:Project,wireId:string):SchematicConnectionResult {
 const next=removeWires(project,new Set([wireId]));
 return next===project?{ok:false,reason:'请选择仍存在的实际导线。'}:{ok:true,project:next};
}

/** Retarget one end of a real jumper. Check equivalence AFTER excluding that
 * jumper: its old connection must not cause a false duplicate-net rejection.
 * Keep its identity, color, type and authored geometry just as the circuit
 * editor does. Only device terminals can be newly chosen in this view.
 */
export function reconnectSchematicWire(
 project:Project,wireId:string,side:'from'|'to',terminalKey:string
):SchematicConnectionResult {
 const fail=(reason:string):SchematicConnectionResult=>({ok:false,reason});
 const wire=project.wires.find(w=>w.id===wireId);
 if(!wire||!(side==='from'||side==='to'))return fail('请选择有效的实际导线和端点。');
 const fields=terminalKey.split('::');
 if(fields.length!==2)return fail('请选择有效的器件引脚。');
 const [componentId,pinId]=fields,endpoint={componentId,pinId};
 if(!project.parts.some(p=>p.id===componentId&&p.kind!=='breadboard')||
    !validTerminal(project,endpoint))return fail('请选择有效的器件引脚。');
 const next=reconnectEndpoint(project,wireId,side,endpoint);
 if(!next)return fail('不能自连接、重复连接或使用无效端点。');
 if(next===project)return fail('端点未改变。');
 const without=removeWires(project,new Set([wireId]));
 const net=buildNetlist(without);
 const fixed=wire[side==='from'?'to':'from'];
 if(net.netOf(fixed)===net.netOf(endpoint))return fail('目标与保留端点已属于同一电气网络。');
 return {ok:true,project:next};
}
