/** Canonical Uno digital pin identities (A0-A5 are digital aliases 14-19).
 * Indicator coordinates are offset from the independently wireable sockets. */
export const UNO_DIGITAL_PINS = Array.from({length:20},(_,pin)=>({
 pin,
 id:pin<14?'d'+pin:'a'+(pin-14),
 label:pin<14?'D'+pin:'A'+(pin-14),
 x:pin<14?10+12*pin:118+14*(pin-14),
 y:pin<14?20:148
}));
/** Preserve the original three endpoint IDs, coordinates and order for saved projects.
 * The remaining GPIO sockets are independent real model terminals, not aliases
 * or internal unions. Their electrical drivers are implemented separately. */
export const UNO_WIREABLE_PINS:Record<string,[number,number]>={d13:[166,8],gnd:[70,165],v5:[105,165]};
for(const p of UNO_DIGITAL_PINS){
 if(p.pin!==13)UNO_WIREABLE_PINS[p.id]=[p.x,p.pin<14?8:165];
}
/** Dense sockets have a 12-unit minimum center spacing. Do not let broad
 * fallback hit halos select an adjacent pin when the source is excluded. */
export const UNO_SOCKET_HIT_RADIUS=5.75;
export const UNO_PIN_ALIASES:readonly (readonly [string,number])[] = [
 ['LED_BUILTIN',13],...UNO_DIGITAL_PINS.slice(14).map(p=>[p.label,p.pin] as const)
];
export function isUnoDigitalPin(pin:unknown):pin is number {
 return typeof pin==='number'&&Number.isInteger(pin)&&pin>=0&&pin<UNO_DIGITAL_PINS.length;
}
export type UnoBoardLevel='UNCONFIGURED'|'LOW'|'HIGH'|'INPUT'|'INPUT_PULLUP';
export const UNO_BOARD_LEVEL_TEXT:Record<UnoBoardLevel,string>={UNCONFIGURED:'未配置',LOW:'LOW',HIGH:'HIGH',INPUT:'INPUT · 高阻态',INPUT_PULLUP:'INPUT_PULLUP · 内部上拉'};
export function unoBoardLevel(frame:readonly {pin:number;configured:boolean;high:boolean;mode?:'INPUT'|'INPUT_PULLUP'}[],pin:number):UnoBoardLevel {
 const state=frame.find(p=>p.pin===pin);
 return !state?.configured?'UNCONFIGURED':state.mode!==undefined?state.mode:state.high?'HIGH':'LOW';
}
export const UNO_BOARD_LEVEL_FILL:Record<UnoBoardLevel,string>={UNCONFIGURED:'#526f82',LOW:'#283e4c',HIGH:'#ffca36',INPUT:'#79b8e5',INPUT_PULLUP:'#a7df95'};
/** Read-only SVG indicators. Do not attach data-part/data-pin or pin hit classes. */
export function unoBoardIndicators(frame:readonly {pin:number;configured:boolean;high:boolean;mode?:'INPUT'|'INPUT_PULLUP'}[]):string {
 return '<g data-uno-board-readouts="true" pointer-events="none" aria-hidden="true">'+UNO_DIGITAL_PINS.map(p=>{
  const level=unoBoardLevel(frame,p.pin);
  return '<circle data-uno-board-pin="'+p.pin+'" data-level="'+level+'" cx="'+p.x+'" cy="'+p.y+'" r="3" fill="'+UNO_BOARD_LEVEL_FILL[level]+'" stroke="#d6ecf3" stroke-width=".7"/>'+
   '<text x="'+p.x+'" y="'+(p.y+10)+'" font-size="6.5" text-anchor="middle" fill="#fff">'+p.label+'</text>';
 }).join('')+'</g>';
}
