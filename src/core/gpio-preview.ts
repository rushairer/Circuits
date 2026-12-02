import type { Project } from '../model.js';
import { analyzeGpioD13, hasUnsupportedUnoWiring } from './gpio-d13.js';
import { analyzeGpioOutputs, type GpioOutputAnalysis } from './gpio-output.js';
import type { UnoPreviewFrame } from './uno-preview.js';

/** Keep legacy D13 behavior for existing projects; use the shared DC snapshot
 * whenever additional Uno sockets are wired. Both paths are read-only. */
export function analyzeUnoGpioPreview(project:Project,frame:UnoPreviewFrame):GpioOutputAnalysis|null {
 if(hasUnsupportedUnoWiring(project)){
  const result=analyzeGpioOutputs(project,frame.gpio);
  const reasons:Record<string,string>={
   'Independent batteries are not supported':'暂不支持 Arduino GPIO 与独立电池混合供电',
   '5V is directly shorted to GND':'Arduino 5V 与 GND 直接短路，未计算负载',
   '5V supply requires a wired GND or GPIO return':'5V 供电需要 GND 或已配置 GPIO 回路',
   'Wired GPIO is not configured as OUTPUT':'接线 GPIO 在当前时刻尚未配置为 OUTPUT，未计算负载',
   'A single output requires a wired GND return':'单个 GPIO 输出需要 GND 回路',
   'Opposing GPIO outputs share a directly connected net':'相反电平 GPIO 直接连接，输出冲突',
   'Connected peripheral has no supported DC model':'连接的外围器件尚无受支持的直流模型',
   'No wired GPIO outputs':'没有已接线的 GPIO 输出'
  };
  return {...result,reason:result.ok?'多 GPIO 联合直流快照 · 每引脚 5V / 25Ω HIGH，0V / 25Ω LOW'+(result.power5V?' · 5V 端子供电':''):
   (reasons[result.reason]??'GPIO 外接电路无法求解：'+result.reason),
   warnings:result.warnings.map(w=>w.replace(/^([DA]\d+) exceeds the \+\/-20mA educational reference; no damage model$/, '$1 电流超过 ±20mA 教学参考范围；不模拟真实 GPIO 损坏'))};
 }
 if(!frame.d13Configured)return null;
 const legacy=analyzeGpioD13(project,frame.high);
 return {ok:legacy.ok,reason:legacy.reason,leds:legacy.leds,warnings:legacy.warnings,
  pins:legacy.ok&&legacy.driverMilliAmps!==null?{13:{high:legacy.high,milliAmps:legacy.driverMilliAmps}}:{}};
}
