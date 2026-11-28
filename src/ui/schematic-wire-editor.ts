import { labels,pins,type Project } from '../model.js';
import { schematicNetLocation } from '../core/schematic-location.js';

const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const disabled=(value:boolean)=>value?' disabled':'';
function wireOptions(project:Project,ids:ReadonlySet<string>|null=null):string {
 const parts=new Map(project.parts.map(p=>[p.id,p]));
 const describe=(e:{componentId:string;pinId:string})=>{
   const p=parts.get(e.componentId);
   return (p?.name||e.componentId)+' / '+e.pinId;
 };
 return '<option value="">选择实际导线</option>'+project.wires.filter(w=>!ids||ids.has(w.id)).map(w=>
   '<option value="'+escape(w.id)+'">'+escape(w.id+' · '+describe(w.from)+' → '+describe(w.to))+'</option>').join('');
}
export function renderSchematicWireEditor(project:Project,running:boolean):string {
 const options='<option value="">选择新引脚</option>'+project.parts.filter(p=>p.kind!=='breadboard').flatMap(p=>
  Object.keys(pins[p.kind]).map(pin=>'<option value="'+escape(p.id+'::'+pin)+'">'+
    escape(p.id+' · '+(p.name||labels[p.kind])+' · '+pin)+'</option>')).join('');
 const lock=running||!project.wires.length;
 return '<details class="schematic-wire-editor"><summary>编辑实际导线</summary>'+
  '<p>选择具体导线，而不是删除整个 N 网络。选中网络时仅显示其实际导线；内部插孔接触不属于可删除导线。</p>'+
  '<label>实际导线<select id="schematic-wire-id"'+disabled(lock)+'>'+wireOptions(project)+'</select></label>'+
  '<button type="button" data-action="schematic-wire-delete" disabled>删除所选导线</button>'+
  '<label>重接端点<select id="schematic-wire-side"'+disabled(lock)+'><option value="from">起点</option><option value="to">终点</option></select></label>'+
  '<label>新器件引脚<select id="schematic-wire-target"'+disabled(lock)+'>'+options+'</select></label>'+
  '<button type="button" data-action="schematic-wire-reconnect" disabled>确认重接端点</button>'+
  '<p>重接保留原导线颜色、类型和折点。新的面包板插孔端点请在电路视图编辑。</p>'+
  '<p id="schematic-wire-status" role="status">'+(running?'请先停止仿真。':!project.wires.length?'当前没有实际导线。':'')+'</p></details>';
}
export function syncSchematicWireEditor(root:HTMLElement,project:Project,netId:string):void {
 const picker=root.querySelector<HTMLSelectElement>('#schematic-wire-id');
 const target=root.querySelector<HTMLSelectElement>('#schematic-wire-target');
 if(!picker||!target)return;
 const current=picker.value;
 const ids=netId?schematicNetLocation(project,netId)?.wireIds??new Set<string>():null;
 const markup=wireOptions(project,ids);
 // Reset only if network membership changes; do not discard native focus on
 // unrelated UI changes. A selected wire must still be present in this list.
 if(picker.dataset.net!==netId){
   picker.innerHTML=markup;picker.dataset.net=netId;
   picker.value=Array.from(picker.options).some(o=>o.value===current)?current:'';
 }
 const valid=Boolean(picker.value)&&!picker.disabled;
 const remove=root.querySelector<HTMLButtonElement>('[data-action="schematic-wire-delete"]');
 const reconnect=root.querySelector<HTMLButtonElement>('[data-action="schematic-wire-reconnect"]');
 if(remove)remove.disabled=!valid;
 if(reconnect)reconnect.disabled=!valid||!target.value||target.disabled;
}
export function snapshotSchematicWireEditor(root:HTMLElement){
 return {open:root.querySelector<HTMLDetailsElement>('.schematic-wire-editor')?.open??false,
   id:root.querySelector<HTMLSelectElement>('#schematic-wire-id')?.value??'',
   side:root.querySelector<HTMLSelectElement>('#schematic-wire-side')?.value??'from',
   target:root.querySelector<HTMLSelectElement>('#schematic-wire-target')?.value??''};
}
export function restoreSchematicWireEditor(root:HTMLElement,draft:ReturnType<typeof snapshotSchematicWireEditor>){
 const editor=root.querySelector<HTMLDetailsElement>('.schematic-wire-editor');
 if(!editor)return;
 editor.open=draft.open;
 for(const [id,value] of [['id',draft.id],['side',draft.side],['target',draft.target]]){
   const select=root.querySelector<HTMLSelectElement>('#schematic-wire-'+id);
   if(select&&!select.disabled&&Array.from(select.options).some(o=>o.value===value))select.value=value;
 }
}
