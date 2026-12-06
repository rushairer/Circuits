import { UNO_SOCKET_HIT_RADIUS, UNO_DIGITAL_PINS,unoBoardIndicators,unoBoardLevel,UNO_BOARD_LEVEL_FILL,UNO_BOARD_LEVEL_TEXT } from './core/uno-pin-layout.js';
import { sharedSchematicDualJunctions,moveSharedSchematicDualJunction } from './core/schematic-shared-junction.js';
import { sharedSchematicHorizontalRows,moveSharedSchematicHorizontalRow } from './core/schematic-shared-row.js';
import { sharedSchematicApproachLanes,moveSharedSchematicApproach } from './core/schematic-shared-approach.js';
import { routeManualSchematic } from './core/schematic-manual-routing.js';
import { createSchematicBendDrag,isSchematicBendDragTarget,syncSchematicBendHandles } from './ui/schematic-bend-drag.js';
import { editSchematicBend,editSchematicBendAt,schematicBendDragOrigin,parseSchematicVia,schematicApproachDragOrigin,editSchematicApproach,schematicAutomaticDragOrigin } from './core/schematic-bend-edit.js';
import './style.css';
import { bindCanvasPointers, type CanvasClick, type CanvasPointer } from './ui/pointer-input.js';
import { bindUnoMomentaryButtons } from './ui/uno-momentary.js';
import { bindPotentiometerKnob } from './ui/potentiometer-knob.js';
import { DEFAULT_WIRE_COLOR, WIRE_COLOR_PRESETS, wireColorForDigit, wireColorOptions } from './core/wire-colors.js';
import { insertWireWaypoint, moveWireWaypoint, removeWireWaypoint } from './core/wire-edit.js';
import { nearestOrthogonalSegment, slideOrthogonalSegment } from './core/wire-segments.js';
import { paintCrossingWires } from './core/wire-crossings.js';
import { draftWireVertices,enableClearanceRouting } from './core/wire-visibility.js';
import { wirePickCandidates, pickWireCandidate, type WirePickCycle, type WirePickCandidate } from './core/wire-picking.js';
import { recolorWires, removeWires } from './core/wire-batch.js';
import { LED_COLORS, ledAppearance } from './core/led-colors.js';
import { WIRE_TYPES, isWireType, changeWireTypes, wireTypeForDigit, wireConnectorMarkup } from './core/wire-types.js';
import type { WireType } from './model.js';
import { createCircuitNote, editCircuitNote, moveCircuitNote, deleteCircuitNote } from './core/notes.js';
import { renderCircuitNotes, notePreviewLines } from './ui/note-render.js';
import { snapWireWaypoint, type WaypointGuide, type WaypointSnapMemory } from './core/waypoint-snap.js';
import { demo, validProject, parts, labels, pins, size, type Project, type Kind, type Part, type Endpoint, type Wire } from './model.js';
import { evaluate } from './core/simulator.js';
import { unoTimelineEnd,clampUnoTimelineTime,stepUnoTimeline } from './core/uno-timeline.js';
import { sampleUnoPreview, type UnoPreviewResult, type UnoSerialSnapshot } from './core/uno-preview.js';
import { analyzeUnoGpioDisplay, unoGpioGlowOpacity, hasUnoExternalWiring, sampleUnoSerialWithInputs, compileUnoCircuitPreview, refreshUnoSwitchPreview, type UnoGpioDisplayAnalysis } from './core/gpio-preview.js';
import { analyzeDC, type DcAnalysis } from './core/dc-analysis.js';
import { analyzeRC, type RcAnalysis, type RcSample } from './core/rc-transient.js';
import { analyzeRCNetwork, type RcNetworkAnalysis } from './core/rc-network.js';
import { assessRcConvergence, type RcConvergenceReport } from './core/rc-accuracy.js';
import { createScopeCapture, exportScopeCSV, type ScopeCapture } from './core/scope.js';
import { readRcVoltageProbe, readRcCurrentProbe } from './core/rc-probes.js';
import { renderScopePanel, updateScopePanel } from './ui/scope-panel.js';
import { createBom, bomCSV } from './core/bom.js';
import { renderBomPanel,renderBomWorkspace } from './ui/bom-panel.js';
import { createSchematic } from './core/schematic.js';
import { enableManualSchematic,moveSchematicComponent,resetManualSchematic,manualSchematic } from './core/schematic-layout.js';
import { connectSchematicTerminals,deleteSchematicWire,reconnectSchematicWire } from './core/schematic-edit.js';
import { renderSchematicWireEditor,syncSchematicWireEditor,snapshotSchematicWireEditor,restoreSchematicWireEditor } from './ui/schematic-wire-editor.js';
import { syncSchematicTerminalPicker,pickSchematicTerminal,clearSchematicTerminalPicker,snapshotSchematicTerminalPicker,restoreSchematicTerminalPicker,createSchematicTerminalDrag } from './ui/schematic-terminal-picker.js';
import { createSchematicComponentDrag,isSchematicComponentDragTarget } from './ui/schematic-component-drag.js';
import { schematicNetLocation, type SchematicNetLocation } from './core/schematic-location.js';
import { renderSchematicPanel,renderSchematicWorkspace,schematicSvg,manualSchematicPreview } from './ui/schematic-panel.js';
import { renderWorkspaceTabs,renderReadonlyInspector,type WorkspaceView } from './ui/workspace-views.js';
import { renderQuickProperties, renderQuickWireProperties, placeQuickProperties, type ScreenRect } from './ui/floating-properties.js';
import { changePartProperties,type PartPropertyChange } from './core/part-properties.js';
import { resistorValueFields } from './ui/resistor-value-fields.js';
import { resistorArtwork } from './ui/resistor-artwork.js';
import { composeCircuitLayers } from './ui/circuit-layers.js';
import { snap, pinWorld, wirePoints, wirePath, type Point, type WireDirection } from './core/geometry.js';
import { WORKSPACE_KEY, MAX_PROJECTS, migrateWorkspace, activeProject, saveCurrent, createProject, switchProject, deleteProject } from './core/storage.js';
import { blankProject } from './model.js';
import { createExample, exampleCatalog } from './core/examples.js';
import { COMPONENT_CATEGORIES, isComponentCategory, isStarterCategory, matchingComponents, matchingStarters, type ComponentCategory } from './core/component-browser.js';
import { zoomAt, panBy, fitCircuit } from './core/viewport.js';
import { linearPathBounds, wireViewportBounds, outsideWireViewport, WIRE_CULL_THRESHOLD, type WireBounds } from './core/wire-viewport.js';
import { translateComponents, removeComponents, rotateComponents, componentsWithinRect } from './core/selection.js';
import { appendConnection, reconnectEndpoint, nearestTerminal, identicalConnection, type TerminalHit } from './core/connections.js';
import { reconcileInsertions, snapPartToBreadboard, suggestPalettePosition, hasBreadboardContactConflict, nearestBreadboardHole } from './core/placement.js';
const app=document.querySelector<HTMLDivElement>('#app')!;
const schematicTerminalDrag=createSchematicTerminalDrag(app,commitSchematicConnection);
const schematicComponentDrag=createSchematicComponentDrag(app,prepareSchematicComponentDrag);
const schematicBendDrag=createSchematicBendDrag(app,prepareSchematicBendDrag,prepareSharedSchematicDrag);

// Explicit opt-in for reproducible browser diagnostics; no project data,
// telemetry uploads, persistent state or extra layout reads. Bound the
// number of timeline entries per page, even during repeated gestures.
const editorProfiling=new URLSearchParams(window.location.search).get('profile')==='1';
let editorPhaseCount=0;
function startEditorPhase():number|null{
 return editorProfiling&&editorPhaseCount<2048?performance.now():null;
}
function endEditorPhase(name:string,start:number|null):void{
 if(start===null||editorPhaseCount>=2048)return;
 editorPhaseCount++;
 performance.measure('circuits:'+name,{start,end:performance.now()});
}
function profileEditorPhase<T>(name:string,work:()=>T):T{
 const start=startEditorPhase();
 if(start===null)return work();
 try{return work();}finally{endEditorPhase(name,start);}
}

const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const savedJSON=(key:string):unknown=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}};
let workspace=migrateWorkspace(savedJSON(WORKSPACE_KEY),savedJSON('circuits-project'));
let project:Project=reconcileInsertions(activeProject(workspace));
let simulationMode:'classic'|'nonlinear'|'rc'='classic';
let lastAnalysis:DcAnalysis|null=null;
let lastTransient:RcAnalysis|null=null;
let lastNetwork:RcNetworkAnalysis|null=null;
let rcConvergence:RcConvergenceReport|null=null;
let rcTimeIndex=0;
let rcWindowSeconds=0.5;
let rcTraceId='';
let lastScopeCapture:ScopeCapture|null=null;
let scopeOpen=false;
let bomOpen=false;
let schematicOpen=false;
let schematicZoom=1;
let schematicFocusNet='';
// Inspection is not selection and is never saved or added to history.
let circuitNetFocus:SchematicNetLocation|null=null;
let schematicFocusPart=''; // Navigation only, not project or history state.
/** Not serialized to Project or its undo history. */
let workspaceView:WorkspaceView='circuit';
let scopeCapacitorId='';
let unoPreview:UnoPreviewResult|null=null;
let unoPreviewTimeMs=0;
// Retain switch controls after a failed re-solve so the user can recover.
let unoSwitchPreviewActive=false;
let lastGpio:UnoGpioDisplayAnalysis|null=null;
let persistOK=true;
let showProjects=false;
let showExamples=false;
const rememberedCategory=localStorage.getItem('circuits-component-category');
let componentCategory:ComponentCategory=isComponentCategory(rememberedCategory)?rememberedCategory:'basic';
let selection:string|null=null, wiring:Endpoint|null=null, isRunning=false, search='',showCode=false, zoom=1,panX=0,panY=0;
let wiringBends:Point[]=[];
let wiringDirection:WireDirection='horizontal';
let wiringDirectionLocked=false;
let wiringDirectionInferred=false;
let wiringCursor:Point|null=null;
let wiringHover:TerminalHit|null=null;
let wireDrag:{from:Endpoint;clientX:number;clientY:number;pointerId:number;active:boolean}|null=null;
let selectedIds=new Set<string>();
/** Editor-only batch wire selection; never part of serialized circuit data. */
let selectedWireIds=new Set<string>();
let notesVisible=true;
let notePlacement=false;
let selectedNoteId:string|null=null;
let noteDrag:{id:string;clientX:number;clientY:number;before:Project;changed:boolean}|null=null;
let marquee:{start:Point;end:Point;screenX:number;screenY:number;active:boolean;additive:boolean}|null=null;
let gridEnabled=localStorage.getItem('circuits-grid')!=='off';
let spaceHeld=false;
let panDrag:{x:number;y:number;panX:number;panY:number}|null=null;
let bendDrag:{id:string;index:number;before:Project;guides:WaypointGuide[];snap:WaypointSnapMemory|null}|null=null;
let selectedBend:{id:string;index:number}|null=null;
let segmentDrag:{id:string;start:Point;screenX:number;screenY:number;pointerId:number;
 before:Project;active:boolean;index:number;routeIndex:number|null;changed:boolean}|null=null;
let endpointDrag:{id:string;side:'from'|'to';preview:Point}|null=null;
let ignoredClick:{x:number;y:number;until:number}|null=null;
let wirePickCycle:WirePickCycle|null=null;
let connectionNotice='';
let activeWireColor:string=DEFAULT_WIRE_COLOR;
let activeWireType:WireType='normal';
let undo:Project[]=[],redo:Project[]=[],drag:{ids:string[];x:number;y:number;before:Project}|null=null;
const copy=():Project=>profileEditorPhase('history-copy',()=>structuredClone(project));
/** Only align to this wire's existing endpoints/bends; no hidden junctions. */
function waypointGuides(wireId:string,excludeIndex:number):WaypointGuide[]{
 const wire=project.wires.find(w=>w.id===wireId);
 if(!wire)return [];
 const from=pinWorld(wire.from,project.parts),to=pinWorld(wire.to,project.parts);
 const guides:WaypointGuide[]=[];
 if(from)guides.push({id:'terminal-from',kind:'terminal',point:from});
 if(to)guides.push({id:'terminal-to',kind:'terminal',point:to});
 for(let i=0;i<(wire.bends?.length??0);i++){
   if(i!==excludeIndex)guides.push({id:'bend-'+i,kind:'bend',point:{...wire.bends![i]}});
 }
 return guides;
}
const save=()=>profileEditorPhase('persistence',()=>{
 workspace=saveCurrent(workspace,project,Date.now());
 try{
   localStorage.setItem(WORKSPACE_KEY,JSON.stringify(workspace));
   localStorage.setItem('circuits-project',JSON.stringify(project));
   persistOK=true;
 }catch(error){persistOK=false;console.warn('Circuit project could not be persisted',error)}
});
const runtimePotPositions=new Map<string,number>();
function electricalProject():Project {
 if(!runtimePotPositions.size)return project;
 return {...project,parts:project.parts.map(p=>p.kind==='potentiometer'&&runtimePotPositions.has(p.id)?{...p,wiperPercent:runtimePotPositions.get(p.id)!}:p)};
}
function resetUnoPreview(){knob.clear();runtimePotPositions.clear();momentary.clear();unoPreview=null;unoPreviewTimeMs=0;lastGpio=null;unoSwitchPreviewActive=false;}
/** In-progress wires are UI-only; project JSON receives only completed connections. */
function clearWireDraft(){
 wiring=null;wiringBends=[];wiringCursor=null;wiringHover=null;wireDrag=null;
 wiringDirection='horizontal';wiringDirectionLocked=false;wiringDirectionInferred=false;
}
function openWorkspace(id:string){
 pointerInput.cancel();
 circuitNetFocus=null;
 workspace=switchProject(workspace,id);
 project=reconcileInsertions(activeProject(workspace));
 selection=null;wirePickCycle=null;selectedBend=null;segmentDrag=null;selectedIds.clear();selectedWireIds.clear();selectedNoteId=null;notePlacement=false;notesVisible=true;noteDrag=null;marquee=null;panDrag=null;clearWireDraft();drag=null;bendDrag=null;endpointDrag=null;showProjects=false;showExamples=false;showCode=false;isRunning=false;scopeOpen=false;bomOpen=false;schematicOpen=false;workspaceView='circuit';scopeCapacitorId='';rcConvergence=null;resetUnoPreview();undo=[];redo=[];
 save();render();
}
function commit(before:Project,nudge=false,refreshBranch=false){
 const switchPreviewTime=refreshBranch&&unoSwitchPreviewActive?unoPreviewTimeMs:null;
 const incremental=nudge&&!circuitNetFocus&&canPatchNudge();
 circuitNetFocus=null;
 wirePickCycle=null;clearWireDraft();resetUnoPreview();rcConvergence=null;
 project=profileEditorPhase('contact-reconcile',()=>reconcileInsertions(project));undo.push(before);if(undo.length>50)undo.shift();redo=[];save();
 if(switchPreviewTime!==null){
   const refreshed=refreshUnoSwitchPreview(project,switchPreviewTime);
   unoPreview=refreshed.preview;unoPreviewTimeMs=refreshed.timeMs;unoSwitchPreviewActive=true;
 }
 if(!incremental||!patchNudge(before))render();
}
/** Presentation-only edits preserve active simulator/previews; they have no electrical effect. */
function commitVisualEdit(before:Project,refresh=true){
 undo.push(before);if(undo.length>50)undo.shift();
 redo=[];save();
 if(refresh){render();return;}
 // Textarea "change" fires on blur *before* the next button click.
 // Preserve that click's live DOM target; only update history/status controls.
 const undoButton=app.querySelector<HTMLButtonElement>('[data-action="undo"]');
 const redoButton=app.querySelector<HTMLButtonElement>('[data-action="redo"]');
 if(undoButton)undoButton.disabled=false;
 if(redoButton)redoButton.disabled=true;
 const status=app.querySelector<HTMLElement>('header .status');
 if(status)status.textContent=persistOK?'● 本地已保存':'⚠ 本地保存失败，请导出 JSON';
}
function revert(stack:Project[],other:Project[]){
 wirePickCycle=null;
 const idle=!circuitNetFocus&&canPatchTranslation()&&(!selection||selectedIds.has(selection));
 pointerInput.cancel();
 const prev=stack.pop();if(!prev)return;
 circuitNetFocus=null;
 clearWireDraft();resetUnoPreview();rcConvergence=null;
 const before=copy();
 const incremental=idle&&profileEditorPhase('history-compare',()=>translationOnly(before,prev));
 other.push(before);project=prev;
 selection=null;selectedBend=null;segmentDrag=null;selectedIds.clear();selectedWireIds.clear();
 selectedNoteId=null;notePlacement=false;noteDrag=null;marquee=null;
 save();
 if(!incremental||!patchNudge(before,true))render();
}
const uid=()=>crypto.randomUUID().slice(0,8);
const pos=(e:Endpoint):[number,number]|null=>{
 const p=pinWorld(e,project.parts);return p?[p.x,p.y]:null;
};
function rcMeterReading(id:string){
 return lastScopeCapture?readRcVoltageProbe(project,lastScopeCapture,id,rcTimeIndex):null;
}
function rcAmmeterReading(id:string){
 return lastScopeCapture?readRcCurrentProbe(project,lastScopeCapture,id,rcTimeIndex):null;
}
function currentText(reading:{status:string;milliAmps:number|null}|null):string {
 if(!reading||reading.milliAmps===null)return '----';
 return reading.status==='overrange'?'OL':reading.milliAmps.toFixed(2);
}
function updateRcAmmeterReadouts(){
 if(!lastScopeCapture)return;
 for(const part of project.parts.filter(x=>x.kind==='ammeter')){
   const sample=rcAmmeterReading(part.id);
   const element=Array.from(app.querySelectorAll<SVGTextElement>('text[data-ammeter-id]'))
     .find(node=>node.getAttribute('data-ammeter-id')===part.id);
   if(element)element.textContent=currentText(sample);
   if(selection===part.id){
     const inspector=app.querySelector<HTMLElement>('#ammeter-inspector');
     if(inspector)inspector.textContent=sample?.milliAmps!==null&&sample?
       'RC 串联电流：'+sample.milliAmps.toFixed(3)+' mA · '+sample.reason:
       'RC 串联电流：—（'+(sample?.reason??'暂不可用')+'）';
   }
 }
}
function updateRcMeterReadouts(){
 if(!lastScopeCapture)return;
 for(const part of project.parts.filter(x=>x.kind==='multimeter')){
   const value=rcMeterReading(part.id);
   const label=value?.status==='measured'&&value.volts!==null?value.volts.toFixed(2):'----';
   const el=Array.from(app.querySelectorAll<SVGTextElement>('text[data-meter-id]'))
     .find(node=>node.getAttribute('data-meter-id')===part.id);
   if(el)el.textContent=label;
   if(selection===part.id){
     const inspector=app.querySelector<HTMLElement>('#rc-meter-inspector');
     if(inspector)inspector.textContent=value?.status==='measured'&&value.volts!==null?
       'RC 采样电压：'+value.volts.toFixed(3)+' V · 理想高阻表笔':
       'RC 采样电压：—（'+(value?.reason??'不可用')+'）';
   }
 }
}
function gpioPwmAverageMarkup():string {
 const avg=lastGpio?.pwmAverage;
 if(!avg)return '';
 if(!avg.ok)return '<p class="gpio-d13-warning" id="gpio-pwm-average">'+escape(avg.reason)+'；平均亮度不可用</p>';
 const readings=project.parts.filter(p=>p.kind==='led').map(p=>{
  const r=avg.leds[p.id];
  if(!r)return '';
  return '<div class="gpio-reading"><span>LED '+escape(p.id)+' · PWM 平均电流</span><strong data-gpio-pwm-average="'+escape(p.id)+'">'+
   r.meanMilliAmps.toFixed(3)+'mA'+(r.overcurrent?' · 某相位过流':'')+'</strong></div>';
 }).join('');
 return '<div id="gpio-pwm-average">'+readings+'<small>冻结当前占空比与电路，联合求解 '+avg.states+
  ' 种相位；当前引脚和负载读数仍是瞬时值。发光为相对峰值电流近似，不模拟连续时间、视觉响应或真实亮度。</small>'+
  (avg.warnings.length?'<p class="gpio-d13-warning">'+escape(avg.warnings.join('；'))+'</p>':'')+'</div>';
}
function gpioSummaryMarkup():string {
 if(!lastGpio)return '';
 if(!lastGpio.ok)return '<p class="gpio-d13-warning">'+escape(lastGpio.reason)+'</p>'+gpioPwmAverageMarkup();
 const readings=project.parts.filter(p=>p.kind==='led').map(p=>{
   const sample=lastGpio?.leds[p.id];
   if(!sample)return '';
   const label=sample.status==='overcurrent'?'过流 · 未视为正常发光':
     sample.status==='unpowered'?'未供电':
     sample.lit?'已点亮':'熄灭';
   return '<div class="gpio-reading" data-gpio-led-status="'+escape(p.id)+'"><span>LED '+
     escape(p.id)+'</span><strong>'+sample.currentMilliAmps.toFixed(2)+
     'mA · '+label+'</strong></div>';
 }).join('');
 const pinReadings=UNO_DIGITAL_PINS.map(pin=>{
   const reading=lastGpio?.pins[pin.pin];
   if(!reading)return '';
   const direction=reading.milliAmps>0?'源出':reading.milliAmps<0?'灌入':'无电流';
   const current=(reading.milliAmps>0?'+':'')+reading.milliAmps.toFixed(3)+'mA';
   return '<div class="gpio-reading"><span>'+pin.label+' 驱动电流 · '+direction+'</span><strong data-gpio-drive-pin="'+pin.pin+'"'+
    (pin.pin===13?' id="gpio-drive-current"':'')+'>'+current+'</strong></div>';
 }).join('');
 const openReadings=UNO_DIGITAL_PINS.map(pin=>{
   const reading=lastGpio?.highImpedance?.[pin.pin];
   if(!reading)return '';
   return '<div class="gpio-reading"><span>'+pin.label+' 高阻态 · 端子电压</span><strong data-gpio-high-z-pin="'+pin.pin+'">'+
    (reading.volts===null?'浮置 / 未求解':reading.volts.toFixed(3)+'V')+'</strong></div>';
 }).join('');
 const pullUpReadings=UNO_DIGITAL_PINS.map(pin=>{
   const reading=lastGpio?.pullUps?.[pin.pin];
   if(!reading)return '';
   return '<div class="gpio-reading"><span>'+pin.label+' 内部上拉 · 30kΩ</span><strong data-gpio-pullup-pin="'+pin.pin+'">'+reading.volts.toFixed(3)+'V · '+reading.milliAmps.toFixed(3)+'mA</strong></div>';
 }).join('');
 const inputLabels={LOW:'LOW',HIGH:'HIGH',INDETERMINATE:'不确定电平',FLOATING:'浮置 / 未求解',INVALID:'无效 / 超出模型范围'};
 const inputReadings=UNO_DIGITAL_PINS.map(pin=>{
   const level=lastGpio?.inputLevels?.[pin.pin];
   if(!level)return '';
   return '<div class="gpio-reading"><span>'+pin.label+' 数字输入 · 电压判定</span><strong data-gpio-input-level="'+pin.pin+'" data-level="'+level+'">'+inputLabels[level]+'</strong></div>';
 }).join('');
 const adcReadings=UNO_DIGITAL_PINS.slice(14).map(pin=>{
   const reading=lastGpio?.adc?.[pin.pin];
   if(reading===undefined)return '';
   return '<div class="gpio-reading"><span>'+pin.label+' · 10-bit ADC</span><strong data-gpio-adc="'+pin.pin+'">'+(typeof reading==='number'?reading:reading==='FLOATING'?'浮置 / 未求解':'超出模型范围')+'</strong></div>';
 }).join('');
 const power=lastGpio.power5V;
 const powerReading=power?'<div class="gpio-reading"><span>5V 端子 · 教学供电</span><strong id="gpio-5v-reading">'+power.volts.toFixed(3)+'V · '+power.milliAmps.toFixed(3)+'mA</strong></div><small>5V 端子采用 0.1Ω 等效串联阻抗；未模拟稳压器限流、板卡耗电或热损坏。</small>':'';
 return '<p>'+escape(lastGpio.reason)+'</p>'+pinReadings+openReadings+pullUpReadings+inputReadings+(inputReadings?'<small>固定 5V 教学参考：≤1.5V 为 LOW，≥3.0V 为 HIGH（仅 0–5V 范围），中间电压不确定；此处为当前电气快照；串口 digitalRead 按各输出事件时刻独立求解。</small>':'')+adcReadings+(adcReadings?'<small>ADC：固定 5V 参考，0–1023，按当前电气快照量化；不模拟采样时间、噪声或输入电容。</small>':'')+powerReading+
   readings+gpioPwmAverageMarkup()+(lastGpio.warnings.length?'<p class="gpio-d13-warning">'+
      escape(lastGpio.warnings.join('；'))+'</p>':'')+
   '<small>仅为 5V/25Ω 输出级教学模型，灯亮由真实引脚网络计算；并非实际 AVR 芯片或 GPIO 额定值认证。</small>';
}
function serialText(view:UnoSerialSnapshot):string {
 const lines=view.lines.map(line=>'['+line.timeMs+' ms] '+line.text);
 if(view.pending)lines.push('[…ms] '+view.pending+' ▏');
 return lines.join('\n')||'（该时刻尚无串口输出）';
}
function unoSerialMarkup():string {
 if(!unoPreview?.ok)return '';
 const reading=sampleUnoSerialWithInputs(electricalProject(),unoPreview,unoPreviewTimeMs,momentary.pressed);
 if(!reading)return '';
 return '<section id="uno-serial-monitor" class="uno-serial-monitor" aria-label="教学串口监视器">'+
   '<div class="uno-serial-header"><strong>虚拟串口监视器 · '+reading.baudRate+' baud</strong>'+
   '<button type="button" data-action="uno-serial-export">导出 TXT</button></div>'+
   '<pre id="uno-serial-lines" role="log" aria-live="off">'+escape(serialText(reading))+'</pre>'+
   '<small id="uno-serial-status">'+(reading.truncated?'较早日志已截断，仅显示最近 40 行':'按时间光标展示 setup / loop 的确定性输出')+
   '；支持字面量、loop 中串口 digitalRead / analogRead 及 ADC 局部变量（可除以正整数）；按当前接线重建日志，非历史开关记录。方括号表示无法确定的读取（含求解预算限制）。</small></section>';
}
/** A switch state is a normal saved/undoable project edit, not a runtime event log. */
function unoSwitchControls():string {
 if(!unoSwitchPreviewActive)return '';
 const wired=new Set(project.wires.flatMap(w=>[w.from.componentId,w.to.componentId]));
 const switches=project.parts.filter(p=>p.kind==='switch'&&wired.has(p.id));
 if(!switches.length)return '';
 return '<section id="uno-live-switches" aria-label="输入开关"><strong>输入开关</strong><small>切换后按当前接线重新计算整个固定分支，保留时间光标；开关状态保存到工程，可撤销（撤销会结束预览）。不记录历史事件。</small>'+
  switches.map(p=>'<button type="button" data-action="uno-switch-toggle" data-switch-id="'+escape(p.id)+'" aria-pressed="'+Boolean(p.closed)+'">'+escape(p.name||p.id)+' · '+(p.closed?'闭合':'断开')+'</button>').join('')+'</section>';
}
function wiredMomentaryButtons():Part[] {
 const wired=new Set(project.wires.flatMap(w=>[w.from.componentId,w.to.componentId]));
 for(const contact of project.insertions??[])wired.add(contact.componentId);
 return project.parts.filter(p=>p.kind==='pushbutton'&&wired.has(p.id));
}
function momentaryCanvasEnabled():boolean {
 return workspaceView==='circuit'&&!showProjects&&!showExamples&&!bomOpen&&!schematicOpen&&!scopeOpen&&
  !wiring&&!notePlacement&&!spaceHeld&&Boolean(unoPreview?.ok||unoSwitchPreviewActive||(isRunning&&simulationMode!=='rc'));
}
function unoButtonControls():string {
 if(!unoPreview?.ok&&!unoSwitchPreviewActive)return '';
 const buttons=wiredMomentaryButtons();
 if(!buttons.length)return '';
 return '<section id="uno-momentary-buttons" aria-label="瞬时按钮"><strong>瞬时按钮</strong><small>按住导通，松开断开；可直接按压画布上的红色按钮，或使用此处控件及空格 / Enter。状态仅用于当前仿真，不保存到工程。</small>'+
  buttons.map(p=>'<button type="button" style="touch-action:none;user-select:none" data-uno-momentary="'+escape(p.id)+'" aria-pressed="'+momentary.pressed.has(p.id)+'">'+escape(p.name||p.id)+' · '+(momentary.pressed.has(p.id)?'按下':'释放')+'</button>').join('')+'</section>';
}
function unoPreviewMarkup():string {
 if(!unoPreview)return '';
 if(!unoPreview.ok)return '<section id="uno-preview" class="uno-preview-panel" role="status">'+
   '<strong>此草图暂不支持预览</strong><p>'+escape(unoPreview.reason)+'</p>'+
   '<small>不会执行任意 Arduino C++，也不会向浏览器注入代码。</small>'+unoSwitchControls()+unoButtonControls()+'</section>';
 const frame=sampleUnoPreview(unoPreview,unoPreviewTimeMs);
 if(!frame)return '';
 const end=unoTimelineEnd(unoPreview),d13Level=unoBoardLevel(frame.gpio,13);
 return '<section id="uno-preview" class="uno-preview-panel" role="status">'+
   '<strong>Arduino Uno · 数字 GPIO / 串口受限时序预览</strong>'+
   '<div class="uno-readouts"><span>D13 状态 <b id="uno-level" data-level="'+d13Level+'">'+UNO_BOARD_LEVEL_TEXT[d13Level]+'</b></span>'+
   '<span>时间 <b id="uno-preview-time">'+frame.elapsedMs+' ms</b></span>'+
   '<span id="uno-stage">'+(frame.stage==='setup'?'setup 初始化':'loop 循环')+'</span><span>第 <b id="uno-cycle">'+(frame.stage==='setup'?'—':frame.cycle+1)+'</b> 轮</span></div>'+
   (frame.gpio.some(p=>p.pin!==13)?'<div class="uno-readouts" aria-label="其他 GPIO 模式与输出">'+frame.gpio.filter(p=>p.pin!==13).map(p=>{
    const level=unoBoardLevel(frame.gpio,p.pin);
    return '<span>'+UNO_DIGITAL_PINS[p.pin].label+' <b data-uno-gpio="'+p.pin+'" data-level="'+level+'">'+(p.pwmDuty===undefined?UNO_BOARD_LEVEL_TEXT[level]:'PWM '+p.pwmDuty+'/255 · '+UNO_BOARD_LEVEL_TEXT[level])+'</b></span>';
   }).join('')+'</div><small>全部数字 GPIO 可接线并联合求解受支持的直流负载；未配置 / INPUT 的接线引脚为理想高阻态；接线 INPUT / INPUT_PULLUP 显示端子电压的保守逻辑判定；未配置引脚不推断输入。板卡小灯：灰色未配置、蓝色 INPUT、浅绿色 INPUT_PULLUP、深色 LOW、黄色 HIGH。</small>':'')+
   (unoPreview.inputBranch?'<small id="uno-input-branch">固定接线输入分支：'+UNO_DIGITAL_PINS[unoPreview.inputBranch.inputPin].label+' · '+(unoPreview.inputBranch.inputHigh?'HIGH':'LOW')+' → '+UNO_DIGITAL_PINS[unoPreview.inputBranch.outputPin].label+'；切换开关自动重新求解，其他电气编辑结束预览。</small>':'')+
   (unoPreview.adcPwm?'<small id="uno-adc-pwm">ADC → PWM：'+UNO_DIGITAL_PINS[unoPreview.adcPwm.inputPin].label+' · '+unoPreview.adcPwm.adc+' → '+UNO_DIGITAL_PINS[unoPreview.adcPwm.outputPin].label+' · '+unoPreview.adcPwm.duty+'/255；当前接线的独立输入快照，非历史采样。</small>':'')+unoSwitchControls()+unoButtonControls()+
   '<label for="uno-time">仿真时间（0–'+end+'ms）</label>'+
   '<input type="range" id="uno-time" min="0" max="'+end+'" step="1" value="'+unoPreviewTimeMs+'" aria-label="Arduino 时序预览时间光标"/>'+
   '<label for="uno-time-exact">精确时间（毫秒）</label>'+
   '<input type="number" id="uno-time-exact" min="0" max="'+end+'" step="1" value="'+unoPreviewTimeMs+'"/>'+
   '<button type="button" data-action="uno-time-prev">上一事件</button>'+
   '<button type="button" data-action="uno-time-next">下一事件</button>'+
   '<small>按毫秒定位；事件按钮跳转至初始化、GPIO 写入、串口输出或循环边界。PWM 为当前相位的瞬时电平和负载，不是平均电流或亮度；不逐个跳转 PWM 边沿。</small>'+
   '<small>初始化 '+unoPreview.setupDurationMs+'ms · 循环周期 '+unoPreview.periodMs+'ms · '+unoPreview.statementCount+
     ' 条受支持语句。外接电路按电气连接计算，非完整 AVR/GPIO 硬件仿真。</small>'+
   ((unoPreview.d13Configured||hasUnoExternalWiring(project))?'<section id="gpio-external-status" class="gpio-external-status" aria-label="GPIO 外接负载仿真">'+gpioSummaryMarkup()+'</section>':'')+
   unoSerialMarkup()+'</section>';
}
function syncUnoBoardReadouts(frame:readonly {pin:number;configured:boolean;high:boolean;mode?:'INPUT'|'INPUT_PULLUP'}[]){
 app.querySelectorAll<SVGCircleElement>('.item[data-part] [data-uno-board-pin]').forEach(el=>{
   const level=unoBoardLevel(frame,Number(el.getAttribute('data-uno-board-pin')));
   el.setAttribute('data-level',level);
   el.setAttribute('fill',UNO_BOARD_LEVEL_FILL[level]);
 });
}
function refreshUnoPreview(){
 if(!unoPreview?.ok)return;
 const frame=sampleUnoPreview(unoPreview,unoPreviewTimeMs);
 if(!frame)return;
 lastGpio=analyzeUnoGpioDisplay(electricalProject(),frame,momentary.pressed);
 const label=app.querySelector<HTMLElement>('#uno-level');
 if(label){const level=unoBoardLevel(frame.gpio,13);label.textContent=UNO_BOARD_LEVEL_TEXT[level];label.dataset.level=level;}
 for(const pin of frame.gpio){
   const output=app.querySelector<HTMLElement>('[data-uno-gpio="'+pin.pin+'"]');
   if(output){const level=unoBoardLevel(frame.gpio,pin.pin);output.textContent=pin.pwmDuty===undefined?UNO_BOARD_LEVEL_TEXT[level]:'PWM '+pin.pwmDuty+'/255 · '+UNO_BOARD_LEVEL_TEXT[level];output.dataset.level=level;}
 }
 const time=app.querySelector<HTMLElement>('#uno-preview-time');
 if(time)time.textContent=frame.elapsedMs+' ms';
 for(const id of ['#uno-time','#uno-time-exact']){
   const input=app.querySelector<HTMLInputElement>(id);
   if(input)input.value=String(frame.elapsedMs);
 }
 const cycle=app.querySelector<HTMLElement>('#uno-cycle');
 if(cycle)cycle.textContent=frame.stage==='setup'?'—':String(frame.cycle+1);
 const stage=app.querySelector<HTMLElement>('#uno-stage');
 if(stage)stage.textContent=frame.stage==='setup'?'setup 初始化':'loop 循环';
 syncUnoBoardReadouts(frame.gpio);
 app.querySelectorAll<SVGCircleElement>('[data-uno-d13-led]').forEach(el=>
   el.setAttribute('fill',frame.high?'#ffca36':'#667f8b'));
 const serial=sampleUnoSerialWithInputs(electricalProject(),unoPreview,unoPreviewTimeMs,momentary.pressed);
 if(serial){
   const output=app.querySelector<HTMLElement>('#uno-serial-lines');
   if(output)output.textContent=serialText(serial);
   const status=app.querySelector<HTMLElement>('#uno-serial-status');
   if(status)status.textContent=(serial.truncated?'较早日志已截断，仅显示最近 40 行':'按时间光标展示 setup / loop 的确定性输出')+'；支持字面量、loop 中串口 digitalRead / analogRead 及 ADC 局部变量（可除以正整数）；按当前接线重建日志，非历史开关记录。方括号表示无法确定的读取（含求解预算限制）。';
 }
 const ext=app.querySelector<HTMLElement>('#gpio-external-status');
 if(ext)ext.innerHTML=gpioSummaryMarkup();
 app.querySelectorAll<SVGCircleElement>('[data-gpio-glow]').forEach(el=>{
   const id=el.getAttribute('data-gpio-glow')!;
   el.setAttribute('opacity',unoGpioGlowOpacity(lastGpio,id));
 });
 const inspector=app.querySelector<HTMLElement>('#gpio-led-inspector');
 const selected=selection&&lastGpio?.ok?lastGpio.leds[selection]:null;
 if(inspector)inspector.textContent=selected?
   'GPIO 负载电流：'+selected.currentMilliAmps.toFixed(3)+'mA · '+
   (selected.status==='overcurrent'?'过流':selected.lit?'点亮':'熄灭'):'GPIO 负载读数尚不可用';
}
function art(c:Part,liveMomentary=false,livePot=false){
 const [w,h]=size[c.kind];
 const probe=lastAnalysis?.meters[c.id];
 const rcProbe=c.kind==='multimeter'?rcMeterReading(c.id):null;
 const probeText=rcProbe?(rcProbe.status==='measured'&&rcProbe.volts!==null?rcProbe.volts.toFixed(2):'----'):
   (probe?.status==='measured'&&probe.volts!==null?probe.volts.toFixed(2):'----');
 const ampReading=c.kind==='ammeter'?
   (simulationMode==='rc'?rcAmmeterReading(c.id):simulationMode==='nonlinear'?lastAnalysis?.ammeters[c.id]:null):null;
 const ampText=currentText(ampReading??null);
 if(c.kind==='battery')return '<rect x="8" y="10" width="76" height="119" rx="12" fill="#303b43"/><rect x="8" y="10" width="76" height="32" rx="9" fill="#eca738"/><text x="46" y="86" font-size="25" text-anchor="middle" fill="white">9V</text><text x="70" y="42" fill="white">+</text><text x="70" y="108" fill="white">−</text>';
 if(c.kind==='resistor')return resistorArtwork(c);
 if(c.kind==='led'){
   const appearance=ledAppearance(c.ledColor);
   return '<path d="M0 65H110" stroke="#b6c1c7" stroke-width="5"/>'+
     '<path class="led-lens" d="M34 64V42a21 21 0 0 1 42 0v22z" fill="'+appearance.shell+'"/>'+
     '<rect class="led-lens-foot" x="32" y="61" width="46" height="12" rx="4" fill="'+appearance.foot+'"/>'+
     '<path d="M45 42a11 11 0 0 1 12-12" stroke="#fff8" fill="none" stroke-width="4"/>';
 }
 if(c.kind==='switch')return '<path d="M0 55H30M110 55H140" stroke="#a9b2bd" stroke-width="5"/><rect x="28" y="25" width="84" height="62" rx="9" fill="#485969"/><rect x="'+(c.closed?68:37)+'" y="32" width="38" height="46" rx="7" fill="#d1dbe0"/><text x="43" y="20" font-size="12" fill="#516779">'+(c.closed?'ON':'OFF')+'</text>';
 if(c.kind==='pushbutton'){
   const pressed=liveMomentary&&momentary.pressed.has(c.id);
   const control=liveMomentary?'<g data-uno-momentary="'+escape(c.id)+'" role="button" tabindex="0" aria-label="'+escape((c.name||c.id)+' · 按住导通，松开断开')+'" aria-pressed="'+pressed+'" style="touch-action:none;cursor:pointer;user-select:none"><title>按住导通，松开断开</title>':'<g>';
   return '<path d="M0 65H28M82 65H110M0 35H28M82 35H110" stroke="#a7b0b9" stroke-width="5"/><rect x="23" y="26" width="65" height="65" rx="8" fill="#59646b"/>'+control+
    '<circle cx="55" cy="57" r="'+(pressed?19:22)+'" fill="'+(pressed?'#963d34':'#d96153')+'"/><circle cx="55" cy="53" r="12" fill="'+(pressed?'#be5c51':'#ea877e')+'"/></g>';
 }
 if(c.kind==='potentiometer'){
   const position=livePot?(runtimePotPositions.get(c.id)??c.wiperPercent??50):(c.wiperPercent??50);
   const control=livePot?'<g data-pot-knob="'+escape(c.id)+'" role="slider" tabindex="0" aria-label="'+escape((c.name||c.id)+' · 电位器滑片位置')+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+position+'" aria-valuetext="'+position+'%" style="touch-action:none;cursor:grab;user-select:none"><title>仿真期间转动旋钮，方向键微调；停止后恢复设计值</title>':'<g>';
   return '<path d="M0 90H34M86 90H120M60 75v33" stroke="#a6b4bb" stroke-width="4"/>'+control+
    '<circle cx="60" cy="54" r="42" fill="#2d8cbb"/><circle cx="60" cy="54" r="30" fill="#4dadd2"/><path d="M60 54V24" transform="rotate('+(-135+270*position/100)+' 60 54)" stroke="white" stroke-width="5"/>'+
    (livePot?'<text x="60" y="61" text-anchor="middle" font-size="12" fill="white" pointer-events="none">'+position+'%</text>':'')+'</g>';
 }
 if(c.kind==='capacitor')return '<path d="M0 79H30M64 79H95" stroke="#b2bbc1" stroke-width="5"/><rect x="29" y="23" width="37" height="75" rx="12" fill="#278ac1"/><path d="M40 31v56" stroke="#c6ebfd" stroke-width="6"/><text x="47" y="111" fill="#466775" font-size="11" text-anchor="middle">'+(c.value??100)+'µF</text>';
 if(c.kind==='buzzer')return '<path d="M0 90H29M81 90H110" stroke="#bac3ca" stroke-width="5"/><rect x="21" y="20" width="70" height="79" rx="12" fill="#323b46"/><circle cx="55" cy="56" r="31" fill="#151f29" stroke="#68717d" stroke-width="5"/><circle cx="55" cy="56" r="9" fill="#46515f"/>';
 if(c.kind==='multimeter')return '<rect x="8" y="4" width="129" height="152" rx="13" fill="#e1ac34" stroke="#be8427" stroke-width="3"/><rect x="25" y="23" width="95" height="48" rx="5" fill="#a7bfba"/><text data-meter-id="'+c.id+'" x="116" y="57" font-size="22" text-anchor="end" font-family="monospace" fill="#27493e">'+probeText+'</text><circle cx="73" cy="112" r="27" fill="#323940"/><path d="M73 112v-18" stroke="white" stroke-width="4"/>';
 if(c.kind==='ammeter')return '<rect x="8" y="4" width="129" height="152" rx="13" fill="#437e92" stroke="#295c70" stroke-width="3"/>'+
   '<rect x="25" y="23" width="95" height="48" rx="5" fill="#bcd8d8"/>'+
   '<text data-ammeter-id="'+c.id+'" x="115" y="56" font-size="21" text-anchor="end" font-family="monospace" fill="#173c46">'+ampText+'</text>'+
   '<text x="115" y="86" text-anchor="end" font-size="12" fill="#f3fbfc">mA · SHUNT 0.1Ω</text>'+
   '<circle cx="73" cy="115" r="27" fill="#203f4d"/><text x="73" y="124" text-anchor="middle" font-size="26" font-weight="bold" fill="#f9f8ec">A</text>';
 if(c.kind==='servo')return '<path d="M0 75H25M0 95H25M0 115H25" stroke="#bda373" stroke-width="4"/><rect x="23" y="37" width="123" height="77" rx="9" fill="#2b74aa"/><circle cx="98" cy="37" r="23" fill="#d7dde1"/><path d="M98 37V5" stroke="#f3f4f4" stroke-width="11"/>';
 if(c.kind==='arduino')return '<rect x="4" y="4" width="196" height="164" rx="12" fill="#2276aa" stroke="#125983" stroke-width="3"/><rect x="25" y="55" width="78" height="45" rx="4" fill="#263e51"/><rect x="4" y="45" width="35" height="34" rx="4" fill="#c1cfd5"/><rect x="40" y="126" width="33" height="39" rx="4" fill="#26313a"/><text x="99" y="45" fill="white" font-size="20" font-weight="bold">UNO</text><text x="90" y="122" fill="#e4f5ff" font-size="14">ARDUINO</text>'+unoBoardIndicators(c.id!=='sample'&&unoPreview?.ok?sampleUnoPreview(unoPreview,unoPreviewTimeMs)?.gpio??[]:[])+
   '<circle data-uno-d13-led cx="160" cy="52" r="9" fill="'+
     (c.id!=='sample'&&unoPreview?.ok&&sampleUnoPreview(unoPreview,unoPreviewTimeMs)?.high?'#ffca36':'#667f8b')+
     '" stroke="#d6ecf3" stroke-width="2"/>'+
   '<text x="160" y="75" text-anchor="middle" font-size="10" fill="#fff">D13</text>';
 return '<rect x="2" y="2" width="'+(w-4)+'" height="'+(h-4)+'" rx="9" fill="#f6f7f6" stroke="#bdc9cc" stroke-width="3"/><path d="M18 35h404 M18 167h404" stroke="#e06a6a" stroke-width="2"/><path d="M18 48h404 M18 180h404" stroke="#5d9fd4" stroke-width="2"/>'+Array.from({length:22},(_,x)=>Array.from({length:10},(_,y)=>'<circle cx="'+(28+x*18)+'" cy="'+(67+y*9)+'" r="2.8" fill="#89959b"/>').join('')).join('') }
/** One geometry source for the cursor ghost and the eventual committed conductor.
 * Mouse movement with no real destination remains user-directed HV/VH;
 * near a real pin and without manual waypoints it previews a safe detour.
 */
function draftWireGeometry(from:Point,to:Point):{path:string;corner:Point;turns:Point[]}{
 let vertices:Point[]|null=null;
 if(wiring&&!wiringBends.length&&
     (!wiringHover||validWireTarget(wiring,wiringHover.endpoint))){
   const transient:Wire={id:'draft',from:wiring,to:wiringHover?.endpoint??wiring,
     color:activeWireColor,routing:wiringDirection,autoAvoid:true};
   vertices=draftWireVertices(transient,project.wires,project.parts,[from,to],!wiringHover);
 }
 const first=wiringBends[0]??to;
 const fallback=wiringDirection==='horizontal'?{x:first.x,y:from.y}:{x:from.x,y:first.y};
 return {
   path:vertices?'M'+vertices.map(point=>point.x+' '+point.y).join(' L'):
     wirePath([from,...wiringBends,to],true,wiringDirection),
   corner:vertices?.[1]??fallback,
   turns:vertices?.slice(2,-1).filter((point,index)=>{
     const before=vertices![index+1],after=vertices![index+3];
     const priorVertical=before.x===point.x;
     const followingVertical=point.x===after.x;
     return priorVertical!==followingVertical;
   })??[]
 };
}
function renderDraftTurns(turns:readonly Point[]):string {
 return turns.slice(0,28).map((p,i)=>
   '<circle class="wire-preview-auto-corner" data-route-turn="'+i+'" cx="'+p.x+
   '" cy="'+p.y+'" r="3.5" pointer-events="none"/>').join('');
}
function canvas(){
 // The ordered visual stack defines which wire jumps over crossings;
 // selection changes SVG order only, never the stored electrical connections.
 const orderedWires=[...project.wires].sort((a,b)=>
   Number(a.id===selection||selectedWireIds.has(a.id))-
   Number(b.id===selection||selectedWireIds.has(b.id)));
 const painted=profileEditorPhase('wire-routes',()=>paintCrossingWires(orderedWires,project.parts,6,
   endpointDrag?{id:endpointDrag.id,side:endpointDrag.side,point:endpointDrag.preview}:null,project.wires));
 const wireColors=new Map(project.wires.map(w=>[w.id,w.color]));
 const wireModels=new Map(project.wires.map(w=>[w.id,w]));
 const wireRoutes=painted.filter(w=>w.hitPath).map(w=>{
   const selected=selection===w.id||selectedWireIds.has(w.id);
   // Keep the 17 CSS-pixel hit geometry without submitting a transparent
   // stroke for painting. SVG pointer-events:stroke tests the stroke area
   // regardless of the stroke paint value. The colored conductor is separate.
   const hit='<path class="wire-hit" data-wire="'+w.id+'" d="'+w.hitPath+
     '" fill="none" stroke="none" stroke-width="17" vector-effect="non-scaling-stroke"/>';
   const clear=w.bridgeBackdrops.map(arc=>
     '<path class="wire-bridge-clear" data-bridge-for="'+w.id+'" d="'+arc+
     '" stroke-width="'+(selected?12:9)+'" fill="none" pointer-events="none"/>').join('');
   const model=wireModels.get(w.id);
   const connector=model?wireConnectorMarkup(model,project.parts):'';
   const visible=clear+'<path class="wire" data-wire="'+w.id+'" data-crossovers="'+w.bridgeCount+
     '" data-wire-type="'+(model?.type??'normal')+
     '" d="'+w.displayPath+'" stroke="'+wireColors.get(w.id)+
     '" stroke-width="'+(selected?8:model?.type==='hookup'?6:5)+
     '" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'+connector;
   return {hit,visible};
 });
 // Broad invisible pick paths come first, every actually visible conductor
 // afterwards, so the hit path of a later crossing never steals another line.
 const wires='<g data-wire-sublayer="hit-targets">'+wireRoutes.map(w=>w.hit).join('')+'</g>'+
   '<g data-wire-sublayer="conductors">'+wireRoutes.map(w=>w.visible).join('')+'</g>';
  const bendHandles=project.wires.filter(w=>w.id===selection).map(w=>
    (w.bends??[]).map((p,i)=>'<circle class="bend-handle" data-wire="'+w.id+'" data-bend-index="'+i+'" data-selected="'+(selectedBend?.id===w.id&&selectedBend.index===i)+'" cx="'+p.x+'" cy="'+p.y+'" r="8" fill="#ffffff" stroke="#17ad61" stroke-width="3" tabindex="0" role="button" aria-label="导线折点 '+(i+1)+'：按 Delete 删除"/>').join('')
  ).join('');
  const readings=isRunning&&simulationMode==='classic'?evaluate(electricalProject(),momentary.pressed):null;
 // During a single lead-part drag, show only stationary occupied sockets.
 // The saved insertion list is deliberately not edited until pointer-up.
 const movingLead=drag?.ids.length===1?project.parts.find(p=>p.id===drag?.ids[0]&&
   (p.kind==='resistor'||p.kind==='led')):undefined;
 const stationaryContacts=(project.insertions??[]).filter(i=>i.componentId!==movingLead?.id);
 const occupiedHoles=new Set(stationaryContacts.map(i=>i.boardId+'::'+i.holeId));
 const insertedPins=new Set(stationaryContacts.flatMap(x=>[x.componentId+'::'+x.pinId,x.boardId+'::'+x.holeId]));
 // A raw geometric preview, not a promise of the eventual snapped fit.
 // Keep all preview shapes outside the terminal hit layers.
 const socketPreview=movingLead?Object.keys(pins[movingLead.kind]).map(pinId=>{
   const at=pinWorld({componentId:movingLead.id,pinId},[movingLead]);
   const hit=at&&nearestBreadboardHole(project,at,5.5);
   if(!hit)return '';
   const occupied=occupiedHoles.has(hit.boardId+'::'+hit.holeId);
   return '<circle data-insertion-preview="'+(occupied?'conflict':'available')+
     '" data-preview-board="'+escape(hit.boardId)+'" data-preview-hole="'+escape(hit.holeId)+
     '" cx="'+hit.position.x+'" cy="'+hit.position.y+'" r="7" fill="none" stroke="'+
     (occupied?'#d43b3b':'#159b64')+'" stroke-width="2.5" vector-effect="non-scaling-stroke" pointer-events="none"/>';
 }).join(''):'';
 // Breadboards are the substrate: draw them behind inserted resistors and LEDs.
 const liveButtons=new Set(momentaryCanvasEnabled()?wiredMomentaryButtons().map(p=>p.id):[]);
 const renderPart=(c:Part,socketsOnly=false):string=>{
    const [w,h]=size[c.kind],board=c.kind==='breadboard';
    const liveMomentary=liveButtons.has(c.id);
     const livePot=c.kind==='potentiometer'&&momentaryCanvasEnabled();
    const glow=c.kind==='led'&&isRunning&&(simulationMode==='classic'?readings?.lit:lastAnalysis?.leds[c.id]?.lit)?
      '<circle class="led-glow" cx="54" cy="49" r="52" fill="'+ledAppearance(c.ledColor).glow+'" opacity=".2"/>':'';
    const gpioGlow=c.kind==='led'&&unoPreview?.ok?
      '<circle data-gpio-glow="'+c.id+'" cx="54" cy="49" r="52" fill="'+ledAppearance(c.ledColor).glow+'" opacity="'+
      unoGpioGlowOpacity(lastGpio,c.id)+'"/>':'';
    // Dense board rows are spaced 9 world units: a broad hit halo would
    // cover all conductor paths on the surface. Board art itself uses
    // nearby-terminal fallback; only the real hole centers capture above wires.
    const pinsSvg=board&&!socketsOnly?'':Object.entries(pins[c.kind])
      .filter(([name])=>!board||(name!=='plus'&&name!=='minus'))
      .map(([name,p])=>{
        const inserted=insertedPins.has(c.id+'::'+name);
        return '<circle class="pin-hit" data-part="'+c.id+'" data-pin="'+name+'" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(board?5.25:c.kind==='arduino'?UNO_SOCKET_HIT_RADIUS:13)+'" fill="transparent" pointer-events="all" aria-hidden="true"/>'+
          '<circle class="pin" data-part="'+c.id+'" data-pin="'+name+'" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(board?4.4:c.kind==='arduino'?4:7)+'"'+(board?' data-socket-occupancy="'+(inserted?'occupied':'available')+'"':'')+' fill="'+(board?(inserted?'#19bd89':'transparent'):inserted?'#19bd89':'#e6c08a')+'" stroke="'+(inserted?'#057d62':board?'#b2c4cb':'#a58142')+'" stroke-width="'+(board?1.2:2)+'"><title>'+name+(inserted?(board?' · 元件引脚已占用':' · 已插入'):'')+'</title></circle>';
      }).join('');
    const layerClass=socketsOnly?'breadboard-sockets':'item '+(selectedIds.has(c.id)?'selected':'');
    const accessibility=socketsOnly?'':(liveMomentary||livePot)?' role="group" aria-label="'+escape(labels[c.kind]+' '+(c.name||c.id))+'"':
      ' tabindex="0" role="button" aria-label="'+escape(labels[c.kind]+' '+(c.name?c.name+' ':'')+c.id)+'" aria-pressed="'+selectedIds.has(c.id)+'"';
    return '<g class="'+layerClass+'" data-part="'+c.id+'"'+accessibility+
      ' transform="translate('+c.x+' '+c.y+')"><g transform="rotate('+c.rotation+' '+w/2+' '+h/2+')">'+
      (socketsOnly?'':glow+gpioGlow+art(c,liveMomentary,livePot))+pinsSvg+'</g></g>';
  };
  const boards=project.parts.filter(c=>c.kind==='breadboard');
  const substrate=boards.map(c=>renderPart(c)).join('');
  const boardSockets=boards.map(c=>renderPart(c,true)).join('');
  const components=project.parts.filter(c=>c.kind!=='breadboard').map(c=>renderPart(c)).join('');
  const wireSource=wiring&&pinWorld(wiring,project.parts);
 const wireEnd=wiringHover?.point??wiringCursor??wireSource;
 const endLabel=wiringHover?.endpoint.pinId??'';
 const draftGeometry=wireSource&&wireEnd?draftWireGeometry(wireSource,wireEnd):null;
 const draftWire=wireSource&&wireEnd?
   '<g id="wire-preview" aria-hidden="true" pointer-events="none">'+
   '<line id="wire-align-guide" class="wire-align-guide" x1="'+(wiringDirection==='horizontal'?wireEnd.x:0)+'" y1="'+(wiringDirection==='horizontal'?-500:wireEnd.y)+'" x2="'+(wiringDirection==='horizontal'?wireEnd.x:1100)+'" y2="'+(wiringDirection==='horizontal'?1500:wireEnd.y)+'"/>'+
   '<path id="wire-preview-path" class="wire-preview-path" stroke="'+activeWireColor+'" d="'+draftGeometry!.path+'"/>'+
   '<circle class="wire-preview-source" cx="'+wireSource.x+'" cy="'+wireSource.y+'" r="9" style="stroke:'+activeWireColor+'"/>'+
   wiringBends.map(p=>'<circle class="wire-preview-bend" cx="'+p.x+'" cy="'+p.y+'" r="5"/>').join('')+
   '<circle id="wire-direction-corner" class="wire-preview-corner" cx="'+draftGeometry!.corner.x+'" cy="'+draftGeometry!.corner.y+'" r="4"/>'+
    '<g id="wire-preview-auto-corners">'+renderDraftTurns(draftGeometry!.turns)+'</g>'+
   '<rect id="wire-preview-target" class="wire-preview-target" x="'+(wireEnd.x-7)+'" y="'+(wireEnd.y-7)+'" width="14" height="14" rx="2" opacity="'+(wiringHover?'1':'0')+'" data-valid="'+(wiringHover&&validWireTarget(wiring!,wiringHover.endpoint)?'true':'false')+'"/>'+
   '<g id="wire-target-label" class="wire-target-label" transform="translate('+(wireEnd.x+12)+' '+(wireEnd.y-16)+')" opacity="'+(wiringHover?'1':'0')+'"><rect x="0" y="-15" width="'+Math.max(48,endLabel.length*8+12)+'" height="22" rx="3"/><text x="7" y="0">'+escape(endLabel)+'</text></g>'+
   '</g>':'';
 const activeBend=bendDrag;
 const guidePoint=activeBend&&project.wires.find(w=>w.id===activeBend.id)?.bends?.[activeBend.index];
 const snapMemory=bendDrag?.snap;
 const snapLines=guidePoint&&snapMemory?
   '<g id="bend-snap-guides" aria-hidden="true" pointer-events="none">'+
   (snapMemory.x?.kind==='alignment'||snapMemory.terminal?
     '<line class="bend-snap-guide" x1="'+guidePoint.x+'" y1="-500" x2="'+guidePoint.x+'" y2="1500"/>':'')+
   (snapMemory.y?.kind==='alignment'||snapMemory.terminal?
     '<line class="bend-snap-guide" x1="-500" y1="'+guidePoint.y+'" x2="1500" y2="'+guidePoint.y+'"/>':'')+
   '</g>':'';
 const marqueeMarkup=marquee?.active?'<rect class="marquee-box" x="'+Math.min(marquee.start.x,marquee.end.x)+'" y="'+Math.min(marquee.start.y,marquee.end.y)+'" width="'+Math.abs(marquee.start.x-marquee.end.x)+'" height="'+Math.abs(marquee.start.y-marquee.end.y)+'"/>':'';
 const terminalHandles=project.wires.filter(w=>w.id===selection).map(w=>{
   const coords=wirePoints(w,project.parts);
   if(!coords)return '';
   if(endpointDrag?.id===w.id)coords[endpointDrag.side==='from'?0:coords.length-1]=endpointDrag.preview;
   return [['from',coords[0]],['to',coords[coords.length-1]]].map(([side,p])=>{
     const point=p as Point;
     return '<circle class="endpoint-handle" data-wire="'+w.id+'" data-wire-end="'+side+'" cx="'+point.x+'" cy="'+point.y+'" r="10" fill="white" stroke="#0e9e95" stroke-width="3"><title>拖动重接 '+(side==='from'?'起点':'终点')+'</title></circle>';
   }).join('');
 }).join('');
 const noteLayer=notesVisible?renderCircuitNotes(project.notes??[],selectedNoteId):'';
 const hoverMarkup='<g id="pin-hover" aria-hidden="true" pointer-events="none" opacity="0"><rect x="-6" y="-6" width="12" height="12" rx="2"/>'+
    '<g transform="translate(13 -13)"><rect id="pin-hover-backdrop" x="0" y="-14" width="50" height="20" rx="2"/>'+
    '<text id="pin-hover-label" x="6" y="0"></text></g></g>';
  const layers=composeCircuitLayers({
    substrate,wires,'board-sockets':boardSockets,components,
    'wire-controls':bendHandles+terminalHandles,
    overlays:noteLayer+marqueeMarkup+snapLines+draftWire+socketPreview+hoverMarkup
  });
  return '<svg id="board" viewBox="0 0 1100 800"><defs><pattern id="dot" width="21" height="21" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#c5cfd3"/></pattern></defs><rect width="1100" height="800" fill="#f3f5f6"/><rect width="1100" height="800" fill="url(#dot)"/><g id="scene" transform="translate('+panX+' '+panY+') scale('+zoom+')">'+layers+'</g></svg>';
}

/** Hide only offscreen plain conductors and their matching native hit
 * geometry. Keep DOM identity, full paths and project routing intact.
 * Cache by node + exact path; moving an obstacle or part invalidates changed
 * paths automatically, and replaced scenes cannot retain old geometry.
 */
const wireBoundsCache=new WeakMap<SVGPathElement,{path:string;bounds:WireBounds|null}>();
function syncWireViewport(){
 if(project.wires.length<WIRE_CULL_THRESHOLD)return;
 profileEditorPhase('wire-viewport',()=>{
  const board=app.querySelector<SVGSVGElement>('#board');
  const scene=app.querySelector<SVGGElement>('#scene');
  if(!board||!scene)return;
  // Crossovers and connector decorations must retain their full visual stack.
  const matrix=scene.getScreenCTM();
  const viewport=matrix&&!scene.querySelector('.wire-bridge-clear,.wire-connectors')?
   wireViewportBounds(board.getBoundingClientRect(),matrix):null;
  for(const node of Array.from(scene.querySelectorAll<SVGPathElement>('.wire[data-wire],.wire-hit[data-wire]'))){
   const id=node.getAttribute('data-wire')??'';
   const path=node.getAttribute('d')??'';
   let cached=wireBoundsCache.get(node);
   if(!cached||cached.path!==path){
    cached={path,bounds:linearPathBounds(path)};
    wireBoundsCache.set(node,cached);
   }
   const hidden=id!==selection&&!selectedWireIds.has(id)&&!circuitNetFocus?.wireIds.has(id)&&outsideWireViewport(cached.bounds,viewport);
   if(node.hasAttribute('data-viewport-culled')!==hidden)node.toggleAttribute('data-viewport-culled',hidden);
  }
 });
}
function refreshScene(){
 const original=app.querySelector('#scene');
 if(!original)return;
 const wrapper=document.createElement('div');
 wrapper.innerHTML=canvas();
 const latest=wrapper.querySelector('#scene');
 if(latest)original.innerHTML=latest.innerHTML;
 syncWireViewport();
 applyCircuitNetFocus();
}
/** Camera-only updates keep the existing SVG, focus and circuit geometry.
 * During an active gesture or simulation/modal workflow retain the full
 * render path, which also refreshes its transient state and solver panels.
 */
function renderCamera(){
 const scene=app.querySelector<SVGGElement>('#scene');
 const readout=app.querySelector<HTMLOutputElement>('#canvas-zoom');
 if(!scene||!readout||workspaceView!=='circuit'||showProjects||showExamples||
    showCode||bomOpen||schematicOpen||scopeOpen||isRunning||unoPreview||
    drag||noteDrag||notePlacement||bendDrag||segmentDrag||endpointDrag||
    marquee||panDrag||wireDrag||wiring||spaceHeld){
   render();return;
 }
 const cameraStart=startEditorPhase();
 scene.setAttribute('transform','translate('+panX+' '+panY+') scale('+zoom+')');
 readout.textContent=Math.round(zoom*100)+'%';
 // An old hover highlight no longer describes the point under the mouse.
 app.querySelector('#pin-hover')?.setAttribute('opacity','0');
 endEditorPhase('camera-transform',cameraStart);
 syncWireViewport();
 positionQuickProperties();
}
/**
 * Only translation in an idle design view may use this fast path.
 * No solver, connector decoration or physical contact change is approximated.
 * Full rendering remains the fallback for all other edits.
 */
function canPatchTranslation(){
 return workspaceView==='circuit'&&!showProjects&&!showExamples&&!showCode&&
  !bomOpen&&!schematicOpen&&!scopeOpen&&!isRunning&&!unoPreview&&
  !drag&&!noteDrag&&!notePlacement&&!bendDrag&&!segmentDrag&&!endpointDrag&&
  !marquee&&!panDrag&&!wireDrag&&!wiring&&!spaceHeld&&!selectedNoteId&&
  !selectedBend&&!selectedWireIds.size;
}
function canPatchNudge(){return canPatchTranslation()&&selectedIds.size>0;}
/** History may contain arbitrary edits. Ignore only part x/y when checking
 * identity, not rotation, properties, wire geometry, insertions or notes.
 * A conservative false negative simply uses the ordinary full render.
 */
function translationOnly(before:Project,after:Project):boolean{
 if(before.parts.length!==after.parts.length)return false;
 let moved=false;
 for(let i=0;i<before.parts.length;i++){
  const a=before.parts[i],b=after.parts[i];
  if(a.id!==b.id)return false;
  if(a.x!==b.x||a.y!==b.y)moved=true;
  if(JSON.stringify({...a,x:b.x,y:b.y})!==JSON.stringify(b))return false;
 }
 if(!moved)return false;
 return JSON.stringify({...before,parts:[]})===JSON.stringify({...after,parts:[]});
}
function patchNudge(before:Project,clearSelection=false):boolean{
 return profileEditorPhase('translation-total',()=>patchTranslation(before,clearSelection));
}
function patchTranslation(before:Project,clearSelection:boolean):boolean{
 const preflightStart=startEditorPhase();
 // Contact changes affect pin artwork and electrical connectivity.
 if(JSON.stringify(before.insertions??[])!==JSON.stringify(project.insertions??[]))return false;
 const scene=app.querySelector<SVGGElement>('#scene');
 const status=app.querySelector<HTMLElement>('header .status');
 const undoButton=app.querySelector<HTMLButtonElement>('[data-action="undo"]');
 const redoButton=app.querySelector<HTMLButtonElement>('[data-action="redo"]');
 const coordinate=app.querySelector<HTMLElement>('#part-coordinates');
 const part=project.parts.find(p=>p.id===selection);
 const inspector=clearSelection?app.querySelector<HTMLElement>('.inspector'):null;
 const bottom=clearSelection?app.querySelector<HTMLElement>('.bottom span'):null;
 if(!scene||!status||!undoButton||!redoButton||(part&&!coordinate)||
    (clearSelection&&(!inspector||!bottom)))return false;
 // Complex decorations need the complete painter ordering. Never remove a
 // crossover or a connector just to take the faster rendering path.
 if(project.wires.some(w=>w.type&&w.type!=='normal')||
    scene.querySelector('.wire-bridge-clear,.wire-connectors,.endpoint-handle,.bend-handle,#wire-preview'))return false;
 endEditorPhase('translation-guards',preflightStart);
 const painted=profileEditorPhase('wire-routes',()=>paintCrossingWires(project.wires,project.parts));
 if(painted.some(w=>w.bridgeCount||!w.hitPath))return false;
 const lookupStart=startEditorPhase();
 const hits=new Map(Array.from(scene.querySelectorAll<SVGPathElement>('.wire-hit[data-wire]'))
   .map(node=>[node.getAttribute('data-wire'),node] as const));
 const conductors=new Map(Array.from(scene.querySelectorAll<SVGPathElement>('.wire[data-wire]'))
   .map(node=>[node.getAttribute('data-wire'),node] as const));
 if(hits.size!==painted.length||conductors.size!==painted.length||
    painted.some(w=>!hits.has(w.id)||!conductors.has(w.id)))return false;
 const previous=new Map(before.parts.map(p=>[p.id,p]));
 const changed=project.parts.filter(p=>p.x!==previous.get(p.id)?.x||p.y!==previous.get(p.id)?.y);
 const changedById=new Map(changed.map(p=>[p.id,p]));
 const movedNodes=Array.from(scene.querySelectorAll<SVGGElement>('.item[data-part],.breadboard-sockets[data-part]'))
  .filter(node=>changedById.has(node.getAttribute('data-part')??''));
 if(movedNodes.length!==changed.reduce((n,p)=>n+(p.kind==='breadboard'?2:1),0))return false;
 endEditorPhase('svg-node-lookup',lookupStart);
 const patchStart=startEditorPhase();
 // All preconditions checked before mutating any live DOM. Keep the native
 // SVG groups and only touch attributes whose geometry actually changed.
 for(const node of movedNodes){
  const p=changedById.get(node.getAttribute('data-part')!)!;
  node.setAttribute('transform','translate('+p.x+' '+p.y+')');
 }
 for(const w of painted){
  const hit=hits.get(w.id)!,line=conductors.get(w.id)!;
  if(hit.getAttribute('d')!==w.hitPath)hit.setAttribute('d',w.hitPath);
  if(line.getAttribute('d')!==w.displayPath)line.setAttribute('d',w.displayPath);
 }
 endEditorPhase('svg-geometry-write',patchStart);
 const uiStart=startEditorPhase();
 if(part&&coordinate)coordinate.textContent='坐标 '+Math.round(part.x)+', '+Math.round(part.y)+' · 旋转 '+part.rotation+'°';
 if(clearSelection){
  // Undo/redo still clears selection exactly as the full history render did.
  for(const node of Array.from(scene.querySelectorAll<SVGGElement>('.item.selected[data-part]'))){
   node.classList.remove('selected');node.setAttribute('aria-pressed','false');
  }
  app.querySelector('.quick-properties')?.remove();
  inspector!.innerHTML=side();
  bottom!.textContent=connectionNotice||'设计模式 · 从引脚拖线到另一引脚 · Shift 多选 · 空格或中键平移画布';
 }
 undoButton.disabled=!undo.length;redoButton.disabled=!redo.length;
 status.textContent=persistOK?'● 本地已保存':'⚠ 本地保存失败，请导出 JSON';
 scene.querySelector('#pin-hover')?.setAttribute('opacity','0');
 endEditorPhase('translation-ui',uiStart);
 syncWireViewport();
 positionQuickProperties();
 return true;
}
function fitView(){
 const next=fitCircuit(project.parts,project.wires,1100,800,55,notesVisible?(project.notes??[]):[]);
 zoom=next.zoom;panX=next.panX;panY=next.panY;
 renderCamera();
}
function changeZoom(factor:number){
 const view=zoomAt({zoom,panX,panY},{x:550,y:400},zoom*factor);
 zoom=view.zoom;panX=view.panX;panY=view.panY;renderCamera();
}
function canvasPoint(clientX:number,clientY:number):Point|null {
 const svg=app.querySelector<SVGSVGElement>('#board'),matrix=svg?.getScreenCTM();
 if(!svg||!matrix)return null;
 const point=svg.createSVGPoint();
 point.x=clientX;point.y=clientY;
 const c=point.matrixTransform(matrix.inverse());
 return {x:(c.x-panX)/zoom,y:(c.y-panY)/zoom};
}
/** Screen-space radius gives consistent snapping at every camera zoom. */
function wireRadius(pixels=17):number {
 const matrix=app.querySelector<SVGGElement>('#scene')?.getScreenCTM();
 const scale=matrix?Math.hypot(matrix.a,matrix.b):0;
 return scale>0?pixels/scale:pixels;
}
/** In a crossover arch, the colored conductor curves away from its stored
 * centerline. Use the directly visible curved stroke only at that offset,
 * never a transparent .wire-hit target or painter order for straight wires.
 */
function visibleBridgeAt(target:Element|undefined,candidates:readonly WirePickCandidate[]):string|null {
 const stroke=target?.closest<SVGPathElement>('.wire[data-crossovers]');
 if(!stroke||Number(stroke.getAttribute('data-crossovers'))<1)return null;
 const id=stroke.getAttribute('data-wire');
 if(!id||!project.wires.some(w=>w.id===id))return null;
 const base=candidates.find(c=>c.id===id);
 // A non-decorated portion is at most half the 5px stroke width from its
 // centerline; more displacement means the Q bridge is what was clicked.
 return !base||base.distancePx>3?id:null;
}
/** Rank real route centerlines in world coordinates using CSS-pixel distance.
 * Only an actually hit, displaced decorative arch gets visual precedence.
 */
function wireCandidatesAt(clientX:number,clientY:number,target?:Element){
 const world=canvasPoint(clientX,clientY);
 if(!world)return [];
 const onePixel=wireRadius(1);
 const candidates=wirePickCandidates(project.wires,project.parts,world,1/onePixel,9);
 const bridge=visibleBridgeAt(target,candidates);
 if(!bridge)return candidates;
 const onRoute=candidates.find(c=>c.id===bridge);
 return [{id:bridge,distancePx:0,legIndex:onRoute?.legIndex??0},
   ...candidates.filter(c=>c.id!==bridge)];
}
/** Board artwork may be clicked near a hole; choose the nearest real pin of that part. */
function pinFromPointer(target:Element,x:number,y:number):TerminalHit|null {
 const component=target.closest<SVGGElement>('.item[data-part], .breadboard-sockets[data-part]');
 const pin=target.closest<SVGElement>('[data-pin]');
 if(!component||!component.dataset.part)return null;
 const part=project.parts.find(p=>p.id===component.dataset.part);
 if(!part||(!pin&&part.kind!=='breadboard'))return null;
 const point=canvasPoint(x,y);
 if(!point)return null;
 return nearestTerminal(project,point,wireRadius(pin?17:9),undefined,part.id);
}
function validWireTarget(from:Endpoint,to:Endpoint):boolean {
 if(from.componentId===to.componentId&&from.pinId===to.pinId)return false;
 const proposed={id:'preview',from,to,color:activeWireColor};
 return !project.wires.some(w=>identicalConnection(w,proposed));
}
/** Mousemove updates the SVG guide without recreating all breadboard pins. */
/** Idle hover highlights the actual terminal, not a visual wire crossing. */
function updatePinHover(target:Element,clientX:number,clientY:number){
 const indicator=app.querySelector<SVGGElement>('#pin-hover');
 if(!indicator)return;
 const hit=pinFromPointer(target,clientX,clientY);
 if(!hit){indicator.setAttribute('opacity','0');return}
 indicator.setAttribute('opacity','1');
 indicator.setAttribute('transform','translate('+hit.point.x+' '+hit.point.y+')');
 const label=app.querySelector<SVGTextElement>('#pin-hover-label');
 const background=app.querySelector<SVGRectElement>('#pin-hover-backdrop');
 const occupied=(project.insertions??[]).some(i=>i.boardId===hit.endpoint.componentId&&i.holeId===hit.endpoint.pinId);
 const caption=hit.endpoint.pinId+(occupied?' · 已占用':'');
 if(label)label.textContent=caption;
 if(background)background.setAttribute('width',String(Math.max(48,caption.length*12+12)));
}
function updateWireCursor(point:Point){
 if(!wiring)return;
 wiringCursor=point;
 wiringHover=nearestTerminal(project,point,wireRadius());
 const from=pinWorld(wiring,project.parts);
 if(!from)return;
 const previous=wiringBends.at(-1)??from;
 const dx=point.x-previous.x,dy=point.y-previous.y;
 // Choose the initial leg direction from the first decisive pointer motion.
 if(!wiringDirectionLocked&&!wiringDirectionInferred&&Math.hypot(dx,dy)>=wireRadius(18)){
   wiringDirection=Math.abs(dx)>=Math.abs(dy)?'horizontal':'vertical';
   wiringDirectionInferred=true;
   const label=app.querySelector<HTMLElement>('[data-action="wire-direction"]');
   if(label)label.textContent='↳ '+(wiringDirection==='horizontal'?'横向优先':'纵向优先')+' · 点击切换';
 }
 const end=wiringHover?.point??point;
 const path=app.querySelector<SVGPathElement>('#wire-preview-path');
 const geometry=draftWireGeometry(from,end);
 if(path)path.setAttribute('d',geometry.path);
 const corner=geometry.corner;
 const cornerNode=app.querySelector<SVGCircleElement>('#wire-direction-corner');
 if(cornerNode){cornerNode.setAttribute('cx',String(corner.x));cornerNode.setAttribute('cy',String(corner.y));}
 const previewTurns=app.querySelector<SVGGElement>('#wire-preview-auto-corners');
 if(previewTurns)previewTurns.innerHTML=renderDraftTurns(geometry.turns);
 const ring=app.querySelector<SVGRectElement>('#wire-preview-target');
 if(ring){
   ring.setAttribute('x',String(end.x-7));ring.setAttribute('y',String(end.y-7));
   ring.setAttribute('opacity',wiringHover?'1':'0');
   ring.setAttribute('data-valid',wiringHover&&validWireTarget(wiring,wiringHover.endpoint)?'true':'false');
   if(wiringHover){
     ring.setAttribute('data-target-part',wiringHover.endpoint.componentId);
     ring.setAttribute('data-target-pin',wiringHover.endpoint.pinId);
   }else{
     ring.removeAttribute('data-target-part');ring.removeAttribute('data-target-pin');
   }
 }
 const guide=app.querySelector<SVGLineElement>('#wire-align-guide');
 if(guide){
   const horizontal=wiringDirection==='horizontal';
   guide.setAttribute('x1',String(horizontal?end.x:0));
   guide.setAttribute('x2',String(horizontal?end.x:1100));
   guide.setAttribute('y1',String(horizontal?-500:end.y));
   guide.setAttribute('y2',String(horizontal?1500:end.y));
 }
 const label=app.querySelector<SVGGElement>('#wire-target-label');
 if(label){
   label.setAttribute('opacity',wiringHover?'1':'0');
   label.setAttribute('transform','translate('+(end.x+12)+' '+(end.y-16)+')');
   const text=label.querySelector<SVGTextElement>('text');
   const bg=label.querySelector<SVGRectElement>('rect');
   if(text)text.textContent=wiringHover?.endpoint.pinId??'';
   if(bg)bg.setAttribute('width',String(Math.max(48,(wiringHover?.endpoint.pinId.length??0)*8+12)));
 }
}
function addBend(wireId:string,point:Point){
 const w=project.wires.find(w=>w.id===wireId);
 if(!w|| (w.bends?.length??0)>=32)return;
 const before=copy();
 const inserted=insertWireWaypoint(project,wireId,point,gridEnabled?10:null);
 if(!inserted)return;
 project=inserted.project;selection=w.id;
 selectedWireIds=new Set([w.id]);selectedBend={id:w.id,index:inserted.index};
 commit(before);
}
/** Canonical property field markup shared by circuit and schematic. */
function partPropertyFields(c:Part):string {
 return '<label for="part-name">名称</label><input id="part-name" type="text" maxlength="80" autocomplete="off" value="'+escape(c.name??'')+'" placeholder="'+escape(labels[c.kind])+'"/>'+
   (c.kind==='led'?'<label for="led-color">LED 颜色</label><select id="led-color" aria-label="LED 颜色">'+
     LED_COLORS.map(color=>'<option value="'+color.value+'" '+(ledAppearance(c.ledColor).value===color.value?'selected':'')+'>'+color.label+'</option>').join('')+
     '</select><small>仅改变发光与灯罩外观，当前实验求解器尚未按波长调整器件物理模型。</small>':'')+
   (c.kind==='resistor'?resistorValueFields(c):
    c.kind==='potentiometer'?'<label for="value">总阻值（Ω）</label><input id="value" type="number" min="1" max="1000000000" step="any" value="'+(c.value??10000)+'"/><label for="pot-position">滑片位置（%）</label><input id="pot-position" type="number" min="0" max="100" step="1" value="'+(c.wiperPercent??50)+'"/><small>线性电位器：0% 靠近 a，100% 靠近 b；端点保留 0.1Ω 接触近似。支持 DC/GPIO 静态求解；运行时可转动画布旋钮，临时位置不保存，停止或修改电路后恢复设计值。尚不支持 RC 暂态。</small>':
    c.kind==='battery'||c.kind==='capacitor'?'<label>数值 ('+(c.kind==='capacitor'?'µF':'V')+')</label><input id="value" type="number" min="'+(c.kind==='capacitor'?'0.001':'1')+'" step="any" value="'+(c.value??(c.kind==='capacitor'?100:1))+'"/>':'')+(c.kind==='capacitor'?'<label>初始电压（V）</label><input id="rc-initial" type="number" min="-1000" max="1000" step="any" value="'+(c.initialVolts??0)+'"/><small>按 t=0 初始状态计算，不模拟电路的历史充电过程。</small>':'');
}
function switchPropertyFields(c:Part,staged=false):string {
 if(c.kind!=='switch')return '';
 return '<label for="switch-contact">闭合接触电阻（Ω）</label><input id="switch-contact" type="number" min="0" max="1000000" step="any" value="'+(c.contactOhms??0)+'"/><small>0Ω 为原来的理想闭合开关；可设置 0.1–1,000,000Ω。开路仍不导通。状态改变从 t=0 重新计算。</small>'+
   (staged?'<label for="switch-state">开关状态</label><select id="switch-state"><option value="false" '+(!c.closed?'selected':'')+'>断开</option><option value="true" '+(c.closed?'selected':'')+'>闭合</option></select>':
     '<button data-action="toggle-switch">'+(c.closed?'断开开关':'闭合开关')+'</button>');
}
function side(){
 if(showExamples){
   const cards=exampleCatalog.map(item=>
     '<button class="example-card" data-load-example="'+item.id+'"><strong>'+escape(item.title)+'</strong><small>'+escape(item.description)+'</small></button>'
   ).join('');
   return '<h2>示例电路 · '+exampleCatalog.length+' 个</h2><div class="field"><p>从示例创建独立的新工程，不会覆盖当前电路；自动匹配非线性 DC、RC 暂态或 Arduino 代码预览。</p><button data-action="parts">返回元件库</button></div><div class="example-list">'+cards+'</div>';
 }
 if(showProjects){
   const rows=[...workspace.slots].sort((a,b)=>b.updatedAt-a.updatedAt).map(slot=>
     '<div class="project-row"><button class="project-open" data-open-project="'+slot.id+'"><strong>'+escape(slot.project.name)+'</strong><small>'+slot.project.parts.length+' 个元件 · '+slot.project.wires.length+' 根导线'+(slot.id===workspace.activeId?' · 当前':'')+'</small></button><button class="project-delete" aria-label="删除 '+escape(slot.project.name)+'" title="删除工程" data-delete-project="'+slot.id+'" '+(workspace.slots.length===1?'disabled':'')+'>×</button></div>'
   ).join('');
   return '<h2>我的电路 · '+workspace.slots.length+'/'+MAX_PROJECTS+'</h2><div class="field"><p>工程保存在当前浏览器；切换不会覆盖此前的工程。建议定期导出 JSON 备份。</p><button data-action="new">＋ 新建电路</button><button data-action="duplicate">复制当前工程</button><button data-action="projects">返回编辑器</button></div><div class="project-collection">'+rows+'</div>';
 }
 const selectedNote=project.notes?.find(n=>n.id===selectedNoteId);
 if(selectedNote&&!showCode)return '<h2>注释内容</h2><div class="field">'+
   '<label for="note-text">电路注释</label><textarea id="note-text" class="note-editor" maxlength="500" rows="5" aria-label="编辑注释内容">'+
     escape(selectedNote.text)+'</textarea>'+
   '<p>在画布上拖动注释调整位置。注释不会修改导线连接或仿真结果。</p>'+
   '<button data-action="delete">删除注释</button><button data-action="parts">返回元件库</button></div>';
 if(selectedWireIds.size>1&&!showCode)return '<h2>已选中 '+selectedWireIds.size+' 根导线</h2><div class="field"><p>按住 Shift 单击添加或移除导线，选中线由高亮笔画标识。</p><p>使用顶部“导线颜色”可一次修改所有选中导线，作为一条撤销记录；不会改变端点、折点或电气连接。</p><button data-action="delete">删除选中导线</button><button data-action="parts">取消选择</button></div>';
 if(selectedIds.size>1&&!showCode)return '<h2>已选中 '+selectedIds.size+' 个元件</h2><div class="field"><p>拖动任意已选中元件可整体移动，所有引脚接线会自动跟随。</p><p>按住 Shift 单击添加或移除选中；在空白画布拖动可框选。</p><button data-action="rotate">分别旋转 90°</button><button data-action="delete">删除所选元件</button><button data-action="parts">取消选择</button></div>';
 const chosenWire=project.wires.find(w=>w.id===selection);
 if(chosenWire&&!showCode)return '<h2>导线属性</h2><div class="field"><p>起点：'+escape(chosenWire.from.componentId)+' / '+escape(chosenWire.from.pinId)+'</p><p>终点：'+escape(chosenWire.to.componentId)+' / '+escape(chosenWire.to.pinId)+'</p><label for="wire-color">导线颜色</label><input id="wire-color" type="color" value="'+chosenWire.color+'"/><p>折点 '+(chosenWire.bends?.length??0)+' 个。拖横线可上下平移，拖竖线可左右平移，线段两端仍接在真实引脚上；双击导线添加折点，圆形折点手柄可拖动，靠近原引脚、其他折点或网格时使用带滞回的屏幕像素吸附。</p><button data-action="wire-flip-direction" aria-label="切换已选导线的正交走线方向">↳ '+(chosenWire.routing?('走线：'+(chosenWire.routing==='horizontal'?'横向优先':'纵向优先')+' · 点击切换'):'改为直角走线 · 横向优先')+'</button><button data-action="wire-add-bend">＋ 添加折点</button><button data-action="wire-reset-bends">清除手动折点</button><p>编辑颜色和折点均不改变电气连接。交叉位置可重复点击或按住 Alt 点击切换候选导线。</p><button data-action="delete">删除导线</button><button data-action="parts">返回元件库</button></div>';
 if(showCode)return '<h2>Arduino 代码 · 实验预览</h2><div class="field"><p>代码可继续编辑和导出。支持 D0–D13、A0–A5 的受限数字 OUTPUT 时序及 setup 固定 INPUT / INPUT_PULLUP 模式；全部数字 GPIO 可按真实接线联合驱动受支持的电阻与 LED 负载；5V 端子支持基础直流供电；未配置及 INPUT 引脚按理想高阻态求解；接线 INPUT_PULLUP 使用 30kΩ 教学上拉电阻；已接线的显式输入显示保守电压判定；支持 loop 中 Serial.print/println(digitalRead(固定输入引脚))，以及单个固定 if (digitalRead(pin)==HIGH/LOW) ... else ... 分支（两边写同一输出、随后固定 delay，输入必须不受输出反馈影响）；支持 loop 中 Serial.print/println(analogRead(A0–A5)) 的固定 5V、10-bit 电压采样（含默认高阻输入）；支持 loop 中 int value = analogRead(A0); 后的 Serial.print/println(value) 或 value / 正整数；在声明时刻采样（每个循环独立），支持已配置 OUTPUT 的 D3/D5/D6/D9/D10/D11 固定整数 analogWrite(pin, 0–255)，按标称定时器相位采样 HIGH/LOW（非平均亮度）；不支持 ADC 驱动 PWM、重赋值、通用变量、任意分支或 ADC 采样时序。串口支持字面量输出（不可与 D0/D1 GPIO 配置并用）及最多 16 次的静态 for 循环；不编译通用 C++ 或模拟完整 AVR。</p><textarea id="code" maxlength="300000">'+escape(project.code)+'</textarea><button data-action="uno-preview-run">▶ 解析并预览 Arduino</button><button data-action="uno-preview-stop" '+(!unoPreview?'disabled':'')+'>关闭预览</button><button data-action="download-code">下载 .ino</button>'+unoPreviewMarkup()+'<button data-action="code">返回元件库</button></div>';
 const c=project.parts.find(p=>p.id===selection);
 const ledReading=c?.kind==='led'?lastAnalysis?.leds[c.id]:null;
 const meterReading=c?.kind==='multimeter'?lastAnalysis?.meters[c.id]:null;
 const rcMeter=c?.kind==='multimeter'?rcMeterReading(c.id):null;
 const rcAmp=c?.kind==='ammeter'?rcAmmeterReading(c.id):null;
 const dcAmp=c?.kind==='ammeter'?lastAnalysis?.ammeters[c.id]:null;
 const gpioLed=c?.kind==='led'&&lastGpio?.ok?lastGpio.leds[c.id]:null;
 const rcValue=c?.kind==='capacitor'&&lastTransient?.ok&&lastTransient.capacitorId===c.id?
   lastTransient.samples[rcTimeIndex]:null;
 const networkValue=c?.kind==='capacitor'&&lastNetwork?.ok?
   lastNetwork.samples[rcTimeIndex]?.capacitors[c.id]:null;
 if(c)return '<h2>属性 · '+labels[c.kind]+'</h2><div class="field"><p>元件：'+labels[c.kind]+'</p>'+
   partPropertyFields(c)+'<p id="part-coordinates">坐标 '+Math.round(c.x)+', '+Math.round(c.y)+' · 旋转 '+c.rotation+'°</p>'+(ledReading?'<p>非线性 LED：'+(ledReading.status==='overcurrent'?'过流（超出模型适用范围）':ledReading.status==='unpowered'?'未供电':ledReading.currentMilliAmps.toFixed(2)+' mA · '+ledReading.forwardVolts?.toFixed(2)+' V')+'</p>':'')+(c.kind==='led'&&unoPreview?.ok?'<p id="gpio-led-inspector">'+(gpioLed?'GPIO 负载电流：'+gpioLed.currentMilliAmps.toFixed(3)+'mA · '+(gpioLed.status==='overcurrent'?'过流':gpioLed.lit?'点亮':'熄灭'):'GPIO 负载读数尚不可用')+'</p>':'')+(meterReading?'<p>DC 电压读数：'+(meterReading.status==='measured'&&meterReading.volts!==null?meterReading.volts.toFixed(2)+' V':'—（表笔未连至已求解网络）')+'</p>':'')+(rcMeter?'<p id="rc-meter-inspector">RC 采样电压：'+(rcMeter.status==='measured'&&rcMeter.volts!==null?rcMeter.volts.toFixed(3)+' V · 理想高阻表笔':'—（'+rcMeter.reason+'）')+'</p>':'')+(rcValue?'<p>RC 当前采样：'+rcValue.voltageVolts.toFixed(3)+' V · '+rcValue.currentMilliAmps.toFixed(3)+' mA</p>':'')+(networkValue?'<p id="rc-network-inspector">多电容当前采样：'+networkValue.voltageVolts.toFixed(3)+' V · '+(networkValue.currentMilliAmps===null?'未估算':networkValue.currentMilliAmps.toFixed(3)+' mA')+'</p>':'')+(['led','resistor','pushbutton'].includes(c.kind)?'<p>面包板接触 '+(project.insertions??[]).filter(i=>i.componentId===c.id).length+'/'+(c.kind==='pushbutton'?'4：四脚必须同时靠近同一面包板的不同主插孔；不适配的方向不会产生接触。':'2：移动元件，让引脚靠近插孔即可自动吸附。')+'</p>':'')+(hasBreadboardContactConflict(project,c.id)?'<p role="status" data-breadboard-conflict>插孔已被其他元件引脚占用；冲突接触未建立。</p>':'')+switchPropertyFields(c)+
   (c.kind==='ammeter'?'<p id="ammeter-inspector">'+
     (simulationMode==='rc'?(rcAmp?.milliAmps!==null&&rcAmp?
       'RC 串联电流：'+rcAmp.milliAmps.toFixed(3)+' mA · '+rcAmp.reason:
       'RC 串联电流：—（'+(rcAmp?.reason??'暂不可用')+'）'):
      simulationMode==='nonlinear'?(dcAmp?.milliAmps!==null&&dcAmp?
       '非线性 DC 串联电流：'+dcAmp.milliAmps.toFixed(3)+' mA'+(dcAmp.status==='overrange'?'（超过教学量程）':''):
       '尚未获得有效电流读数'):
       '请切换到非线性 DC 或 RC 暂态模式')+
     '</p><p>本电流表通过 0.1Ω 分流电阻串入回路，正端流向负端为正电流；超过 ±200mA 会提示超量程，不模拟保险丝损坏。不可并接替代电压表。</p>':'') +(c.kind==='capacitor'?'<p>RC 暂态支持单电容解析及 2–6 只电容线性数值积分；非线性/电感未模拟。</p>':'')+(c.kind==='pushbutton'?'<p>四脚理想常开按钮：a 与 a2、b 与 b2 分别始终导通；Arduino 预览或直流仿真期间按住红色按钮连接两组，松开断开。旧 a/b 接线位置保持不变；四脚可整体吸附面包板主插孔。RC 暂态中的动态按压尚未支持。</p>':'')+(!['battery','resistor','led','breadboard','switch','capacitor','multimeter','ammeter','pushbutton','potentiometer'].includes(c.kind)?'<p>该元件仅支持可视化与接线，暂未接入电气仿真。</p>':'')+'<button data-action="rotate">旋转 90°</button><button data-action="delete">删除元件</button><button data-action="parts">返回元件库</button></div>';
 const componentOptions=COMPONENT_CATEGORIES.map(item=>
   '<option value="'+item.value+'" '+(componentCategory===item.value?'selected':'')+'>'+
   escape(item.label)+'</option>').join('');
 const header='<h2>▦ 组件</h2><div class="catalog-controls">'+
   '<label for="component-category">组件与示例分类</label>'+
   '<select id="component-category" aria-label="组件与示例分类">'+componentOptions+'</select>'+
   '<label class="catalog-search-label" for="search">搜索组件或示例</label>'+
   '<div class="search"><input id="search" type="search" autocomplete="off" placeholder="搜索全部可用组件..." value="'+escape(search)+'"/></div></div>';
 if(isStarterCategory(componentCategory)){
   const filtered=matchingStarters(componentCategory,search);
   const cards=filtered.map(item=>
     '<button class="example-card" data-load-example="'+item.id+'"><strong>'+escape(item.title)+
     '</strong><small>'+escape(item.description)+'</small></button>').join('');
   return header+'<div class="catalog-count" role="status">'+filtered.length+' 个可用的教学示例</div>'+
     '<p class="catalog-explanation">打开示例将创建一个新的独立工程，不会覆盖当前电路。</p>'+
     '<div class="example-list">'+(cards||'<p class="catalog-empty">没有找到匹配的示例</p>')+'</div>';
 }
 const filtered=matchingComponents(componentCategory,search);
 const cards=filtered.map(kind=>'<button class="part" draggable="true" data-kind="'+kind+
   '" aria-label="添加 '+escape(labels[kind])+'"><svg viewBox="0 0 '+size[kind][0]+' '+size[kind][1]+'">'+
   art({kind,id:'sample',x:0,y:0,rotation:0})+'</svg><span>'+escape(labels[kind])+'</span></button>').join('');
 return header+'<div class="catalog-count" role="status">'+filtered.length+' 个可用组件'+
   (componentCategory==='basic'?' · 输入关键词可搜索全部已支持组件':'')+'</div>'+
   '<div class="parts">'+(cards||'<p class="catalog-empty">没有找到匹配的组件</p>')+'</div>'+
   '<div class="field"><p>拖入或点击组件添加到画布。导线从真实引脚开始，点击空白可添加转角；R 旋转元件。</p></div>';
}
function rcBounds(samples:readonly RcSample[]){
 const values=samples.map(p=>p.voltageVolts),minimum=Math.min(...values),maximum=Math.max(...values);
 const pad=Math.max(0.25,(maximum-minimum)*0.1);
 return {low:minimum-pad,high:maximum+pad};
}
function rcScreen(sample:RcSample,index:number,bounds:{low:number;high:number}){
 return {x:38+340*index/100,y:158-125*(sample.voltageVolts-bounds.low)/(bounds.high-bounds.low)};
}
function rcPanel(analysis:RcAnalysis):string {
 if(!analysis.ok)return '<section class="rc-panel" role="status"><h3>RC 暂态 · 无法分析</h3><p class="rc-warning">'+escape(analysis.reason)+'</p><small>仅支持一个电容、理想电阻网络及零或一个电池。</small></section>';
 const samples=analysis.samples,bounds=rcBounds(samples);
 const points=samples.map((sample,index)=>{const xy=rcScreen(sample,index,bounds);return xy.x.toFixed(2)+','+xy.y.toFixed(2)}).join(' ');
 const idx=Math.max(0,Math.min(samples.length-1,rcTimeIndex)),sample=samples[idx],cursor=rcScreen(sample,idx,bounds);
 return '<section class="rc-panel" aria-label="RC 电容暂态波形"><h3>RC 暂态 · 解析波形</h3>'+
  '<p>R<sub>th</sub> '+analysis.resistanceOhms!.toFixed(2)+' Ω · C '+analysis.capacitanceMicrofarads!.toFixed(3)+' µF<br>τ '+analysis.tauSeconds!.toPrecision(4)+' s · 稳态 '+analysis.steadyVolts!.toFixed(2)+' V</p>'+
  '<svg class="rc-plot" role="img" aria-label="电容两端电压随时间变化" viewBox="0 0 420 190">'+
  '<path d="M38 24V158H378" fill="none" stroke="#8eaaaf" stroke-width="1.5"/>'+
  '<line x1="38" y1="92" x2="378" y2="92" stroke="#d5e3e5" stroke-dasharray="5 5"/>'+
  '<polyline class="rc-curve" fill="none" stroke="#008f87" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" points="'+points+'"/>'+
  '<circle id="rc-marker" cx="'+cursor.x.toFixed(2)+'" cy="'+cursor.y.toFixed(2)+'" r="5" fill="#f9a23d" stroke="#fff" stroke-width="2"/>'+
  '<text x="37" y="15" font-size="12" fill="#4c6671">'+bounds.high.toFixed(2)+' V</text>'+
  '<text x="37" y="179" font-size="12" fill="#4c6671">'+bounds.low.toFixed(2)+' V</text>'+
  '<text x="378" y="179" font-size="12" fill="#4c6671" text-anchor="end">'+(5*analysis.tauSeconds!).toPrecision(3)+' s</text></svg>'+
  '<label for="rc-time">采样时刻 · <span id="rc-time-value">'+sample.timeSeconds.toFixed(3)+'</span> s</label>'+
  '<input id="rc-time" type="range" min="0" max="100" step="1" value="'+idx+'" aria-label="选择 RC 采样时刻"/>'+
  '<div class="rc-values"><span>电容电压 <strong id="rc-voltage-value">'+sample.voltageVolts.toFixed(2)+' V</strong></span>'+
  '<span>电容电流 <strong id="rc-current-value">'+sample.currentMilliAmps.toFixed(3)+' mA</strong></span></div>'+
  '<small>波形为 0–5τ 的解析采样，不代表 MCU/示波器实时运行，也不适用于非线性器件。</small></section>';
}

function networkPoint(value:number,i:number,bounds:{low:number;high:number}){
 return {x:38+340*i/100,y:158-125*(value-bounds.low)/(bounds.high-bounds.low)};
}
function networkBounds(analysis:RcNetworkAnalysis,id:string){
 const values=analysis.samples.map(s=>s.capacitors[id].voltageVolts);
 const min=Math.min(...values),max=Math.max(...values),pad=Math.max(0.25,(max-min)*0.1);
 return {low:min-pad,high:max+pad};
}
function rcNetworkPanel(analysis:RcNetworkAnalysis):string {
 if(!analysis.ok)return '<section class="rc-panel rc-network-panel" role="status"><h3>多电容 RC · 无法求解</h3><p class="rc-warning">'+escape(analysis.reason)+'</p><small>不会显示虚构的波形。仅支持 2–6 只理想电容与线性电阻。</small></section>';
 const id=analysis.capacitorIds.includes(rcTraceId)?rcTraceId:analysis.capacitorIds[0];
 rcTraceId=id;
 const idx=Math.max(0,Math.min(100,rcTimeIndex)),data=analysis.samples;
 const bounds=networkBounds(analysis,id),point=data[idx].capacitors[id];
 const positions=data.map((row,i)=>{
   const xy=networkPoint(row.capacitors[id].voltageVolts,i,bounds);
   return xy.x.toFixed(2)+','+xy.y.toFixed(2);
 }).join(' ');
 const cursor=networkPoint(point.voltageVolts,idx,bounds);
 const selectCaps=analysis.capacitorIds.map(partId=>'<option value="'+escape(partId)+'" '+(partId===id?'selected':'')+'>电容 '+escape(partId)+'</option>').join('');
 const windows=[0.1,0.5,1,5,10].map(seconds=>'<option value="'+seconds+'" '+(seconds===rcWindowSeconds?'selected':'')+'>'+seconds+' s</option>').join('');
 const currentText=point.currentMilliAmps===null?'—':point.currentMilliAmps.toFixed(3)+' mA';
 const quality=rcConvergence?
   '<div class="rc-convergence" role="status"><strong>数值一致性：'+(rcConvergence.stable?'通过':'需关注')+'</strong>'+
     '<p>'+escape(rcConvergence.reason)+'</p>'+
     (rcConvergence.ok?'<p>粗细步长最大电压差：'+rcConvergence.maxDeltaVolts!.toFixed(4)+' V（'+rcConvergence.maxRelativePercent!.toFixed(3)+'%）</p>':'')+
     '<small>这是步长敏感性检查，不是实际仿真误差上界。</small></div>':'';
 return '<section class="rc-panel rc-network-panel" aria-label="多电容 RC 数值波形"><h3>多电容 RC · 数值近似</h3>'+
  '<div class="rc-controls"><label for="rc-trace">显示电容</label><select id="rc-trace" aria-label="选择电容电压曲线">'+selectCaps+'</select>'+
  '<label for="rc-window">仿真时间窗口</label><select id="rc-window" aria-label="选择仿真时间窗口">'+windows+'</select></div>'+
  '<svg class="rc-plot" role="img" aria-label="所选电容电压随时间变化" viewBox="0 0 420 190">'+
  '<path d="M38 24V158H378" fill="none" stroke="#8eaaaf" stroke-width="1.5"/>'+
  '<line x1="38" y1="92" x2="378" y2="92" stroke="#d5e3e5" stroke-dasharray="5 5"/>'+
  '<polyline class="rc-network-curve" fill="none" stroke="#008f87" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" points="'+positions+'"/>'+
  '<circle id="rc-network-marker" cx="'+cursor.x.toFixed(2)+'" cy="'+cursor.y.toFixed(2)+'" r="5" fill="#f9a23d" stroke="#fff" stroke-width="2"/>'+
  '<text x="37" y="15" font-size="12" fill="#4c6671">'+bounds.high.toFixed(2)+' V</text>'+
  '<text x="37" y="179" font-size="12" fill="#4c6671">'+bounds.low.toFixed(2)+' V</text>'+
  '<text x="378" y="179" font-size="12" fill="#4c6671" text-anchor="end">'+analysis.durationSeconds!.toFixed(2)+' s</text></svg>'+
  '<label for="rc-network-time">采样时刻 · <span id="rc-network-time-value">'+data[idx].timeSeconds.toFixed(3)+'</span> s</label>'+
  '<input id="rc-network-time" type="range" min="0" max="100" step="1" value="'+idx+'" aria-label="选择多电容采样时刻"/>'+
  '<div class="rc-values"><span>电容电压 <strong id="rc-network-voltage">'+point.voltageVolts.toFixed(2)+' V</strong></span>'+
  '<span>电容电流 <strong id="rc-network-current">'+currentText+'</strong></span></div>'+
  '<button type="button" class="rc-accuracy-button" data-action="rc-accuracy">检查数值一致性</button>'+quality+
  '<small>固定步长向后欧拉积分，仅作教学近似。t=0 电流不估算；并非真实示波器或 SPICE。</small></section>';
}
function positionQuickProperties(){
 profileEditorPhase('quick-properties',positionQuickPropertiesImpl);
}
function positionQuickPropertiesImpl(){
 const card=app.querySelector<HTMLElement>('.quick-properties');
 const stage=app.querySelector<HTMLElement>('.canvas');
 if(!card||!stage)return;
 const partNodes=Array.from(stage.querySelectorAll<SVGGraphicsElement>('.item[data-part]'));
 const target=card.dataset.quickFor?
   partNodes.find(node=>node.getAttribute('data-part')===card.dataset.quickFor):
   Array.from(stage.querySelectorAll<SVGGraphicsElement>('.wire[data-wire]'))
     .find(node=>node.getAttribute('data-wire')===card.dataset.quickWireFor);
 if(!target)return;
 const base=stage.getBoundingClientRect();
 const local=(r:DOMRect):ScreenRect=>({
  left:r.left-base.left,top:r.top-base.top,right:r.right-base.left,bottom:r.bottom-base.top
 });
 // Capture each actual SVG bounding rectangle only once per positioning pass.
 // Reuse it for obstacle scoring and nearest-pin ranking; do not cache across
 // camera changes, edits or resize, and keep the original candidate order.
 const measuredParts=partNodes.map(node=>({node,bounds:local(node.getBoundingClientRect())}));
 const targetBounds=measuredParts.find(item=>item.node===target)?.bounds??
   local(target.getBoundingClientRect());
 const obstacles=measuredParts.filter(item=>item.node!==target).map(item=>item.bounds);
 // Only nearby electronic components are inspected for real SVG pin targets.
 // Reading thousands of breadboard holes on every render would be expensive;
 // the board body is still considered by the normal rectangle avoidance.
 const midpoint=(box:ScreenRect)=>({x:(box.left+box.right)/2,y:(box.top+box.bottom)/2});
 const a=midpoint(targetBounds);
 const closestParts=measuredParts.filter(({node})=>node.querySelector('.pin-hit'))
   .sort((left,right)=>{
     const l=midpoint(left.bounds),r=midpoint(right.bounds);
     return Math.hypot(l.x-a.x,l.y-a.y)-Math.hypot(r.x-a.x,r.y-a.y);
   }).slice(0,16);
 const preciseTargets:SVGCircleElement[]=[
   ...closestParts.flatMap(({node})=>
     Array.from(node.querySelectorAll<SVGCircleElement>('.pin-hit')).slice(0,32)),
   ...Array.from(stage.querySelectorAll<SVGCircleElement>('.bend-handle,.endpoint-handle')).slice(0,64)
 ];
 const protectedHits=preciseTargets.slice(0,384).map(node=>{
   const box=local(node.getBoundingClientRect());
   return midpoint(box);
 });
 const bottom=stage.querySelector<HTMLElement>('.bottom');
 if(bottom)obstacles.push(local(bottom.getBoundingClientRect()));
 const position=placeQuickProperties(targetBounds,
    base.width,base.height,card.offsetWidth,card.offsetHeight,obstacles,protectedHits);
 card.style.left=Math.round(position.x)+'px';
 card.style.top=Math.round(position.y)+'px';
}
function applySchematicFocus(){
 const svg=app.querySelector<SVGSVGElement>('.schematic-dialog .schematic-svg, .schematic-workspace .schematic-svg');
 if(!svg)return;
 const select=app.querySelector<HTMLSelectElement>('#schematic-net-focus');
 const options=select?Array.from(select.options).map(o=>o.value):[];
 const focus=options.includes(schematicFocusNet)?schematicFocusNet:'';
 if(select)select.value=focus;
 if(workspaceView==='schematic'){syncSchematicWireEditor(app,project,focus);syncSharedSchematicApproach(focus);}
 const locate=app.querySelector<HTMLButtonElement>('[data-action="schematic-locate-net"]');
 if(locate)locate.disabled=!focus;
 if(focus)svg.setAttribute('data-schematic-focus-net',focus);
 else svg.removeAttribute('data-schematic-focus-net');
 const handles=svg.querySelector('[data-schematic-bend-handles]');
 if(workspaceView==='schematic'&&handles&&handles.getAttribute('data-shared-focus')!==focus){
  const diagram=createSchematic(project);
  if(diagram.ok)syncSchematicBendHandles(app,diagram,!isRunning&&!unoPreview?.ok,schematicFocusPart,focus);
 }
 for(const el of Array.from(svg.querySelectorAll<SVGElement>('[data-schematic-net]'))){
   const net=el.getAttribute('data-schematic-net');
   el.classList.toggle('sch-dimmed',Boolean(focus)&&net!==focus);
   el.classList.toggle('sch-focused',Boolean(focus)&&net===focus);
 }
 for(const el of Array.from(svg.querySelectorAll<SVGElement>('.sch-crossover'))){
   const relevant=el.getAttribute('data-horizontal-net')===focus||
     el.getAttribute('data-vertical-net')===focus;
   el.classList.toggle('sch-dimmed',Boolean(focus)&&!relevant);
 }
 const label=app.querySelector<HTMLElement>('.schematic-net-summary');
 if(label){
   const net=Array.from(svg.querySelectorAll<SVGGElement>('.sch-net'))
     .find(el=>el.getAttribute('data-schematic-net')===focus);
   const text=net?.querySelector('title')?.textContent??'';
   label.hidden=!focus;
   label.textContent=focus?text.slice(0,170)+(text.length>170?'…':''):'';
 }
}
/** Stable component identity shared by all schematic layouts. */
function applySchematicPartFocus(reveal=false){
 const panel=app.querySelector<HTMLElement>('.schematic-workspace');
 const picker=panel?.querySelector<HTMLSelectElement>('#schematic-part-focus');
 const locate=panel?.querySelector<HTMLButtonElement>('[data-action="schematic-locate-part"]');
 if(!panel||!picker||!locate){syncSchematicProperties();return;}
 const nodes=Array.from(panel.querySelectorAll<SVGGElement>('.sch-component[data-schematic-part]'));
 const selected=nodes.find(node=>node.getAttribute('data-schematic-part')===schematicFocusPart);
 if(!selected)schematicFocusPart='';
 picker.value=schematicFocusPart;
 locate.disabled=!selected;
 syncSchematicProperties();
 syncSchematicLayout();
 for(const node of nodes)node.classList.toggle('sch-part-focused',node===selected);
 const scroll=panel.querySelector<HTMLElement>('.schematic-scroll');
 if(reveal&&selected&&scroll){
   const item=selected.getBoundingClientRect(),viewport=scroll.getBoundingClientRect();
   scroll.scrollLeft+=(item.left+item.width/2)-(viewport.left+viewport.width/2);
   scroll.scrollTop+=(item.top+item.height/2)-(viewport.top+viewport.height/2);
 }
}
/** Separate presentation coordinates; never modify physical placement. */
/** The shared branch editor is scoped to an actual focused net and real lanes. */
function syncSharedSchematicApproach(focus:string){
 const root=app.querySelector<HTMLElement>('#schematic-shared-approach');
 if(!root)return;
 const diagram=createSchematic(project);
 if(!diagram.ok||!diagram.manualLayout||!focus){root.innerHTML='';return;}
 const routing=routeManualSchematic(diagram),paths=routing.paths;
 const lanes=sharedSchematicApproachLanes(paths,focus);
 const rows=sharedSchematicHorizontalRows(paths,focus);
 const junctions=sharedSchematicDualJunctions(routing,focus);
 const locked=isRunning||Boolean(unoPreview?.ok);
 root.innerHTML='<h2>共享网络走线</h2><div class="field"><p>'+escape(focus)+' · '+lanes.length+' 条可联动的末端垂直通道</p>'+
  (lanes.length?'<p>拖动原理图中的共享通道长条手柄或带圆环的 T 形连接节点（仅左右移动），也可输入新 X 坐标，同时调整使用同一通道的引脚。仅在所有路径均可安全布线时保存，不改变实际连接或原有折点。</p>'+
   '<fieldset '+(locked?'disabled':'')+'><label for="schematic-shared-lane">当前通道</label><select id="schematic-shared-lane">'+
   lanes.map(l=>'<option value="'+l.x+'">X '+l.x+' · '+l.members.length+' 个引脚</option>').join('')+
   '</select><label for="schematic-shared-x">新 X 坐标</label><input id="schematic-shared-x" type="number" step="1" min="0" max="8500"/>'+
   '<button type="button" data-action="schematic-shared-move">平移共享通道</button></fieldset>':'<p>当前网络没有可安全联动的末端通道。</p>')+
  '<p id="schematic-shared-status" role="status"></p></div>'+
  '<div class="field"><p>'+rows.length+' 条可联动的水平通道（有垂直折线的末端）</p>'+
  (rows.length?'<p>拖动原理图中的共享水平长条手柄或带圆环的 T 形连接节点（仅上下移动），或输入新 Y 坐标，一次上下移动所有共享水平线段，保留其他折点和末端垂直通道位置。</p>'+
   '<fieldset '+(locked?'disabled':'')+'><label for="schematic-shared-row">当前水平通道</label><select id="schematic-shared-row">'+
   rows.map(r=>'<option value="'+r.y+'">Y '+r.y+' · '+r.members.length+' 个引脚</option>').join('')+
   '</select><label for="schematic-shared-y">新 Y 坐标</label><input id="schematic-shared-y" type="number" step="1" min="89" max="20500"/>'+
   '<button type="button" data-action="schematic-shared-row-move">平移共享水平通道</button></fieldset>':'')+
  '<p id="schematic-shared-row-status" role="status"></p></div>'+
  (junctions.length?'<div class="field"><h3>双轴连接节点</h3><p>拖动双轴节点圆环，或输入 X/Y 坐标，同时调整共享水平及垂直通道；仅在两组线路均能安全移动且节点关系保持时保存。</p>'+
   '<fieldset '+(locked?'disabled':'')+'><label for="schematic-dual-junction">当前节点</label><select id="schematic-dual-junction">'+
   junctions.map(j=>'<option value="'+j.point.x+':'+j.point.y+'">'+j.point.x+', '+j.point.y+' · '+j.lane.members.length+' 个引脚</option>').join('')+
   '</select><label for="schematic-dual-x">新 X 坐标</label><input id="schematic-dual-x" type="number" step="1" min="0" max="8500"/>'+
   '<label for="schematic-dual-y">新 Y 坐标</label><input id="schematic-dual-y" type="number" step="1" min="89" max="20500"/>'+
   '<button type="button" data-action="schematic-dual-move">移动双轴节点</button></fieldset><p id="schematic-dual-status" role="status"></p></div>':'');
}
function applySharedSchematicApproach(){
 if(workspaceView!=='schematic'||isRunning||unoPreview?.ok)return;
 const diagram=createSchematic(project);
 const focus=app.querySelector<HTMLSelectElement>('#schematic-net-focus')?.value;
 const lane=app.querySelector<HTMLSelectElement>('#schematic-shared-lane');
 const x=app.querySelector<HTMLInputElement>('#schematic-shared-x');
 const status=app.querySelector<HTMLElement>('#schematic-shared-status');
 if(!diagram.ok||!focus||!lane||!x||!status)return;
 const next=x.value.trim()?moveSharedSchematicApproach(project,diagram,focus,Number(lane.value),Number(x.value)):null;
 if(!next){status.textContent='无法安全联动，未修改工程。';return;}
 if(next===project){status.textContent='没有需要保存的修改。';return;}
 commitSharedSchematicApproach(next);
}
function applySharedSchematicHorizontalRow(){
 if(workspaceView!=='schematic'||isRunning||unoPreview?.ok)return;
 const diagram=createSchematic(project);
 const focus=app.querySelector<HTMLSelectElement>('#schematic-net-focus')?.value;
 const row=app.querySelector<HTMLSelectElement>('#schematic-shared-row');
 const y=app.querySelector<HTMLInputElement>('#schematic-shared-y');
 const status=app.querySelector<HTMLElement>('#schematic-shared-row-status');
 if(!diagram.ok||!focus||!row||!y||!status)return;
 const next=y.value.trim()?moveSharedSchematicHorizontalRow(project,diagram,focus,Number(row.value),Number(y.value)):null;
 if(!next){status.textContent='无法安全联动，未修改工程。';return;}
 if(next===project){status.textContent='没有需要保存的修改。';return;}
 commitSharedSchematicApproach(next,true);
}
function applySharedSchematicDualJunction(){
 if(workspaceView!=='schematic'||isRunning||unoPreview?.ok)return;
 const diagram=createSchematic(project);
 const focus=app.querySelector<HTMLSelectElement>('#schematic-net-focus')?.value;
 const node=app.querySelector<HTMLSelectElement>('#schematic-dual-junction');
 const x=app.querySelector<HTMLInputElement>('#schematic-dual-x');
 const y=app.querySelector<HTMLInputElement>('#schematic-dual-y');
 const status=app.querySelector<HTMLElement>('#schematic-dual-status');
 if(!diagram.ok||!focus||!node||!x||!y||!status)return;
 const [oldX,oldY]=node.value.split(':').map(Number);
 const next=x.value.trim()&&y.value.trim()?moveSharedSchematicDualJunction(project,diagram,focus,{x:oldX,y:oldY},{x:Number(x.value),y:Number(y.value)}):null;
 if(!next){status.textContent='无法安全联动，未修改工程。';return;}
 if(next===project){status.textContent='没有需要保存的修改。';return;}
 commitSharedSchematicApproach(next,false,true);
}
function commitSharedSchematicApproach(next:Project,horizontal=false,dual=false){
 if(next===project)return;
 const scroll=app.querySelector<HTMLElement>('.schematic-scroll');
 const left=scroll?.scrollLeft??0,top=scroll?.scrollTop??0;
 const before=copy();project=next;commitVisualEdit(before);
 const current=app.querySelector<HTMLElement>('.schematic-scroll');
 if(current){current.scrollLeft=left;current.scrollTop=top;}
 const message=app.querySelector<HTMLElement>(dual?'#schematic-dual-status':horizontal?'#schematic-shared-row-status':'#schematic-shared-status');
 if(message)message.textContent=dual?'已移动双轴节点，可在电路视图撤销。':horizontal?'已平移共享水平通道，可在电路视图撤销。':'已平移共享通道，可在电路视图撤销。';
}
/** Use the same atomic validator and visual history as the numeric editor. */
function prepareSharedSchematicDrag(net:string,coordinate:number,horizontal=false,dualY?:number){
 if(workspaceView!=='schematic'||isRunning||unoPreview?.ok||
    app.querySelector<HTMLSelectElement>('#schematic-net-focus')?.value!==net)return null;
 const diagram=createSchematic(project);
 if(!diagram.ok||!diagram.manualLayout)return null;
 const routing=routeManualSchematic(diagram);
 const paths=routing.paths,dual=dualY!==undefined;
 const origin={x:coordinate,y:dualY??0};
 if(dual?!sharedSchematicDualJunctions(routing,net).some(j=>j.point.x===origin.x&&j.point.y===origin.y):
    horizontal?!sharedSchematicHorizontalRows(paths,net).some(r=>r.y===coordinate):
    !sharedSchematicApproachLanes(paths,net).some(l=>l.x===coordinate))return null;
 const source=project;
 const next=(point:Point)=>project===source&&workspaceView==='schematic'&&!isRunning&&!unoPreview?.ok&&
  app.querySelector<HTMLSelectElement>('#schematic-net-focus')?.value===net?
  (dual?moveSharedSchematicDualJunction(project,diagram,net,origin,point):
   horizontal?moveSharedSchematicHorizontalRow(project,diagram,net,coordinate,point.y):
   moveSharedSchematicApproach(project,diagram,net,coordinate,point.x)):null;
 return {position:dual?origin:horizontal?{x:0,y:coordinate}:{x:coordinate,y:0},grid:gridEnabled?10:1,
  preview:(point:Point)=>{
   const updated=next(point);
   return updated?manualSchematicPreview(manualSchematic(updated,diagram)).routes:null;
  },
  commit:(point:Point)=>{
   const updated=next(point);
   if(updated)commitSharedSchematicApproach(updated,horizontal,dual);
  },
  reject:()=>{
   const status=app.querySelector<HTMLElement>(dual?'#schematic-dual-status':horizontal?'#schematic-shared-row-status':'#schematic-shared-status');
   if(status)status.textContent='无法安全联动，未修改工程。';
  }
 };
}
function syncSchematicLayout(){
 const root=app.querySelector<HTMLElement>('#schematic-layout');
 if(!root)return;
 const diagram=createSchematic(project);
 if(!diagram.ok||!diagram.components.length){root.innerHTML='';return;}
 const c=diagram.components.find(c=>c.id===schematicFocusPart);
 const locked=isRunning||Boolean(unoPreview?.ok);
 app.querySelector('.schematic-workspace .schematic-svg')?.toggleAttribute('data-layout-draggable',!!diagram.manualLayout&&!locked);
 syncSchematicBendHandles(app,diagram,!locked,schematicFocusPart,app.querySelector<HTMLSelectElement>('#schematic-net-focus')?.value??'');
 root.innerHTML='<h2>原理图布局</h2><div class="field"><p>手动布局可拖动元件主体或输入独立坐标，网格吸附时按 10 单位移动；引脚仍用于接线。重叠位置不会保存。拖动时预览安全正交走线，释放后保存；无法避让的网络保留编号。可在电路视图撤销。</p>'+
  '<button type="button" data-action="schematic-layout-toggle" '+(locked?'disabled':'')+'>'+(diagram.manualLayout?'恢复自动布局':'启用手动布局')+'</button>'+
  (diagram.manualLayout&&c?'<fieldset '+(locked?'disabled':'')+'><label for="schematic-layout-x">X 坐标</label><input type="number" step="1" min="38" max="8000" id="schematic-layout-x" value="'+c.x+'"/>'+
   '<label for="schematic-layout-y">Y 坐标</label><input type="number" step="1" min="93" max="20000" id="schematic-layout-y" value="'+c.y+'"/>'+
   '<button type="button" data-action="schematic-layout-move">移动所选元件</button></fieldset>'+
   '<fieldset '+(locked?'disabled':'')+'><legend>引脚线路折点</legend><p>选中元件后拖动虚线方形手柄创建首个或后续折点（最多 4 个）；实线方形手柄可分别拖动或双击删除，最后一个删除后恢复自动布线；独占的自动水平走线可直接上下平移并创建首个折点；首个已保存折点前的垂直引出线、已保存折点之间、末端水平线段及独占的标签引入垂直线段上的长条手柄可垂直于线段方向平移，也可输入坐标。坐标必须位于元件右侧且避开其他器件及线路；不会修改物理导线。自动引出线已有垂直转折时，也可左右拖动其长条手柄创建折点；独占的自动标签引入线可直接左右平移，无需预先创建折点。</p>'+
   '<label for="schematic-bend-pin">引脚</label><select id="schematic-bend-pin">'+c.terminals.map(t=>'<option value="'+escape(t.pinId)+'">'+escape(t.pinId+' · '+(t.netId??'NC')+(t.manualBend?' · '+t.manualBend.x+', '+t.manualBend.y+(t.manualBend.via?.length?'；'+t.manualBend.via.map(p=>p.x+','+p.y).join(';'):''):''))+'</option>').join('')+'</select>'+
   '<label for="schematic-bend-x">折点 X</label><input id="schematic-bend-x" type="number" step="1" placeholder="'+(c.x+c.width+8)+'"/>'+
   '<label for="schematic-bend-y">折点 Y</label><input id="schematic-bend-y" type="number" step="1" placeholder="'+(c.y+c.height+16)+'"/>'+
   '<button type="button" data-action="schematic-bend-apply">应用首个折点</button><label for="schematic-bend-via">后续折点（最多 3 个，X 递增）</label><input id="schematic-bend-via" type="text" maxlength="128" placeholder="600,260;720,280"/><small>先保存首个折点；此处整体替换后续折点，留空则清除后续折点。</small><button type="button" data-action="schematic-bend-via">应用后续折点</button><button type="button" data-action="schematic-approach-reset">恢复标签引入线自动位置</button><button type="button" data-action="schematic-bend-reset">恢复该引脚自动布线</button></fieldset>':'')+
  '<p id="schematic-layout-status" role="status">'+(locked?'请先停止仿真或 Arduino 预览。':'')+'</p></div>';
}
function editSchematicLayout(move:boolean){
 if(workspaceView!=='schematic'||isRunning||unoPreview?.ok)return;
 const diagram=createSchematic(project);
 if(!diagram.ok)return;
 const x=app.querySelector<HTMLInputElement>('#schematic-layout-x');
 const y=app.querySelector<HTMLInputElement>('#schematic-layout-y');
 const next=move?(x&&y&&x.value.trim()&&y.value.trim()?
  moveSchematicComponent(project,diagram,schematicFocusPart,{x:Number(x.value),y:Number(y.value)}):null):
  diagram.manualLayout?resetManualSchematic(project):enableManualSchematic(project,diagram);
 const status=app.querySelector<HTMLElement>('#schematic-layout-status');
 if(!next){if(status)status.textContent='坐标无效或与其他元件重叠。未修改布局。';return;}
 if(next===project)return;
 const before=copy();project=next;commitVisualEdit(before);
 if(move)applySchematicPartFocus(true);
}
function applySchematicBend(reset:boolean,editVia=false,resetApproach=false){
 if(workspaceView!=='schematic'||isRunning||unoPreview?.ok)return;
 const diagram=createSchematic(project);
 if(!diagram.ok||!diagram.manualLayout)return;
 const pin=app.querySelector<HTMLSelectElement>('#schematic-bend-pin');
 const x=app.querySelector<HTMLInputElement>('#schematic-bend-x'),y=app.querySelector<HTMLInputElement>('#schematic-bend-y');
 const status=app.querySelector<HTMLElement>('#schematic-layout-status');
 if(!pin||!status)return;
 const first=diagram.components.find(c=>c.id===schematicFocusPart)?.terminals.find(t=>t.pinId===pin.value)?.manualBend;
 const via=editVia?parseSchematicVia(app.querySelector<HTMLInputElement>('#schematic-bend-via')?.value??''):null;
 const next=resetApproach?editSchematicApproach(project,diagram,schematicFocusPart,pin.value,null):reset?editSchematicBend(project,diagram,schematicFocusPart,pin.value,null):
   editVia?(first&&via?editSchematicBend(project,diagram,schematicFocusPart,pin.value,{x:first.x,y:first.y},via):null):
   x?.value.trim()&&y?.value.trim()?editSchematicBend(project,diagram,schematicFocusPart,pin.value,{x:Number(x.value),y:Number(y.value)}):null;
 if(!next){status.textContent='折点无效或无法安全布线，未修改工程。';return;}
 if(next===project){status.textContent='没有需要保存的修改。';return;}
 const before=copy();project=next;commitVisualEdit(before);
 const current=app.querySelector<HTMLElement>('#schematic-layout-status');
 if(current)current.textContent=resetApproach?'已恢复标签引入线自动位置。':reset?'已恢复该引脚自动布线。':'已保存引脚折点，可在电路视图撤销。';
}
/** The numeric editor and live handle use the same immutable routing validator. */
function prepareSchematicBendDrag(id:string,pin:string,index:number,approach=false,automatic=false,entry=false){
 if(workspaceView!=='schematic'||isRunning||unoPreview?.ok)return null;
 const diagram=createSchematic(project);
 if(!diagram.ok||!diagram.manualLayout)return null;
 const position=approach?schematicApproachDragOrigin(diagram,id,pin,schematicFocusPart):automatic?schematicAutomaticDragOrigin(diagram,id,pin,schematicFocusPart,entry):schematicBendDragOrigin(diagram,id,pin,schematicFocusPart,index);
 if(!position)return null;
 const source=project;
 const next=(point:Point)=>project===source&&workspaceView==='schematic'&&!isRunning&&!unoPreview?.ok?
  (automatic&&point.x===position.x&&point.y===position.y?project:approach?editSchematicApproach(project,diagram,id,pin,point.x):editSchematicBendAt(project,diagram,id,pin,index,point)):null;
 return {position,grid:gridEnabled?10:1,
  preview:(point:Point)=>{
   const updated=next(point);
   return updated?manualSchematicPreview(manualSchematic(updated,diagram)).routes:null;
  },
  commit:(point:Point)=>{
   const updated=next(point);
   if(!updated||updated===project)return;
   const scroll=app.querySelector<HTMLElement>('.schematic-scroll');
   const left=scroll?.scrollLeft??0,top=scroll?.scrollTop??0;
   schematicFocusPart=id;
   const before=copy();project=updated;commitVisualEdit(before);
   const current=app.querySelector<HTMLElement>('.schematic-scroll');
   if(current){current.scrollLeft=left;current.scrollTop=top;}
   const picker=app.querySelector<HTMLSelectElement>('#schematic-bend-pin');
   if(picker)picker.value=pin;
   const status=app.querySelector<HTMLElement>('#schematic-layout-status');
   if(status)status.textContent='已保存引脚折点，可在电路视图撤销。';
  },
  reject:()=>{
   const status=app.querySelector<HTMLElement>('#schematic-layout-status');
   if(status)status.textContent='折点无效或无法安全布线，未修改工程。';
  }
 };
}
/** Capture the current manual projection, never the physical component coordinates.
 * Preview validation uses the same collision and coordinate rules as numeric edits. */
function prepareSchematicComponentDrag(id:string){
 if(workspaceView!=='schematic'||isRunning||unoPreview?.ok)return null;
 const diagram=createSchematic(project);
 if(!diagram.ok||!diagram.manualLayout)return null;
 const c=diagram.components.find(c=>c.id===id);
 if(!c)return null;
 const source=project;
 const next=(position:Point)=>project===source&&workspaceView==='schematic'&&!isRunning&&!unoPreview?.ok?
   moveSchematicComponent(project,diagram,id,position):null;
 return {
   position:{x:c.x,y:c.y},grid:gridEnabled?10:1,
   valid:(position:Point)=>next(position)!==null,
   preview:(position:Point)=>{
     const updated=next(position);
     // The captured diagram already contains the exact Netlist. Reproject
     // positions only; do not rebuild electrical connectivity per pointer move.
     return updated?manualSchematicPreview(manualSchematic(updated,diagram)):null;
   },
   commit:(position:Point)=>{
     const updated=next(position);
     if(!updated||updated===project)return;
     const scroll=app.querySelector<HTMLElement>('.schematic-scroll');
     const left=scroll?.scrollLeft??0,top=scroll?.scrollTop??0;
     schematicFocusPart=id;
     const before=copy();project=updated;commitVisualEdit(before);
     const current=app.querySelector<HTMLElement>('.schematic-scroll');
     if(current){current.scrollLeft=left;current.scrollTop=top;}
     const status=app.querySelector<HTMLElement>('#schematic-layout-status');
     if(status)status.textContent='已保存原理图位置，可在电路视图撤销。';
   },
   reject:()=>{
     const status=app.querySelector<HTMLElement>('#schematic-layout-status');
     if(status)status.textContent='拖动位置无效或与其他元件重叠。未修改布局。';
   }
 };
}
/** The inline inspector edits the selected diagram component, never the stale canvas selection. */
function syncSchematicProperties(){
 const root=app.querySelector<HTMLElement>('#schematic-properties');
 if(!root)return;
 const part=project.parts.find(p=>p.id===schematicFocusPart&&p.kind!=='breadboard');
 const locked=isRunning||Boolean(unoPreview?.ok);
 const id=part?.id??'';
 if(root.dataset.propertyPart===id&&root.dataset.locked===String(locked))return;
 root.dataset.propertyPart=id;root.dataset.locked=String(locked);
 root.innerHTML='<h2>原理图元件属性</h2>'+
   (!part?'<p>选择原理图中的元件以编辑属性。</p>':
     '<p>'+escape(labels[part.kind]+' · '+part.id)+'</p>'+
     '<fieldset '+(locked?'disabled':'')+'>'+partPropertyFields(part)+switchPropertyFields(part,true)+
     '<button type="button" data-action="schematic-apply-properties">应用属性</button></fieldset>'+
     '<p id="schematic-property-status" role="status">'+(locked?'请先停止仿真或 Arduino 预览。':'修改后应用；可在电路视图撤销。')+'</p>');
}
function schematicPropertyControls():Array<HTMLInputElement|HTMLSelectElement>{
 return Array.from(app.querySelectorAll<HTMLInputElement|HTMLSelectElement>('#schematic-properties fieldset input,#schematic-properties fieldset select'));
}
function applySchematicProperties(){
 if(workspaceView!=='schematic'||isRunning||unoPreview?.ok)return;
 const root=app.querySelector<HTMLElement>('#schematic-properties');
 const status=root?.querySelector<HTMLElement>('#schematic-property-status');
 const id=root?.dataset.propertyPart;
 if(!id||id!==schematicFocusPart||!status)return;
 const controls=schematicPropertyControls();
 const current=(key:string)=>controls.find(c=>c.id===key)?.value;
 const changed=(key:string)=>{
   const control=controls.find(c=>c.id===key);
   if(!control)return false;
   const original=control instanceof HTMLSelectElement?
     Array.from(control.options).find(o=>o.defaultSelected)?.value:control.defaultValue;
   return control.value!==original;
 };
 const changes:PartPropertyChange[]=[];
 for(const field of ['part-name','led-color','rc-initial','switch-contact','switch-state','pot-position'] as const){
   const raw=current(field);
   if(raw!==undefined&&changed(field))changes.push({field,raw});
 }
 const raw=current('value');
 if(raw!==undefined&&(changed('value')||changed('value-unit')))
   changes.push({field:'value',raw,unit:current('value-unit')});
 const next=changePartProperties(project,id,changes);
 if(!next){status.textContent='属性无效：请检查数值、单位或名称。未保存任何修改。';return;}
 if(next===project){status.textContent='没有需要保存的修改。';return;}
 const before=copy();project=next;
 if(changes.some(c=>c.field==='switch-state'||c.field==='switch-contact'))schematicFocusNet='';
 if(changes.some(c=>c.field==='switch-state'||c.field==='switch-contact'||c.field==='rc-initial'||c.field==='value'))rcTimeIndex=0;
 commit(before);
 const message=app.querySelector<HTMLElement>('#schematic-property-status');
 if(message)message.textContent='已保存元件属性，可在电路视图撤销。';
 app.querySelector<HTMLElement>('[data-action="schematic-apply-properties"]')?.focus({preventScroll:true});
}
/** Decorate only real conductors and visible pin circles, not their hit paths. */
function applyCircuitNetFocus(){
 if(!circuitNetFocus||workspaceView!=='circuit')return;
 const scene=app.querySelector<SVGGElement>('#scene');
 if(!scene)return;
 for(const node of Array.from(scene.querySelectorAll<SVGPathElement>('.wire[data-wire]'))){
   if(circuitNetFocus.wireIds.has(node.getAttribute('data-wire')??''))node.classList.add('net-inspected');
 }
 for(const node of Array.from(scene.querySelectorAll<SVGCircleElement>('.pin[data-part][data-pin]'))){
   const key=node.getAttribute('data-part')+'::'+node.getAttribute('data-pin');
   if(circuitNetFocus.terminalKeys.has(key))node.classList.add('net-inspected');
 }
}
function locateSchematicNet(){
 if(workspaceView!=='schematic'||!schematicFocusNet)return;
 const focus=schematicNetLocation(project,schematicFocusNet);
 if(!focus)return;
 const fit=fitCircuit(project.parts.filter(p=>focus.partIds.has(p.id)),
   project.wires.filter(w=>focus.wireIds.has(w.id)));
 zoom=fit.zoom;panX=fit.panX;panY=fit.panY;
 // No selected-wire IDs or endpoint handles: the inspected network is read-only.
 selectedIds.clear();selectedWireIds.clear();selection=null;selectedNoteId=null;
 selectedBend=null;wirePickCycle=null;connectionNotice='';
 circuitNetFocus=focus;
 activateWorkspaceView('circuit');
 app.querySelector<HTMLElement>('[data-action="clear-net-inspection"]')?.focus({preventScroll:true});
}
function locateSchematicPart(){
 if(workspaceView!=='schematic'||!schematicFocusPart)return;
 const part=project.parts.find(p=>p.id===schematicFocusPart&&p.kind!=='breadboard');
 if(!part)return;
 circuitNetFocus=null;
 // Explicit navigation only: preserve simulation, project and history.
 zoom=Math.min(zoom,fitCircuit([part]).zoom);
 const [w,h]=size[part.kind];
 panX=550-(part.x+w/2)*zoom;panY=400-(part.y+h/2)*zoom;
 selectedIds=new Set([part.id]);selectedWireIds.clear();
 selection=part.id;selectedNoteId=null;selectedBend=null;wirePickCycle=null;connectionNotice='';
 activateWorkspaceView('circuit');
 Array.from(app.querySelectorAll<SVGGElement>('.item[data-part]'))
   .find(node=>node.getAttribute('data-part')===part.id)?.focus({preventScroll:true});
}
function activateWorkspaceView(view:WorkspaceView){
 if(workspaceView===view)return;
 pointerInput.cancel();clearWireDraft();notePlacement=false;scopeOpen=false;
 bomOpen=false;schematicOpen=false;showProjects=false;showExamples=false;showCode=false;
 workspaceView=view;
 if(view==='schematic'){
   schematicZoom=1;schematicFocusNet=circuitNetFocus?.id??'';
   schematicFocusPart=selectedIds.size===1?([...selectedIds][0]??''):'';
 }
 if(view!=='circuit')circuitNetFocus=null;
 render();
 if(view==='schematic')applySchematicPartFocus(true);
 app.querySelector<HTMLElement>('#tab-'+view)?.focus();
}
function resampleMomentaryPreview(){
 if(!unoPreview)return;
 const refreshed=refreshUnoSwitchPreview(electricalProject(),unoPreviewTimeMs,momentary.pressed);
 unoPreview=refreshed.preview;unoPreviewTimeMs=refreshed.timeMs;
}
function render(keepMomentary=false){
 if(!keepMomentary){knob.clear();if(momentary.clear())resampleMomentaryPreview();}
 profileEditorPhase('render-total',renderImpl);
}
function renderImpl(){
 schematicTerminalDrag.cancel();
 schematicComponentDrag.cancel();
 schematicBendDrag.cancel();
 const gpioFrame=unoPreview?.ok?sampleUnoPreview(unoPreview,unoPreviewTimeMs):null;
 lastGpio=gpioFrame?analyzeUnoGpioDisplay(electricalProject(),gpioFrame,momentary.pressed):null;
 lastAnalysis=isRunning&&simulationMode==='nonlinear'?analyzeDC(electricalProject(),{pressedButtons:momentary.pressed}):null;
 const numberOfCapacitors=project.parts.filter(p=>p.kind==='capacitor').length;
 lastTransient=isRunning&&simulationMode==='rc'&&numberOfCapacitors<=1?analyzeRC(project):null;
 lastNetwork=isRunning&&simulationMode==='rc'&&numberOfCapacitors>1?analyzeRCNetwork(project,{durationSeconds:rcWindowSeconds}):null;
 lastScopeCapture=lastTransient?.ok?createScopeCapture(lastTransient):
   lastNetwork?.ok?createScopeCapture(lastNetwork):null;
 if(lastScopeCapture&&!lastScopeCapture.capacitorIds.includes(scopeCapacitorId)){
   scopeCapacitorId=lastScopeCapture.capacitorIds[0];
 }
 if(!lastScopeCapture)scopeOpen=false;
 const report=simulationMode==='classic'?evaluate(electricalProject(),momentary.pressed):null;
 const details=lastAnalysis;
 const analysisHTML=details?'<div class="analysis-overview" role="status"><strong>实验性非线性 DC</strong><p>'+escape(details.reason)+'</p>'+
   (details.warnings.length?'<p class="analysis-warning">'+escape(details.warnings.slice(0,3).join('；'))+'</p>':'')+
   (details.ok?project.parts.filter(p=>p.kind==='led').slice(0,8).map(p=>{
     const r=details.leds[p.id];
     const value=r.status==='overcurrent'?'过流':r.status==='unpowered'?'未供电':r.currentMilliAmps.toFixed(2)+' mA';
     return '<div class="analysis-line"><span>LED '+escape(p.id)+'</span><strong>'+value+'</strong></div>';
   }).join('')+project.parts.filter(p=>p.kind==='multimeter').slice(0,6).map(p=>{
     const r=details.meters[p.id],value=r.status==='measured'&&r.volts!==null?r.volts.toFixed(2)+' V':'未连接';
     return '<div class="analysis-line"><span>电压表 '+escape(p.id)+'</span><strong>'+value+'</strong></div>';
   }).join(''):'<p>本电路未生成可信的仿真读数</p>')+
   '<small>仅作教学近似；不含 MCU、暂态、温升及器件容差。</small></div>':'';
 const chosenToolbarWire=project.wires.find(w=>w.id===selection||selectedWireIds.has(w.id));
 const toolbarWireColor=chosenToolbarWire?.color??activeWireColor;
 const toolbarWireType=chosenToolbarWire?.type??activeWireType;
 const editDisabled=workspaceView==='circuit'?'':'disabled';
 const toolbarType='<label class="wire-palette" title="Shift+1～4 设置线缆类型">'+
   '<span>线缆类型</span><select id="wire-type" aria-label="线缆类型" '+editDisabled+'>'+
   WIRE_TYPES.map(type=>'<option value="'+type.value+'" '+(toolbarWireType===type.value?'selected':'')+'>'+
     type.shortcut+' · '+type.label+'</option>').join('')+'</select></label>';
 const toolbarPalette='<label class="wire-palette"><span class="wire-palette-swatch" style="background:'+toolbarWireColor+'"></span>'+
   '<span>导线颜色'+(selectedWireIds.size>1?' · 已选 '+selectedWireIds.size+' 根':'')+'</span><select id="wire-palette" aria-label="导线颜色" title="选中导线后改变其颜色；数字键 0–9" '+editDisabled+'>'+wireColorOptions(toolbarWireColor)+'</select></label>';
 const quickPart=workspaceView==='circuit'&&selectedIds.size===1&&!showCode&&!showProjects&&!showExamples&&
   !wiring&&!notePlacement&&!bomOpen&&!schematicOpen&&!scopeOpen?
   project.parts.find(p=>p.id===selection):undefined;
 const quickWire=workspaceView==='circuit'&&!quickPart&&!showCode&&!showProjects&&!showExamples&&
   !wiring&&!notePlacement&&!bomOpen&&!schematicOpen&&!scopeOpen&&
   !segmentDrag&&!endpointDrag&&!bendDrag&&selectedWireIds.size<=1?
   project.wires.find(w=>w.id===selection):undefined;
 const quickMarkup=quickPart?renderQuickProperties(quickPart):
   quickWire?renderQuickWireProperties(quickWire):'';
 const bottomReading=isRunning?(simulationMode==='rc'?'RC 暂态 · '+(lastNetwork?.reason??lastTransient?.reason??'计算失败'):simulationMode==='nonlinear'?'实验直流 · '+(details?.reason??'计算失败'):(report?.reason??'暂不可用')+' · '+(report?.currentMilliAmps??0)+'mA'):null;
 const markupStart=startEditorPhase();
 app.innerHTML='<header><span class="brand">◉ Circuits</span><button data-action="projects" class="project-switcher">我的电路 ('+workspace.slots.length+') ▾</button><input id="name" maxlength="120" value="'+escape(project.name)+'" '+(workspaceView==='circuit'?'':'readonly aria-readonly="true"')+'/><span class="status">'+(persistOK?'● 本地已保存':'⚠ 本地保存失败，请导出 JSON')+'</span><button data-action="import">导入</button><button data-action="export">导出</button></header><div class="topbar" aria-label="编辑器工具栏"><div class="tool-group" role="group" aria-label="工程与历史"><button data-action="new" '+editDisabled+'>＋ 新建</button><button data-action="sample" '+editDisabled+'>示例电路</button><button data-action="undo" '+(editDisabled||(!undo.length?'disabled':''))+'>↶ 撤销</button><button data-action="redo" '+(editDisabled||(!redo.length?'disabled':''))+'>↷ 重做</button></div><div class="tool-group" role="group" aria-label="编辑和注释"><button data-action="note-add" '+editDisabled+' aria-pressed="'+notePlacement+'" title="N · 添加注释">▤ 注释</button><button data-action="notes-visibility" aria-pressed="'+notesVisible+'" title="Shift+N · 显示或隐藏注释">'+(notesVisible?'◉ 显示注释':'◯ 隐藏注释')+'</button><button data-action="select-all" '+editDisabled+'>全选</button><button data-action="rotate" '+editDisabled+' title="R · 旋转">⟳ 旋转</button><button data-action="delete" '+editDisabled+'>删除</button></div><div class="tool-group" role="group" aria-label="线缆工具">'+toolbarPalette+toolbarType+
  '<button type="button" data-action="auto-route-wires" '+editDisabled+
  ' title="自动绕开器件：选中导线时只整理所选，否则整理全部无手动折点的导线">↱ 智能避让</button></div><div class="tool-group" role="group" aria-label="代码与报表"><button data-action="code">〈/〉 代码</button><button data-action="bom-open" aria-label="查看自动生成的物料清单">▤ BOM</button><button data-action="schematic-open" aria-label="查看自动生成的原理图">◇ 原理图</button></div>'+renderWorkspaceTabs(workspaceView)+'<div class="tool-group" role="group" aria-label="视图与模型"><button data-action="grid">'+(gridEnabled?'网格吸附：开':'网格吸附：关')+'</button><button data-action="solver-mode" aria-label="切换仿真模型">'+(simulationMode==='classic'?'模型：固定 2V':simulationMode==='nonlinear'?'模型：非线性 DC（实验）':'模型：RC 暂态（实验）')+'</button><button data-action="scope-open" '+(!lastScopeCapture?'disabled':'')+' aria-label="打开模拟示波器">▤ 示波器</button></div><button class="run '+(isRunning?'active':'')+'" data-action="run">'+(isRunning?'■ 停止仿真':'▶ 开始仿真')+'</button></div><div class="workspace"><section class="canvas '+(spaceHeld?'pan-mode':'')+(notePlacement?' note-mode':'')+'" id="workspace-main" role="tabpanel" aria-labelledby="tab-'+workspaceView+'" data-view="'+workspaceView+'">' +(workspaceView==='circuit'?canvas()+quickMarkup+analysisHTML+(!scopeOpen?(lastTransient?rcPanel(lastTransient):lastNetwork?rcNetworkPanel(lastNetwork):''):'')+(scopeOpen&&lastScopeCapture?renderScopePanel(lastScopeCapture,scopeCapacitorId,rcTimeIndex):'')+
   (bomOpen?renderBomPanel(createBom(project)):'')+
   (schematicOpen?renderSchematicPanel(createSchematic(project),schematicZoom):'')+'<div class="canvas-meta">2D · 电路工作台 · '+project.parts.length+' 个元件 · '+project.wires.length+' 根导线 · '+(project.notes?.length??0)+' 条注释 · '+(project.insertions?.length??0)+' 处插孔接触</div><div class="bottom"><span>'+(notePlacement?'添加注释：点击画布放置，Esc 取消':endpointDrag?'正在重接导线：拖动端点到目标引脚':wiring?'正在接线：'+(wiringDirection==='horizontal'?'横向优先':'纵向优先')+' · 松开空白仍保留草稿 · 点击空白加途径点 · Esc 取消':isRunning?(bottomReading??'仿真不可用'):connectionNotice?escape(connectionNotice):selectedIds.size>1?'已选择 '+selectedIds.size+' 个元件 · 拖动整体移动':'设计模式 · 从引脚拖线到另一引脚 · Shift 多选 · 空格或中键平移画布')+'</span>'+(circuitNetFocus?'<button type="button" class="net-inspection-clear" data-action="clear-net-inspection" aria-label="清除电气网络高亮">'+escape(circuitNetFocus.id)+' · '+circuitNetFocus.wireIds.size+' 根导线 · 清除高亮</button>':'')+(wiring?'<button data-action="wire-direction" aria-label="切换接线走线方向">↳ '+(wiringDirection==='horizontal'?'横向优先':'纵向优先')+' · 点击切换</button><button data-action="cancel-wire">取消接线</button>':'')+'<button data-action="zoom-out">−</button><output id="canvas-zoom" aria-label="电路画布缩放比例">'+Math.round(zoom*100)+'%</output><button data-action="zoom-in">＋</button><button data-action="fit" title="F · 缩放到全部元件">适应</button></div>':workspaceView==='schematic'?renderSchematicWorkspace(createSchematic(project),schematicZoom,isRunning):renderBomWorkspace(createBom(project)))+'</section><aside class="inspector">'+(workspaceView==='circuit'?side():renderReadonlyInspector(workspaceView)+(workspaceView==='schematic'?renderSchematicWireEditor(project,isRunning)+'<section id="schematic-properties" class="schematic-properties"></section><section id="schematic-layout"></section><section id="schematic-shared-approach"></section>':''))+'</aside></div><footer><span>独立开源教学项目 · DC/RC 与受限 Arduino D13 接线预览，非 AVR 仿真</span><span>v0.4.0-alpha.10 · TypeScript + Vite</span></footer><input id="file" type="file" accept=".json" hidden/>'
 endEditorPhase('markup-and-dom',markupStart);
 syncWireViewport();
 positionQuickProperties();
 applySchematicFocus();
 applySchematicPartFocus();
 syncSchematicTerminalPicker(app);
 applyCircuitNetFocus();
}
window.addEventListener('resize',()=>{
 syncWireViewport();
 positionQuickProperties();
});
function add(kind:Kind,x?:number,y?:number){
 const before=copy(),spot=x===undefined&&y===undefined?
   suggestPalettePosition(project,kind):{x:x??300,y:y??300};
 const id=uid(),a=spot.x,b=spot.y;
 project.parts.push({id,kind,x:gridEnabled?snap(a):a,y:gridEnabled?snap(b):b,rotation:0,value:kind==='resistor'?220:kind==='battery'?9:kind==='capacitor'?100:undefined,initialVolts:kind==='capacitor'?0:undefined});
 project=snapPartToBreadboard(project,id);
 commit(before);
}
function finishConnection(from:Endpoint,to:Endpoint,bends:readonly Point[]){
 const id=uid();
 const result=appendConnection(project,{id,from,to,color:activeWireColor,routing:wiringDirection,
   ...(bends.length?{}:{autoAvoid:true}),
   ...(activeWireType==='normal'?{}:{type:activeWireType}),
   ...(bends.length?{bends:bends.map(p=>({...p}))}:{})});
 clearWireDraft();
 if(!result){
   connectionNotice='不能连接同一引脚，也不能重复连接已有的引脚对';
   render();return;
 }
 const previous=copy();
 project=result;
 selectedIds.clear();selectedWireIds.clear();selection=null; // Do not cover connected pins with endpoint retarget handles.
 connectionNotice='连线成功：'+from.componentId+'/'+from.pinId+' → '+to.componentId+'/'+to.pinId;
 commit(previous);
}
function flipDraftDirection(){
 if(!wiring)return;
 wiringDirection=wiringDirection==='horizontal'?'vertical':'horizontal';
 wiringDirectionLocked=true;wiringDirectionInferred=true;
 render();
}
function chooseWireColor(color:string){
 if(!/^#[0-9a-f]{6}$/i.test(color))return;
 activeWireColor=color;
 const ids=new Set(selectedWireIds);
 if(!ids.size&&selection&&project.wires.some(w=>w.id===selection))ids.add(selection);
 const recolored=recolorWires(project,ids,color);
 if(recolored!==project){
   const before=copy();project=recolored;commit(before);
 }else render();
}
function chooseWireType(type:WireType){
 if(!isWireType(type))return;
 activeWireType=type;
 const ids=new Set(selectedWireIds);
 if(!ids.size&&selection&&project.wires.some(w=>w.id===selection))ids.add(selection);
 const changed=changeWireTypes(project,ids,type);
 if(changed!==project){
   const before=copy();project=changed;commit(before);
 }else render();
}
function connect(a:Endpoint){
 if(!wiring){
   clearWireDraft();connectionNotice='';
   wiring={...a};selectedIds.clear();selectedWireIds.clear();selection=null;
   wiringCursor=pinWorld(a,project.parts);
   render();return;
 }
 const first=wiring,bends=[...wiringBends];
 if(first.componentId===a.componentId&&first.pinId===a.pinId){
   clearWireDraft();connectionNotice='已取消接线';render();return;
 }
 finishConnection(first,a,bends);
}

function armNotePlacement(){
 notePlacement=!notePlacement;
 if(notePlacement){
   clearWireDraft();notesVisible=true;
   selection=null;selectedBend=null;selectedIds.clear();selectedWireIds.clear();
   selectedNoteId=null;connectionNotice='';
 }
 render();
}
function toggleNotesVisibility(){
 notesVisible=!notesVisible;notePlacement=false;
 if(!notesVisible)selectedNoteId=null;
 render();
}
function placeNoteAt(point:Point){
 const id='note-'+uid();
 const next=createCircuitNote(project,id,point);
 if(!next){connectionNotice='注释数量已达上限或坐标无效';render();return;}
 const before=copy();
 project=next;notePlacement=false;notesVisible=true;
 selectedNoteId=id;selection=null;selectedBend=null;
 selectedIds.clear();selectedWireIds.clear();connectionNotice='';
 commitVisualEdit(before);
 app.querySelector<HTMLTextAreaElement>('#note-text')?.focus();
}

function selectAllParts(){
 selectedWireIds.clear();
 selectedIds=new Set(project.parts.map(p=>p.id));
 selection=selectedIds.size===1?[...selectedIds][0]:null;render();
}
function rotateSelectedParts(){
 if(!selectedIds.size)return;
 const before=copy();
 const rotated=rotateComponents(project,[...selectedIds]);
 const single=selectedIds.size===1?rotated.parts.find(p=>selectedIds.has(p.id)):undefined;
 project=single?.kind==='pushbutton'?snapPartToBreadboard(rotated,single.id):reconcileInsertions(rotated);
 commit(before);
}
function deleteSelection(){
 if(selectedNoteId){
   const updated=deleteCircuitNote(project,selectedNoteId);
   if(updated){
     const before=copy();project=updated;selectedNoteId=null;
     commitVisualEdit(before);return;
   }
   selectedNoteId=null;
 }
 if(selectedBend){
   const restored=removeWireWaypoint(project,selectedBend.id,selectedBend.index);
   if(restored){
     const previous=copy();
     project=restored;selection=selectedBend.id;selectedBend=null;
     commit(previous);return;
   }
   selectedBend=null;
 }
 const before=copy();
 let changed=false;
 if(selectedIds.size){
   const next=removeComponents(project,[...selectedIds]);
   if(next!==project){project=reconcileInsertions(next);changed=true}
 }else if(selectedWireIds.size){
   const next=removeWires(project,selectedWireIds);
   if(next!==project){project=next;changed=true}
 }else if(selection){
   const wires=project.wires.filter(w=>w.id!==selection);
   if(wires.length!==project.wires.length){project={...project,wires};changed=true}
 }
 if(!changed)return;
 selectedIds.clear();selectedWireIds.clear();selection=null;selectedBend=null;commit(before);
}
function download(text:string,name:string){const url=URL.createObjectURL(new Blob([text]));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
/** A direct terminal drop and the explicit form share exactly one validated
 * project mutation, history entry and render. A rejected drop does not
 * replace the previous form draft or its selected markers. */
function commitSchematicConnection(from:string,to:string,focusForm=false):void {
 if(workspaceView!=='schematic'||isRunning)return;
 const message=app.querySelector<HTMLElement>('#schematic-connect-status');
 if(!message)return;
 const result=connectSchematicTerminals(project,from,to,uid(),activeWireColor,activeWireType);
 if(!result.ok){message.textContent=result.reason;return;}
 const before=copy();
 project=result.project;
 // N labels can be renumbered by the merge; never retain a stale net ID.
 schematicFocusNet='';schematicFocusPart='';
 commit(before);
 const editor=app.querySelector<HTMLDetailsElement>('.schematic-connect');
 if(editor)editor.open=true;
 syncSchematicTerminalPicker(app);
 const status=app.querySelector<HTMLElement>('#schematic-connect-status');
 if(status)status.textContent='已创建实际导线。可返回电路视图撤销或修改。';
 if(focusForm)app.querySelector<HTMLSelectElement>('#schematic-connect-from')?.focus({preventScroll:true});
}
function handleClick(e:CanvasClick){
 if(ignoredClick&&e.timeStamp<ignoredClick.until&&Math.hypot(e.clientX-ignoredClick.x,e.clientY-ignoredClick.y)<4){
   ignoredClick=null;return;
 }
 ignoredClick=null;
 const t=e.target as Element;
 if(workspaceView==='schematic'&&t.closest('.schematic-workspace .schematic-svg')){
   if(pickSchematicTerminal(app,t))return;
   const part=t.closest<SVGGElement>('.sch-component[data-schematic-part]');
   if(part){
     schematicFocusPart=part.getAttribute('data-schematic-part')??'';
     applySchematicPartFocus();
   }else{
     const net=t.closest<SVGGElement>('.sch-net[data-schematic-net]');
     if(net){schematicFocusNet=net.getAttribute('data-schematic-net')??'';applySchematicFocus();}
   }
   return;
 }
 if(notePlacement&&t.closest('#board')){
   const point=canvasPoint(e.clientX,e.clientY);
   if(point)placeNoteAt(point);
   return;
 }
 const clickedNote=t.closest<SVGElement>('.circuit-note[data-note]');
 if(clickedNote&&notesVisible){
   const id=clickedNote.getAttribute('data-note');
   if(id&&project.notes?.some(n=>n.id===id)){
     selectedNoteId=id;selection=null;selectedBend=null;wirePickCycle=null;
     selectedIds.clear();selectedWireIds.clear();
     showCode=false;showProjects=false;showExamples=false;
     render();
   }
   return;
 }
 if(t.closest('#board'))selectedNoteId=null;
 const pin=pinFromPointer(t,e.clientX,e.clientY);
 if(pin){wirePickCycle=null;connect(pin.endpoint);return}
 const part=t.closest<SVGGElement>('[data-part]');
 if(part){
   wirePickCycle=null;selectedWireIds.clear();connectionNotice='';selectedBend=null;
   const id=part.dataset.part!;
   if(e.shiftKey||e.ctrlKey||e.metaKey){
     selectedIds=new Set(selectedIds);
     if(selectedIds.has(id))selectedIds.delete(id);
     else selectedIds.add(id);
   }else if(!selectedIds.has(id))selectedIds=new Set([id]);
   selection=selectedIds.size===1?[...selectedIds][0]:null;
   showCode=false;showProjects=false;render();return;
 }
 const bend=t.closest<SVGElement>('[data-bend-index]');
 if(bend){
   wirePickCycle=null;
   const id=bend.getAttribute('data-wire')!,index=Number(bend.getAttribute('data-bend-index'));
   if(project.wires.find(w=>w.id===id)?.bends?.[index]){
     selection=id;selectedIds.clear();selectedWireIds=new Set([id]);selectedBend={id,index};render();
   }
   return;
 }
 if(t.closest('#board')){
   const candidates=wireCandidatesAt(e.clientX,e.clientY,t);
   if(candidates.length){
     const picked=pickWireCandidate(candidates,e.shiftKey?null:wirePickCycle,{
       x:e.clientX,y:e.clientY,at:e.timeStamp,altKey:e.altKey,detail:e.detail
     });
     wirePickCycle=e.shiftKey?null:picked.cycle;
     selectedBend=null;connectionNotice='';
     if(e.shiftKey){
       const ids=new Set(selectedWireIds);
       if(!ids.size&&selection&&project.wires.some(w=>w.id===selection))ids.add(selection);
       if(picked.id){
         if(ids.has(picked.id))ids.delete(picked.id);
         else ids.add(picked.id);
       }
       selectedWireIds=ids;selectedIds.clear();
       selection=ids.size===1?[...ids][0]:null;
       render();return;
     }
     const unchanged=selection===picked.id&&!selectedIds.size&&
       selectedWireIds.size===1&&selectedWireIds.has(picked.id!);
     selectedWireIds=picked.id?new Set([picked.id]):new Set();
     selectedIds.clear();selection=picked.id;
     if(!unchanged)render();
     return;
   }
 }
 wirePickCycle=null;
 const k=t.closest<HTMLElement>('[data-kind]');if(k){add(k.dataset.kind as Kind);return}
 const example=t.closest<HTMLElement>('[data-load-example]');
 if(example){
   if(workspace.slots.length>=MAX_PROJECTS){alert('本地工程已达到数量上限，请先导出并清理部分旧工程');return;}
   const exampleId=example.dataset.loadExample??'';
   const doc=createExample(exampleId);
   if(!doc)return;
   save();
   const id='example-'+uid();
   workspace=createProject(workspace,id,doc,Date.now());
   openWorkspace(id);
   simulationMode=exampleId.startsWith('rc-')?'rc':exampleId==='gpio-d13-led'||exampleId.startsWith('uno-')?'classic':'nonlinear';
   showCode=exampleId==='gpio-d13-led'||exampleId.startsWith('uno-');
   rcTimeIndex=0;rcTraceId='';rcWindowSeconds=0.5;rcConvergence=null;
   render();return;
 }
 const chosen=t.closest<HTMLElement>('[data-open-project]');
 if(chosen){
   const id=chosen.dataset.openProject!;
   if(id!==workspace.activeId){save();openWorkspace(id)}else{showProjects=false;render()}
   return;
 }
 const removed=t.closest<HTMLElement>('[data-delete-project]');
 if(removed){
   const id=removed.dataset.deleteProject!;
   if(workspace.slots.length>1&&window.confirm('确定删除此浏览器中的工程？删除后无法撤销，建议先导出 JSON。')){
     save();workspace=deleteProject(workspace,id);openWorkspace(workspace.activeId);
   }
   return;
 }
 const a=t.closest<HTMLElement>('[data-action]');if(!a)return;
 switch(a.dataset.action){
 case 'new':{
   if(workspace.slots.length>=MAX_PROJECTS){alert('本地最多保存 '+MAX_PROJECTS+' 个工程，请先导出并清理旧工程');break}
   save();const id='project-'+uid();
   workspace=createProject(workspace,id,blankProject(),Date.now());
   openWorkspace(id);break;
 }
 case 'duplicate':{
   if(workspace.slots.length>=MAX_PROJECTS){alert('本地工程数量已达到上限');break}
   save();const id='project-'+uid(),draft=copy();
   draft.name=(draft.name+' 副本').slice(0,120);
   workspace=createProject(workspace,id,draft,Date.now());
   openWorkspace(id);break;
 }
 case 'projects':workspaceView='circuit';showProjects=!showProjects;showExamples=false;showCode=false;render();break;
 case 'view-circuit':
 case 'view-schematic':
 case 'view-bom':activateWorkspaceView(a.dataset.action.slice(5) as WorkspaceView);break;
 case 'sample':showExamples=!showExamples;showProjects=false;showCode=false;selectedIds.clear();selectedWireIds.clear();selectedNoteId=null;notePlacement=false;selection=null;render();break;
 case 'undo':revert(undo,redo);break;case 'redo':revert(redo,undo);break;
 case 'note-add':armNotePlacement();break;
 case 'notes-visibility':toggleNotesVisibility();break;
 case 'select-all':selectAllParts();break;
 case 'grid':gridEnabled=!gridEnabled;localStorage.setItem('circuits-grid',gridEnabled?'on':'off');render();break;
 case 'wire-direction':flipDraftDirection();break;
 case 'auto-route-wires':{
   if(selectedIds.size){connectionNotice='请先取消元件选择，或选中需要整理的导线';render();break;}
   const ids=new Set(selectedWireIds);
   if(!ids.size&&selection&&project.wires.some(w=>w.id===selection))ids.add(selection);
   const updated=enableClearanceRouting(project,ids.size?ids:null);
   if(updated!==project){
     const before=copy();
     project=updated;connectionNotice='已为无手动折点的导线启用器件避让（可撤销）';
     commitVisualEdit(before);
   }else{
     connectionNotice='当前导线已启用自动避让，或包含需要保留的手动折点';
     render();
   }
   break;
 }
 case 'quick-wire-flip-direction':
  case 'wire-flip-direction':{
   const w=project.wires.find(w=>w.id===selection);
   if(w){
     const previous=copy();
     w.routing=w.routing==='horizontal'?'vertical':'horizontal';
     commit(previous);
   }
   break;
 }
 case 'wire-add-bend':{
   const w=project.wires.find(w=>w.id===selection),coords=w&&wirePoints(w,project.parts);
   if(w&&coords){const a=coords[0],b=coords[coords.length-1];addBend(w.id,{x:(a.x+b.x)/2,y:(a.y+b.y)/2})}
   break;
 }
 case 'wire-reset-bends':{
   const w=project.wires.find(w=>w.id===selection);
   if(w?.bends?.length){const b=copy();delete w.bends;selectedBend=null;commit(b)}
   break;
 }
 case 'schematic-apply-properties':applySchematicProperties();break;
 case 'schematic-layout-toggle':editSchematicLayout(false);break;
 case 'schematic-layout-move':editSchematicLayout(true);break;
 case 'schematic-bend-apply':applySchematicBend(false);break;
 case 'schematic-shared-move':applySharedSchematicApproach();break;
 case 'schematic-shared-row-move':applySharedSchematicHorizontalRow();break;
 case 'schematic-dual-move':applySharedSchematicDualJunction();break;
 case 'schematic-bend-reset':applySchematicBend(true);break;
 case 'schematic-approach-reset':applySchematicBend(false,false,true);break;
 case 'schematic-bend-via':applySchematicBend(false,true);break;
 case 'uno-switch-toggle':
 case 'quick-toggle-switch':
 case 'toggle-switch':{
   const live=a.dataset.action==='uno-switch-toggle';
   if(live&&(!unoSwitchPreviewActive||!showCode))break;
   const c=project.parts.find(p=>p.id===(live?a.dataset.switchId:selection));
   if(workspaceView==='circuit'&&c?.kind==='switch'){
     const next=changePartProperties(project,c.id,[{field:'switch-state',raw:String(!c.closed)}]);
     if(next&&next!==project){
       const before=copy();project=next;rcTimeIndex=0;commit(before,false,unoSwitchPreviewActive);
       if(live)app.querySelector<HTMLElement>('[data-action="uno-switch-toggle"][data-switch-id="'+c.id+'"]')?.focus();
     }
   }
   break;
 }
 case 'rotate':rotateSelectedParts();break
 case 'quick-wire-delete':
  case 'delete':deleteSelection();break
 case 'code':workspaceView='circuit';showCode=!showCode;showProjects=false;showExamples=false;render();break;
 case 'bom-open':{
   pointerInput.cancel();clearWireDraft();scopeOpen=false;notePlacement=false;workspaceView='circuit';
   bomOpen=true;render();
   app.querySelector<HTMLElement>('.bom-dialog [data-action="bom-close"]')?.focus();
   break;
 }
 case 'bom-close':bomOpen=false;render();app.querySelector<HTMLElement>('[data-action="bom-open"]')?.focus();break;
 case 'bom-export':if(bomOpen||workspaceView==='bom')download(bomCSV(createBom(project)),'circuits-bom.csv');break;
 case 'schematic-open':{
   pointerInput.cancel();clearWireDraft();scopeOpen=false;bomOpen=false;notePlacement=false;workspaceView='circuit';
   schematicOpen=true;schematicZoom=1;schematicFocusNet='';render();
   app.querySelector<HTMLElement>('.schematic-dialog [data-action="schematic-close"]')?.focus();
   break;
 }
 case 'schematic-connect-clear':clearSchematicTerminalPicker(app);break;
 case 'schematic-connect':{
   const from=app.querySelector<HTMLSelectElement>('#schematic-connect-from');
   const to=app.querySelector<HTMLSelectElement>('#schematic-connect-to');
   if(from&&to)commitSchematicConnection(from.value,to.value,true);
   break;
 }
 case 'schematic-wire-delete':
 case 'schematic-wire-reconnect':{
   if(workspaceView!=='schematic'||isRunning)break;
   const picker=app.querySelector<HTMLSelectElement>('#schematic-wire-id');
   const side=app.querySelector<HTMLSelectElement>('#schematic-wire-side');
   const target=app.querySelector<HTMLSelectElement>('#schematic-wire-target');
   const status=app.querySelector<HTMLElement>('#schematic-wire-status');
   if(!picker||!side||!target||!status||picker.disabled)break;
   const removing=a.dataset.action==='schematic-wire-delete';
   const direction=side.value;
   if(direction!=='from'&&direction!=='to')break;
   if(!removing&&(side.disabled||target.disabled))break;
   const result=removing?deleteSchematicWire(project,picker.value):
     reconnectSchematicWire(project,picker.value,direction,target.value);
   if(!result.ok){status.textContent=result.reason;return;}
   const before=copy();project=result.project;
   schematicFocusNet='';schematicFocusPart='';
   selection=null;selectedIds.clear();selectedWireIds.clear();selectedBend=null;selectedNoteId=null;
   commit(before);
   const editor=app.querySelector<HTMLDetailsElement>('.schematic-wire-editor');
   if(editor)editor.open=true;
   const message=app.querySelector<HTMLElement>('#schematic-wire-status');
   if(message)message.textContent=removing?'已删除所选实际导线。可在电路视图撤销。':'已重接实际导线端点。可在电路视图撤销。';
   app.querySelector<HTMLSelectElement>('#schematic-wire-id')?.focus({preventScroll:true});
   break;
 }
 case 'schematic-locate-part':locateSchematicPart();break;
 case 'schematic-locate-net':locateSchematicNet();break;
 case 'clear-net-inspection':circuitNetFocus=null;render();break;
 case 'schematic-zoom-in':
 case 'schematic-zoom-out':
 case 'schematic-zoom-reset':{
   if(!schematicOpen&&workspaceView!=='schematic')break;
   const action=a.dataset.action;
   const previous=app.querySelector<HTMLElement>('.schematic-scroll');
   const ratio=previous?.scrollLeft??0, top=previous?.scrollTop??0;
   const draft=snapshotSchematicTerminalPicker(app);
   const wireDraft=snapshotSchematicWireEditor(app);
   const propertyDraft=schematicPropertyControls().map(c=>[c.id,c.value] as const);
   const propertyPart=schematicFocusPart;
   schematicZoom=action==='schematic-zoom-reset'?1:
     Math.max(0.5,Math.min(2,Math.round((schematicZoom+(action==='schematic-zoom-in'?0.25:-0.25))*100)/100));
   render();
   restoreSchematicTerminalPicker(app,draft);
   restoreSchematicWireEditor(app,wireDraft);
   if(propertyPart===schematicFocusPart){
     for(const control of schematicPropertyControls()){
       const saved=propertyDraft.find(([id])=>id===control.id);
       if(saved&&!control.disabled)control.value=saved[1];
     }
   }
   syncSchematicWireEditor(app,project,app.querySelector<HTMLSelectElement>('#schematic-net-focus')?.value??'');
   const next=app.querySelector<HTMLElement>('.schematic-scroll');
   if(next){next.scrollLeft=ratio;next.scrollTop=top}
   app.querySelector<HTMLElement>('[data-action="'+action+'"]')?.focus();
   break;
 }
 case 'schematic-close':
   schematicOpen=false;render();app.querySelector<HTMLElement>('[data-action="schematic-open"]')?.focus();break;
 case 'schematic-export':{
   if(!schematicOpen&&workspaceView!=='schematic')break;
   const diagram=createSchematic(project);
   if(diagram.ok)download('<?xml version="1.0" encoding="UTF-8"?>\n'+schematicSvg(diagram),'circuits-schematic.svg');
   break;
 }
 case 'uno-preview-run':{
   resetUnoPreview();isRunning=false;
   const boards=project.parts.filter(p=>p.kind==='arduino').length;
   unoPreview=boards===1?compileUnoCircuitPreview(project):
     {ok:false,reason:'当前仅支持一块 Arduino Uno 的时序预览；请先保留恰好一块板卡'};
   unoSwitchPreviewActive=Boolean(unoPreview.ok&&(unoPreview.inputBranch||unoPreview.adcPwm));
   unoPreviewTimeMs=0;render();break;
 }
 case 'uno-preview-stop':resetUnoPreview();render();break;
 case 'uno-time-prev':case 'uno-time-next':
   if(unoPreview?.ok){
     unoPreviewTimeMs=stepUnoTimeline(unoPreview,unoPreviewTimeMs,a.dataset.action==='uno-time-next'?1:-1);
     refreshUnoPreview();
   }
   break;
 case 'uno-serial-export':{
   const snapshot=unoPreview?.ok?sampleUnoSerialWithInputs(electricalProject(),unoPreview,unoPreviewTimeMs,momentary.pressed):null;
   if(snapshot)download(serialText(snapshot)+'\n','circuits-serial-monitor.txt');
   break;
 }
 case 'cancel-wire':clearWireDraft();connectionNotice='已取消接线';render();break;
 case 'parts':selection=null;selectedIds.clear();selectedWireIds.clear();selectedNoteId=null;notePlacement=false;showCode=false;showProjects=false;showExamples=false;render();break;
 case 'run':connectionNotice='';if(!isRunning)resetUnoPreview();isRunning=!isRunning;if(!isRunning){runtimePotPositions.clear();rcConvergence=null;}render();break;
 case 'solver-mode':connectionNotice='';runtimePotPositions.clear();resampleMomentaryPreview();simulationMode=simulationMode==='classic'?'nonlinear':simulationMode==='nonlinear'?'rc':'classic';rcTimeIndex=0;rcTraceId='';scopeOpen=false;rcConvergence=null;render();break;
 case 'rc-accuracy':if(lastNetwork?.ok&&isRunning){rcConvergence=assessRcConvergence(project,{durationSeconds:rcWindowSeconds});render()}break;
 case 'scope-open':if(lastScopeCapture){workspaceView='circuit';scopeOpen=true;render();app.querySelector<HTMLElement>('.scope-dialog [data-action="scope-close"]')?.focus()}break;
 case 'scope-close':scopeOpen=false;render();app.querySelector<HTMLElement>('[data-action="scope-open"]')?.focus();break;
 case 'scope-export':if(lastScopeCapture&&scopeOpen)download(exportScopeCSV(lastScopeCapture),'circuits-rc-waveform.csv');break;
 case 'zoom-in':changeZoom(1.15);break;case 'zoom-out':changeZoom(1/1.15);break;case 'fit':fitView();break;
 case 'export':download(JSON.stringify(project,null,2),project.name+'.json');break;
 case 'download-code':download(project.code,'circuit.ino');break;
 case 'import':app.querySelector<HTMLInputElement>('#file')?.click();break}
}
app.addEventListener('click',handleClick);
app.addEventListener('toggle',e=>{
 const editor=e.target;
 if(editor instanceof HTMLDetailsElement&&editor.matches('.schematic-workspace .schematic-connect')){
   if(!editor.open)clearSchematicTerminalPicker(app);
   syncSchematicTerminalPicker(app);
 }
},true);
app.addEventListener('input',e=>{
 const t=e.target as HTMLInputElement;
 if(t.id==='note-text'&&selectedNoteId){
   // Live plain-text SVG preview; persist as ONE undoable change on blur.
   const group=Array.from(app.querySelectorAll<SVGGElement>('.circuit-note[data-note]'))
     .find(node=>node.getAttribute('data-note')===selectedNoteId);
   const label=group?.querySelector<SVGTextElement>('.circuit-note-text');
   if(label){
     const rows=notePreviewLines(t.value);
     const snippets=(rows.length?rows:['（空注释）']).map((line,index)=>{
       const tspan=document.createElementNS('http://www.w3.org/2000/svg','tspan');
       tspan.setAttribute('x','12');tspan.setAttribute('dy',index===0?'0':'18');
       tspan.textContent=line;return tspan;
     });
     label.replaceChildren(...snippets);
   }
   const title=group?.querySelector('title');
   if(title)title.textContent=t.value;
   if(group)group.setAttribute('aria-label','注释：'+(t.value.slice(0,70)||'空白'));
   return;
 }
 if(t.id==='uno-time'&&unoPreview?.ok){
   const ms=clampUnoTimelineTime(unoPreview,Number(t.value));
   if(ms!==null){
     unoPreviewTimeMs=ms;
     refreshUnoPreview();
   }
   return;
 }
 if(t.id==='scope-time'&&scopeOpen&&lastScopeCapture){
   rcTimeIndex=Math.max(0,Math.min(100,Math.round(Number(t.value)||0)));
   updateScopePanel(app,lastScopeCapture,scopeCapacitorId,rcTimeIndex);
   updateRcMeterReadouts();updateRcAmmeterReadouts();return;
 }
 if(t.id==='rc-network-time'&&lastNetwork?.ok){
   rcTimeIndex=Math.max(0,Math.min(100,Math.round(Number(t.value)||0)));
   const id=lastNetwork.capacitorIds.includes(rcTraceId)?rcTraceId:lastNetwork.capacitorIds[0];
   const sample=lastNetwork.samples[rcTimeIndex],item=sample.capacitors[id];
   const xy=networkPoint(item.voltageVolts,rcTimeIndex,networkBounds(lastNetwork,id));
   const marker=app.querySelector<SVGCircleElement>('#rc-network-marker');
   marker?.setAttribute('cx',xy.x.toFixed(2));marker?.setAttribute('cy',xy.y.toFixed(2));
   const write=(id:string,value:string)=>{
     const el=app.querySelector<HTMLElement>('#'+id);if(el)el.textContent=value;
   };
   const current=item.currentMilliAmps===null?'—':item.currentMilliAmps.toFixed(3)+' mA';
   write('rc-network-time-value',sample.timeSeconds.toFixed(3));
   write('rc-network-voltage',item.voltageVolts.toFixed(2)+' V');
   write('rc-network-current',current);
   updateRcMeterReadouts();updateRcAmmeterReadouts();
   if(selection&&sample.capacitors[selection]){
     const selected=sample.capacitors[selection];
     write('rc-network-inspector','多电容当前采样：'+selected.voltageVolts.toFixed(3)+' V · '+
       (selected.currentMilliAmps===null?'未估算':selected.currentMilliAmps.toFixed(3)+' mA'));
   }
   return;
 }
 if(t.id==='rc-time'&&lastTransient?.ok){
   rcTimeIndex=Math.max(0,Math.min(100,Number(t.value)||0));
   const sample=lastTransient.samples[rcTimeIndex],bounds=rcBounds(lastTransient.samples);
   const pos=rcScreen(sample,rcTimeIndex,bounds);
   const marker=app.querySelector<SVGCircleElement>('#rc-marker');
   marker?.setAttribute('cx',pos.x.toFixed(2));marker?.setAttribute('cy',pos.y.toFixed(2));
   const show=(id:string,value:string)=>{const label=app.querySelector<HTMLElement>('#'+id);if(label)label.textContent=value;};
   show('rc-time-value',sample.timeSeconds.toFixed(3));
   show('rc-voltage-value',sample.voltageVolts.toFixed(2)+' V');
   show('rc-current-value',sample.currentMilliAmps.toFixed(3)+' mA');
   updateRcMeterReadouts();updateRcAmmeterReadouts();
   return;
 }
 if(t.id==='search'){
   const start=t.selectionStart,end=t.selectionEnd;
   search=t.value;render();
   const input=app.querySelector<HTMLInputElement>('#search');
   input?.focus();
   if(input&&start!==null&&end!==null)input.setSelectionRange(start,end);
 }
 if(t.id==='code'){
   const hadPreview=Boolean(unoPreview);
   project.code=t.value;
   resetUnoPreview();
   // Rebuild only the scene: retiring a preview removes its live cap
   // targets and GPIO glow nodes, restoring the ordinary design artwork.
   // Keep the source textarea itself mounted (caret, focus and IME state).
   if(hadPreview)refreshScene();
   app.querySelector('#uno-preview')?.remove();
   // Defensive cleanup if a scene could not be refreshed.
   app.querySelectorAll<SVGCircleElement>('[data-gpio-glow]').forEach(el=>el.remove());
   const stop=app.querySelector<HTMLButtonElement>('[data-action="uno-preview-stop"]');
   if(stop)stop.disabled=true;
   syncUnoBoardReadouts([]);
   app.querySelectorAll<SVGCircleElement>('[data-uno-d13-led]').forEach(el=>el.setAttribute('fill','#667f8b'));
   save();
 }});
app.addEventListener('change',async e=>{
 const t=e.target as HTMLInputElement;
 if(t.id==='uno-time-exact'&&unoPreview?.ok){
   const ms=t.value.trim()?clampUnoTimelineTime(unoPreview,Number(t.value)):null;
   if(ms!==null)unoPreviewTimeMs=ms;
   refreshUnoPreview();return;
 }
 if(t.closest('#schematic-properties'))return; // Explicit apply, no blur-time mutation.
 const quickField=t.dataset.quickField;
 if(quickField){
   if(!['value','value-unit','rc-initial','led-color','wire-color','wire-type','part-name'].includes(quickField))return;
   const original=app.querySelector<HTMLInputElement|HTMLSelectElement>('#'+quickField);
   if(!original)return;
   original.value=t.value;
   original.dispatchEvent(new Event('change',{bubbles:true}));
   app.querySelector<HTMLElement>('[data-quick-field="'+quickField+'"]')?.focus();
   return;
 }
 if(['schematic-wire-id','schematic-wire-side','schematic-wire-target'].includes(t.id)&&workspaceView==='schematic'){
   const status=app.querySelector<HTMLElement>('#schematic-wire-status');
   if(status)status.textContent='';
   syncSchematicWireEditor(app,project,app.querySelector<HTMLSelectElement>('#schematic-net-focus')?.value??'');
   return;
 }
 if((t.id==='schematic-connect-from'||t.id==='schematic-connect-to')&&workspaceView==='schematic'){
   syncSchematicTerminalPicker(app);return;
 }
 if(t.id==='schematic-part-focus'&&workspaceView==='schematic'){
   schematicFocusPart=t.value;applySchematicPartFocus(true);return;
 }
 if(t.id==='schematic-net-focus'&&(schematicOpen||workspaceView==='schematic')){
   schematicFocusNet=t.value;
   applySchematicFocus();
   return;
 }
 if(t.id==='component-category'){
   if(!isComponentCategory(t.value))return;
   componentCategory=t.value;
   try{localStorage.setItem('circuits-component-category',componentCategory)}catch{}
   search='';showExamples=false;showProjects=false;
   render();app.querySelector<HTMLSelectElement>('#component-category')?.focus();
   return;
 }
 if(t.id==='note-text'&&selectedNoteId){
   const updated=editCircuitNote(project,selectedNoteId,t.value);
   if(updated&&updated!==project){
     const before=copy();project=updated;commitVisualEdit(before,false);
   }
   return;
 }
 if(t.id==='scope-channel'&&scopeOpen&&lastScopeCapture){
   if(lastScopeCapture.capacitorIds.includes(t.value)){
     scopeCapacitorId=t.value;render();
     app.querySelector<HTMLSelectElement>('#scope-channel')?.focus();
   }
   return;
 }
 if(t.id==='rc-trace'&&lastNetwork?.ok){
   if(lastNetwork.capacitorIds.includes(t.value)){rcTraceId=t.value;render()}
   return;
 }
 if(t.id==='rc-window'){
   const selected=Number(t.value);
   if([0.1,0.5,1,5,10].includes(selected)){rcWindowSeconds=selected;rcTimeIndex=0;rcConvergence=null;render()}
   return;
 }
 if(t.id==='wire-palette'){if(WIRE_COLOR_PRESETS.some(x=>x.value===t.value))chooseWireColor(t.value);return;}
 if(t.id==='wire-type'){if(isWireType(t.value))chooseWireType(t.value);return;}
 if(['led-color','part-name','value','value-unit','switch-contact','rc-initial','pot-position'].includes(t.id)){
   if(workspaceView!=='circuit')return;
   const part=project.parts.find(p=>p.id===selection);
   if(!part)return;
   const field=t.id==='value-unit'?'value':t.id as PartPropertyChange['field'];
   const raw=t.id==='value-unit'?(app.querySelector<HTMLInputElement>('#value')?.value??''):t.value;
   const unit=app.querySelector<HTMLSelectElement>('#value-unit')?.value;
   const next=changePartProperties(project,part.id,[{field,raw,unit}]);
   if(next===null){render();return;}
   if(next!==project){
     const before=copy();project=next;
     if(field==='part-name'||field==='led-color')commitVisualEdit(before);
     else {if(part.kind==='capacitor'||part.kind==='switch')rcTimeIndex=0;commit(before);}
   }
   return;
 }
 if(t.id==='name'){project.name=t.value.trim().slice(0,120)||'未命名电路';save();render()}
 if(t.id==='wire-color'){const w=project.wires.find(w=>w.id===selection);if(w&&/^#[0-9a-f]{6}$/i.test(t.value)){chooseWireColor(t.value)}}
 if(t.id==='file'&&t.files?.[0]){try{const p=JSON.parse(await t.files[0].text());if(!validProject(p))throw Error();pointerInput.cancel();const b=copy();project=reconcileInsertions({...p,schemaVersion:2});selection=null;selectedIds.clear();selectedWireIds.clear();selectedNoteId=null;notePlacement=false;notesVisible=true;rcTimeIndex=0;scopeOpen=false;scopeCapacitorId='';commit(b)}catch{alert('JSON 工程文件格式不正确')}}});
app.addEventListener('dragstart',e=>{const p=(e.target as Element).closest<HTMLElement>('[data-kind]');if(p)e.dataTransfer?.setData('text/circuit-kind',p.dataset.kind!)});
app.addEventListener('dragover',e=>{if((e.target as Element).closest('.canvas'))e.preventDefault()});
app.addEventListener('drop',e=>{const svg=app.querySelector<SVGSVGElement>('#board');const kind=e.dataTransfer?.getData('text/circuit-kind') as Kind;if(!svg||!parts.includes(kind)||!(e.target as Element).closest('.canvas'))return;e.preventDefault();const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const m=svg.getScreenCTM();if(!m)return;const p=pt.matrixTransform(m.inverse());add(kind,(p.x-panX)/zoom-size[kind][0]/2,(p.y-panY)/zoom-size[kind][1]/2)});
app.addEventListener('dblclick',e=>{
 const target=e.target as Element;
 const bend=target.closest('.schematic-workspace .schematic-svg[data-layout-draggable] .sch-bend-handle[data-bend-kind="stored"]');
 if(bend&&workspaceView==='schematic'&&!isRunning&&!unoPreview?.ok&&!pointerInput.busy){
   e.preventDefault();
   const id=bend.getAttribute('data-bend-part')??'',pin=bend.getAttribute('data-bend-pin')??'';
   const diagram=createSchematic(project);
   if(!diagram.ok||!diagram.manualLayout)return;
   const index=Number(bend.getAttribute('data-schematic-bend-index')??'-1');
   const next=editSchematicBendAt(project,diagram,id,pin,index,null);
   if(!next){
     const status=app.querySelector<HTMLElement>('#schematic-layout-status');
     if(status)status.textContent='删除后无法安全布线，未修改工程。';
     return;
   }
   if(next===project)return;
   const scroll=app.querySelector<HTMLElement>('.schematic-scroll');
   const left=scroll?.scrollLeft??0,top=scroll?.scrollTop??0;
   schematicFocusPart=id;
   const before=copy();project=next;commitVisualEdit(before);
   const current=app.querySelector<HTMLElement>('.schematic-scroll');
   if(current){current.scrollLeft=left;current.scrollTop=top;}
   const picker=app.querySelector<HTMLSelectElement>('#schematic-bend-pin');
   if(picker)picker.value=pin;
   const status=app.querySelector<HTMLElement>('#schematic-layout-status');
   if(status)status.textContent='已删除折点，可在电路视图撤销。';
   return;
 }
 if(target.closest('.circuit-note[data-note]')){
   app.querySelector<HTMLTextAreaElement>('#note-text')?.focus();
   return;
 }
 if(target.closest('[data-bend-index]'))return;
 if(!target.closest('#board'))return;
 const candidates=wireCandidatesAt(e.clientX,e.clientY,target);
 const onBridge=target.closest<SVGPathElement>('.wire[data-crossovers]');
 const preferPainted=onBridge&&Number(onBridge.getAttribute('data-crossovers'))>0&&candidates[0]?.id===onBridge.getAttribute('data-wire');
 const nearSelected=preferPainted?undefined:candidates.find(c=>c.id===selection&&c.distancePx<=candidates[0].distancePx+3);
 const id=nearSelected?.id??candidates[0]?.id;
 const point=canvasPoint(e.clientX,e.clientY);
 if(id&&point){e.preventDefault();addBend(id,point)}
});
app.addEventListener('wheel',e=>{
 if(workspaceView!=='circuit'||!(e.target as Element).closest('.canvas')||e.deltaY===0||scopeOpen||bomOpen||schematicOpen)return;
 pointerInput.cancel();
 e.preventDefault();
 const svg=app.querySelector<SVGSVGElement>('#board'),matrix=svg?.getScreenCTM();
 if(!svg||!matrix)return;
 const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;
 const anchor=pt.matrixTransform(matrix.inverse());
 const view=zoomAt({zoom,panX,panY},{x:anchor.x,y:anchor.y},zoom*(e.deltaY<0?1.12:1/1.12));
 zoom=view.zoom;panX=view.panX;panY=view.panY;renderCamera();
},{passive:false});
function handlePointerDown(e:CanvasPointer){
 ignoredClick=null;
 // Terminal drags are application-owned; do not start native SVG text selection/dragging.
 if(schematicTerminalDrag.begin(e)){e.preventDefault();return;}
 if(schematicBendDrag.begin(e)){e.preventDefault();return;}
 if(schematicComponentDrag.begin(e)){e.preventDefault();return;}
 const svg=app.querySelector<SVGSVGElement>('#board'),target=e.target as Element;
 // Pointer gestures must start inside the SVG, never on toolbar or inspector controls.
 if(!target.closest('#board'))return;
 if(e.button===1||(e.button===0&&spaceHeld)){
   panDrag={x:e.clientX,y:e.clientY,panX,panY};
   e.preventDefault();return;
 }
 if(e.button!==0)return;
 if(notePlacement)return; // only a completed click places a note; drag cannot create one
 const noteTarget=target.closest<SVGElement>('.circuit-note[data-note]');
 if(noteTarget&&notesVisible){
   const id=noteTarget.getAttribute('data-note')??'';
   if(project.notes?.some(n=>n.id===id)){
     noteDrag={id,clientX:e.clientX,clientY:e.clientY,before:copy(),changed:false};
     selectedNoteId=id;selection=null;selectedBend=null;
     selectedIds.clear();selectedWireIds.clear();
     showCode=false;showProjects=false;showExamples=false;
     render();return;
   }
 }
 const terminalHandle=target.closest<SVGElement>('[data-wire-end]');
 if(terminalHandle){
   const id=terminalHandle.getAttribute('data-wire')!,side=terminalHandle.getAttribute('data-wire-end');
   if((side==='from'||side==='to')&&project.wires.some(w=>w.id===id)){
     const point=canvasPoint(e.clientX,e.clientY);
     if(point){endpointDrag={id,side,preview:point};return}
   }
 }
 const handle=target.closest<SVGElement>('[data-bend-index]');
 if(handle){
   const w=project.wires.find(x=>x.id===handle.getAttribute('data-wire')),index=Number(handle.getAttribute('data-bend-index'));
   if(w?.bends?.[index]){
   selection=w.id;selectedWireIds=new Set([w.id]);selectedBend={id:w.id,index};
   bendDrag={id:w.id,index,before:copy(),guides:waypointGuides(w.id,index),snap:null};return;
 }
 }
 const startPin=pinFromPointer(target,e.clientX,e.clientY);
 if(startPin){
   wireDrag={from:wiring?{...wiring}:startPin.endpoint,clientX:e.clientX,clientY:e.clientY,
     pointerId:e.pointerId,active:false};
   return;
 }
 if(!svg)return;
 const component=target.closest<SVGGElement>('[data-part]');
 if(!component){
   const candidates=!wiring?wireCandidatesAt(e.clientX,e.clientY,target):[];
   if(candidates.length){
     const at=canvasPoint(e.clientX,e.clientY);
     const onBridge=target.closest<SVGPathElement>('.wire[data-crossovers]');
     const preferred=onBridge&&Number(onBridge.getAttribute('data-crossovers'))>0?undefined:
       candidates.find(c=>c.id===selection&&c.distancePx<=candidates[0].distancePx+3);
     const wire=project.wires.find(w=>w.id===(preferred?.id??candidates[0].id));
     if(at&&wire){
       const leg=nearestOrthogonalSegment(wire,project.parts,at,project.wires);
       segmentDrag={id:wire.id,start:at,
         screenX:e.clientX,screenY:e.clientY,pointerId:e.pointerId,
         before:copy(),active:false,index:-1,routeIndex:leg?.index??null,changed:false};
     }
     return;
   }
   const at=canvasPoint(e.clientX,e.clientY);
   if(!at)return;
   if(wiring||e.shiftKey){
     marquee={start:at,end:at,screenX:e.clientX,screenY:e.clientY,active:false,additive:e.shiftKey};
   }else{
     panDrag={x:e.clientX,y:e.clientY,panX,panY};
   }
   return;
 }
 if(target.closest('[data-pin]')||e.shiftKey||e.ctrlKey||e.metaKey)return;
 const id=component.dataset.part!;
 if(!project.parts.some(p=>p.id===id))return;
 if(!selectedIds.has(id))selectedIds=new Set([id]);
 selectedNoteId=null;selectedWireIds.clear();
 const ids=[...selectedIds];
 selection=ids.length===1?id:null;
 drag={ids,x:e.clientX,y:e.clientY,before:copy()};
 render();
}
function handlePointerMove(e:CanvasPointer){
 if(schematicTerminalDrag.move(e)||schematicBendDrag.move(e)||schematicComponentDrag.move(e))return;
 const pointerTarget=e.target as Element;
 if(pointerTarget.closest?.('#board')){
   updatePinHover(pointerTarget,e.clientX,e.clientY);
   if(!segmentDrag&&!wireDrag&&!wiring&&!drag&&!panDrag){
     const stroke=pointerTarget.closest<SVGElement>('.wire,.wire-hit');
     if(stroke){
       const wire=project.wires.find(w=>w.id===stroke.getAttribute('data-wire'));
       const point=canvasPoint(e.clientX,e.clientY);
       const leg=wire&&point?nearestOrthogonalSegment(wire,project.parts,point,project.wires):null;
       stroke.style.cursor=leg?.axis==='horizontal'?'ns-resize':
         leg?.axis==='vertical'?'ew-resize':'grab';
     }
   }
 }else app.querySelector('#pin-hover')?.setAttribute('opacity','0');
 if(noteDrag){
   if(!e.dragged)return;
   const d=noteDrag,pixelsToWorld=wireRadius(1);
   const moved=moveCircuitNote(d.before,d.id,{
     x:(e.clientX-d.clientX)*pixelsToWorld,
     y:(e.clientY-d.clientY)*pixelsToWorld
   });
   if(moved){
     project=moved;d.changed=moved!==d.before;
     refreshScene();
   }
   return;
 }
 if(panDrag){
   if(!e.dragged)return;
   const svg=app.querySelector<SVGSVGElement>('#board'),matrix=svg?.getScreenCTM();
   if(!matrix)return;
   const scale=Math.hypot(matrix.a,matrix.b);
   if(scale<=0)return;
   const view=panBy({zoom,panX:panDrag.panX,panY:panDrag.panY},{
     x:(e.clientX-panDrag.x)/scale,y:(e.clientY-panDrag.y)/scale
   });
   panX=view.panX;panY=view.panY;
   app.querySelector<SVGGElement>('#scene')?.setAttribute('transform','translate('+panX+' '+panY+') scale('+zoom+')');
   syncWireViewport();
   return;
 }
 if(wireDrag&&e.pointerId===wireDrag.pointerId){
   if(!wireDrag.active&&e.dragged){
     wireDrag.active=true;
     if(!wiring){wiring={...wireDrag.from};wiringBends=[];}
     selectedIds.clear();selectedWireIds.clear();selection=null;connectionNotice='';
     render();
   }
   if(wireDrag.active&&pointerTarget.closest('#board')){
     const point=canvasPoint(e.clientX,e.clientY);
     if(point)updateWireCursor(point);
   }
   return;
 }
 if(segmentDrag&&e.pointerId===segmentDrag.pointerId){
   const gesture=segmentDrag,point=canvasPoint(e.clientX,e.clientY);
   if(!point)return;
   if(!gesture.active&&e.dragged){
     gesture.active=true;selection=gesture.id;selectedIds.clear();selectedWireIds=new Set([gesture.id]);
   }
   if(gesture.active){
     if(gesture.routeIndex!==null){
       // Rebuild from pointer-down rather than accumulated rounded positions.
       const moved=slideOrthogonalSegment(gesture.before,gesture.id,gesture.routeIndex,
         {x:point.x-gesture.start.x,y:point.y-gesture.start.y},gridEnabled?10:null);
       if(moved){
         project=moved.project;gesture.index=moved.bendIndex;gesture.changed=true;
         selectedBend={id:gesture.id,index:moved.bendIndex};refreshScene();
       }else if(gesture.changed){
         project=gesture.before;gesture.changed=false;selectedBend=null;refreshScene();
       }
     }else{
       // Untagged legacy diagonal wires retain free-form waypoint editing.
       const added=insertWireWaypoint(gesture.before,gesture.id,gesture.start,gridEnabled?10:null);
       const moved=added&&moveWireWaypoint(added.project,gesture.id,added.index,point,gridEnabled?10:null);
       if(added&&moved){
         const a=added.project.wires.find(w=>w.id===gesture.id)?.bends?.[added.index];
         const b=moved.wires.find(w=>w.id===gesture.id)?.bends?.[added.index];
         if(a&&b&&(a.x!==b.x||a.y!==b.y)){
           project=moved;gesture.index=added.index;gesture.changed=true;
           selectedBend={id:gesture.id,index:added.index};refreshScene();
         }else if(gesture.changed){
           project=gesture.before;gesture.changed=false;selectedBend=null;refreshScene();
         }
       }
     }
   }
   return;
 }
 if(endpointDrag){
   const point=canvasPoint(e.clientX,e.clientY);
   if(point){
     const hit=nearestTerminal(project,point,wireRadius());
     endpointDrag.preview=hit?.point??point;
     refreshScene();
   }
   return;
 }
 if(bendDrag){
   if(!e.dragged)return;
   const point=canvasPoint(e.clientX,e.clientY);
   const result=point&&snapWireWaypoint(point,bendDrag.snap,{
     pixelsPerWorldUnit:1/wireRadius(1),
     guides:bendDrag.guides,gridPitch:gridEnabled?10:null
   });
   if(result)bendDrag.snap=result.memory;
   const moved=result&&moveWireWaypoint(bendDrag.before,bendDrag.id,bendDrag.index,result.point,null);
   if(moved){project=moved;refreshScene();}
   return;
 }
 if(marquee){
   const point=canvasPoint(e.clientX,e.clientY);
   if(point){
     marquee.end=point;
     marquee.active=marquee.active||e.dragged;
     if(marquee.active)refreshScene();
   }
   return;
 }
 if(wiring){
   // Toolbar/inspector hover must not pull an active wire outside the canvas.
   if((e.target as Element).closest?.('#board')){
     const point=canvasPoint(e.clientX,e.clientY);
     if(point)updateWireCursor(point);
   }
   return;
 }
 if(!drag||!e.dragged)return;
 const svg=app.querySelector<SVGSVGElement>('#board'),matrix=svg?.getScreenCTM();
 if(!matrix)return;
 const scale=Math.hypot(matrix.a,matrix.b)*zoom;
 if(scale<=0)return;
 project=translateComponents(drag.before,drag.ids,{x:(e.clientX-drag.x)/scale,y:(e.clientY-drag.y)/scale},gridEnabled?10:null);
 refreshScene();
}
function handlePointerUp(e:CanvasPointer){
 if(schematicTerminalDrag.end(e)||schematicBendDrag.end(e)||schematicComponentDrag.end(e))return;
 if(noteDrag){
   const d=noteDrag;noteDrag=null;
   ignoredClick={x:e.clientX,y:e.clientY,until:e.timeStamp+200};
   if(d.changed)commitVisualEdit(d.before);else render();
   return;
 }
 if(panDrag){
   const gesture=panDrag;panDrag=null;
   // A tap on empty canvas clears selection, whereas a real pan keeps it.
   if(e.button===0&&!spaceHeld&&!e.dragged){
     selectedIds.clear();selectedWireIds.clear();selectedNoteId=null;selection=null;selectedBend=null;connectionNotice='';
   }
   ignoredClick={x:e.clientX,y:e.clientY,until:e.timeStamp+200};
   render();return;
 }
 if(wireDrag&&e.pointerId===wireDrag.pointerId){
   const started=wireDrag;wireDrag=null;
   if(!started.active)return; // ordinary short click: handled by the click listener
   const from=wiring??started.from,bends=[...wiringBends];
   const point=canvasPoint(e.clientX,e.clientY);
   const explicit=e.target instanceof Element?pinFromPointer(e.target,e.clientX,e.clientY):null;
   const hit=(e.target as Element).closest('#board')?
     (explicit??(point&&nearestTerminal(project,point,wireRadius()))):null;
   ignoredClick={x:e.clientX,y:e.clientY,until:e.timeStamp+250};
   if(hit)finishConnection(from,hit.endpoint,bends);
   else if((e.target as Element).closest('#board')&&point){
     // Tinkercad-style unfinished route: lifting on the canvas does not
     // discard a wire. The next blank click adds a waypoint; a target pin
     // click finishes it. A release outside the canvas still cancels safely.
     wiring={...from};
     wiringCursor=point;wiringHover=null;
     connectionNotice='接线未完成：点击空白添加转角，点击目标引脚完成；Esc 取消';
     render();
   }else{
     clearWireDraft();connectionNotice='已取消画布外的接线操作';render();
   }
   return;
 }
 if(segmentDrag&&e.pointerId===segmentDrag.pointerId){
   const gesture=segmentDrag;segmentDrag=null;
   if(!gesture.active)return;
   ignoredClick={x:e.clientX,y:e.clientY,until:e.timeStamp+250};
   if(gesture.changed){
     connectionNotice='已调整走线；电气引脚连接保持不变';
     commit(gesture.before);
   }else{
     project=gesture.before;selectedBend=null;render();
   }
   return;
 }
 if(endpointDrag){
   const current=endpointDrag;endpointDrag=null;
   ignoredClick={x:e.clientX,y:e.clientY,until:e.timeStamp+200};
   const point=canvasPoint(e.clientX,e.clientY);
   const direct=e.target instanceof Element?pinFromPointer(e.target,e.clientX,e.clientY):null;
   const target=(e.target as Element).closest('#board')?
     (direct??(point&&nearestTerminal(project,point,wireRadius()))):null;
   const result=target&&reconnectEndpoint(project,current.id,current.side,target.endpoint);
   if(result&&result!==project){
     const before=copy();project=result;connectionNotice='';commit(before);
   }else{
     if(target&&!result)connectionNotice='目标引脚无效或连接已存在';
     render();
   }
   return;
 }
 if(bendDrag){
   const d=bendDrag;bendDrag=null;
   const before=d.before.wires.find(w=>w.id===d.id)?.bends?.[d.index];
   const after=project.wires.find(w=>w.id===d.id)?.bends?.[d.index];
   if(before&&after&&(before.x!==after.x||before.y!==after.y))commit(d.before);
   else render();
   return;
 }
 if(marquee){
   const box=marquee;marquee=null;
   // In wire mode a blank gesture places a waypoint, never a marquee selection.
   if(wiring){
     if(!(e.target as Element).closest('#board')){render();return;}
     const point=canvasPoint(e.clientX,e.clientY);
     if(point&&wiringBends.length<32){
       const bend={x:gridEnabled?snap(point.x):point.x,y:gridEnabled?snap(point.y):point.y};
       const previous=wiringBends.at(-1)??pinWorld(wiring,project.parts);
       if(!previous||previous.x!==bend.x||previous.y!==bend.y)wiringBends.push(bend);
       wiringCursor=bend;wiringHover=null;
       ignoredClick={x:e.clientX,y:e.clientY,until:e.timeStamp+250};
     }else connectionNotice='一根导线最多包含 32 个途径点';
   }else if(box.active){
     const ids=componentsWithinRect(project,box.start,box.end);
     selectedIds=box.additive?new Set([...selectedIds,...ids]):new Set(ids);
     selection=selectedIds.size===1?[...selectedIds][0]:null;
     selectedWireIds.clear();
     ignoredClick={x:e.clientX,y:e.clientY,until:e.timeStamp+200};
   }else if(!box.additive){selectedIds.clear();selectedWireIds.clear();selection=null}
   render();return;
 }
 if(!drag)return;
 const d=drag;drag=null;
 const moved=d.ids.some(id=>{
   const before=d.before.parts.find(p=>p.id===id),after=project.parts.find(p=>p.id===id);
   return before&&after&&(before.x!==after.x||before.y!==after.y);
 });
 if(moved){
   project=d.ids.length===1?snapPartToBreadboard(project,d.ids[0]):reconcileInsertions(project);
   commit(d.before);
 }else render();
}
window.addEventListener('keydown',e=>{
 if(pointerInput.busy){
   if(e.key==='Escape'){e.preventDefault();pointerInput.cancel();}
   return;
 }
 const t=e.target as HTMLElement;
 if(scopeOpen){
   if(e.key==='Escape'){
     e.preventDefault();scopeOpen=false;render();
     app.querySelector<HTMLElement>('[data-action="scope-open"]')?.focus();return;
   }
   if(e.key==='Tab'){
     const controls=Array.from(app.querySelectorAll<HTMLElement>('.scope-dialog button:not([disabled]),.scope-dialog select,.scope-dialog input'));
     const first=controls[0],last=controls[controls.length-1];
     if(first&&last&&e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
     else if(first&&last&&!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
   }
   return;
 }
 if(bomOpen){
   if(e.key==='Escape'){
     e.preventDefault();bomOpen=false;render();
     app.querySelector<HTMLElement>('[data-action="bom-open"]')?.focus();
   }else if(e.key==='Tab'){
     const controls=Array.from(app.querySelectorAll<HTMLElement>('.bom-dialog button:not([disabled])'));
     const first=controls[0],last=controls.at(-1);
     if(first&&last&&e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
     else if(first&&last&&!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
   }
   return; // A read-only BOM must not trigger global pan, delete or undo.
 }
 if(schematicOpen){
   if(e.key==='Escape'){
     e.preventDefault();schematicOpen=false;render();
     app.querySelector<HTMLElement>('[data-action="schematic-open"]')?.focus();
   }else if(e.key==='Tab'){
     const controls=Array.from(app.querySelectorAll<HTMLElement>('.schematic-dialog button:not([disabled]),.schematic-dialog select'));
     const first=controls[0],last=controls.at(-1);
     if(first&&last&&e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
     else if(first&&last&&!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
   }
   return; // A schematic is a projection, never an editable canvas gesture.
 }
 const tab=t.closest<HTMLElement>('.workspace-tabs [role="tab"]');
 if(tab&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
   e.preventDefault();
   const views:WorkspaceView[]=['circuit','schematic','bom'];
   const index=views.indexOf(workspaceView);
   const next=e.key==='Home'?0:e.key==='End'?2:
     (index+(e.key==='ArrowRight'?1:2))%3;
   activateWorkspaceView(views[next]);return;
 }
 if(workspaceView!=='circuit'){
   if(e.key==='Escape'){e.preventDefault();activateWorkspaceView('circuit');}
   return;
 }
 if(['INPUT','TEXTAREA','SELECT'].includes(t.tagName))return;
 const command=e.ctrlKey||e.metaKey;
 // Original Circuits guide: Command +/- zooms the workspace. Ctrl is the
 // cross-platform equivalent; native text fields retain their shortcuts.
 if(command&&!e.altKey&&['+','=','Add'].includes(e.key)){
   e.preventDefault();changeZoom(1.15);return;
 }
 if(command&&!e.altKey&&['-','_','Subtract'].includes(e.key)){
   e.preventDefault();changeZoom(1/1.15);return;
 }
 if(!command&&!e.altKey&&e.key.toLowerCase()==='n'){
   e.preventDefault();
   if(e.shiftKey)toggleNotesVisibility();else armNotePlacement();
   return;
 }
 if(!command&&!e.altKey&&!wiring&&e.key.toLowerCase()==='f'){
   e.preventDefault();fitView();return;
 }
 // Tinkercad's R rotates components. The routing direction uses its labeled button.
 if(!command&&!e.altKey&&!wiring&&e.key.toLowerCase()==='r'&&selectedIds.size){
   e.preventDefault();rotateSelectedParts();return;
 }
 if(!command&&!e.altKey&&e.shiftKey&&/^Digit[1-4]$/.test(e.code)){
   const type=wireTypeForDigit(e.code.slice(-1));
   if(type){e.preventDefault();chooseWireType(type);return;}
 }
 if(!command&&!e.altKey&&/^[0-9]$/.test(e.key)&&(wiring||selectedWireIds.size>0||project.wires.some(w=>w.id===selection))){
   const color=wireColorForDigit(e.key);
   if(color){e.preventDefault();chooseWireColor(color);return;}
 }
 const focusedNote=t.closest<SVGElement>('.circuit-note[data-note]');
 if(focusedNote&&(e.key==='Enter'||e.key===' ')){
   const id=focusedNote.getAttribute('data-note');
   if(id&&project.notes?.some(n=>n.id===id)){
     e.preventDefault();
     selectedNoteId=id;selection=null;selectedIds.clear();selectedWireIds.clear();
     render();app.querySelector<HTMLTextAreaElement>('#note-text')?.focus();return;
   }
 }
 const focusedPart=t.closest<SVGElement>('.item[data-part]');
 if(focusedPart&&(e.key==='Enter'||e.key===' ')){
   e.preventDefault();selectedNoteId=null;
   const id=focusedPart.getAttribute('data-part')!;
   if(e.shiftKey){
     selectedIds=new Set(selectedIds);
     if(selectedIds.has(id))selectedIds.delete(id);else selectedIds.add(id);
   }else selectedIds=new Set([id]);
   selection=selectedIds.size===1?[...selectedIds][0]:null;
   showCode=false;showProjects=false;render();return;
 }
 if(e.key===' '&&!t.closest('button')){
   e.preventDefault();spaceHeld=true;
   app.querySelector('.canvas')?.classList.add('pan-mode');
   return;
 }
 if(command&&e.key.toLowerCase()==='a'){
   e.preventDefault();selectAllParts();
 }else if(command&&e.key.toLowerCase()==='z'){
   e.preventDefault();revert(e.shiftKey?redo:undo,e.shiftKey?undo:redo);
 }else if(!command&&selectedNoteId&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();
   const step=e.altKey?1:gridEnabled?10:5;
   const delta={x:e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0,
                y:e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0};
   const moved=moveCircuitNote(project,selectedNoteId,delta);
   if(moved&&moved!==project){const before=copy();project=moved;commitVisualEdit(before);}
 }else if(!command&&selectedIds.size&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();
   const step=e.altKey?1:gridEnabled?10:5;
   const delta={x:e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0,
                y:e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0};
   const updated=profileEditorPhase('model-translation',()=>translateComponents(project,[...selectedIds],delta,null));
   if(updated!==project){
     const before=copy();
     project=updated;commit(before,true);
   }
 }else if(e.key==='Escape'){
   cancelCanvasGesture();
   circuitNetFocus=null;
   selectedIds.clear();selectedWireIds.clear();selectedNoteId=null;notePlacement=false;selection=null;connectionNotice='';render();
 }else if(e.key==='Delete'||e.key==='Backspace'){
   e.preventDefault();deleteSelection();
 }
});
window.addEventListener('keyup',e=>{
 if(e.key===' '){spaceHeld=false;app.querySelector('.canvas')?.classList.remove('pan-mode')}
});
function cancelCanvasGesture(){
 schematicTerminalDrag.cancel();
 schematicComponentDrag.cancel();
 schematicBendDrag.cancel();
 // Do not replace a native file input or an unfinished text edit on idle blur.
 if(!drag&&!noteDrag&&!notePlacement&&!bendDrag&&!segmentDrag&&!endpointDrag&&!marquee&&!panDrag&&!wireDrag&&!wiring&&!spaceHeld)return;
 // Roll back every preview, not just whole-wire segment edits. No save/commit.
 const before=drag?.before??noteDrag?.before??bendDrag?.before??segmentDrag?.before;
 if(before)project=before;
 if(panDrag){panX=panDrag.panX;panY=panDrag.panY;}
 drag=null;noteDrag=null;notePlacement=false;bendDrag=null;segmentDrag=null;endpointDrag=null;marquee=null;panDrag=null;
 selectedBend=null;spaceHeld=false;clearWireDraft();connectionNotice='';
 render();
}
const momentary=bindUnoMomentaryButtons(app,{
 canStart:(id,surface)=>momentaryCanvasEnabled()&&(surface==='canvas'||showCode)&&
   !pointerInput.busy&&wiredMomentaryButtons().some(p=>p.id===id),
 change:(focusId,surface)=>{
   const top=app.querySelector<HTMLElement>('.inspector')?.scrollTop??0;
   resampleMomentaryPreview();render(true);
   const inspector=app.querySelector<HTMLElement>('.inspector');
   if(inspector)inspector.scrollTop=top;
   if(focusId){
     const controls=Array.from(app.querySelectorAll<SVGElement|HTMLButtonElement>('[data-uno-momentary]'));
     controls.find(node=>node.getAttribute('data-uno-momentary')===focusId&&
       (node instanceof SVGElement)===(surface==='canvas'))?.focus({preventScroll:true});
   }
 }
});
const knob=bindPotentiometerKnob(app,{
 canStart:id=>momentaryCanvasEnabled()&&!pointerInput.busy&&!momentary.pressed.size&&project.parts.some(p=>p.id===id&&p.kind==='potentiometer'),
 position:id=>runtimePotPositions.get(id)??project.parts.find(p=>p.id===id)?.wiperPercent??50,
 change:(id,position)=>{
   runtimePotPositions.set(id,position);
   const top=app.querySelector<HTMLElement>('.inspector')?.scrollTop??0;
   resampleMomentaryPreview();render(true);
   const inspector=app.querySelector<HTMLElement>('.inspector');if(inspector)inspector.scrollTop=top;
   Array.from(app.querySelectorAll<SVGElement>('[data-pot-knob]')).find(node=>node.getAttribute('data-pot-knob')===id)?.focus({preventScroll:true});
 }
});
const pointerInput=bindCanvasPointers(app,{
 down:handlePointerDown,move:handlePointerMove,up:handlePointerUp,tap:handleClick,
 cancel:cancelCanvasGesture,
 additionalCanvasTarget:target=>Boolean(target.closest('.schematic-workspace .sch-terminal-picker'))||isSchematicBendDragTarget(target)||isSchematicComponentDragTarget(target)
});
// Persist the first demo or migrated workspace before browser tests and user edits.
save();
render();
