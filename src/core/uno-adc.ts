/** Ideal 10-bit Uno ADC with fixed nominal 5 V reference.
 * Use raw solved voltage, never the rounded display voltage or logic level.
 * Floating or out-of-model voltages must not invent a conversion. */
export type UnoAdcReading=number|'FLOATING'|'INVALID';
export function sampleUnoAdc(volts:number|null):UnoAdcReading {
 if(volts===null)return 'FLOATING';
 if(!Number.isFinite(volts)||volts < -1e-9||volts > 5+1e-9)return 'INVALID';
 return Math.max(0,Math.min(1023,Math.floor(volts*1024/5)));
}
