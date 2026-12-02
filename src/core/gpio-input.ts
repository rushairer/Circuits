/** Conservative ATmega328P digital input bands for the fixed 5V teaching rail.
 * These are guaranteed logic bands, not measured switching thresholds. */
export const UNO_INPUT_LOW_MAX_VOLTS=1.5;
export const UNO_INPUT_HIGH_MIN_VOLTS=3;
export type UnoInputLevel='LOW'|'HIGH'|'INDETERMINATE'|'FLOATING'|'INVALID';

/** Classify raw solved voltage, never rounded display text. A tiny rail
 * tolerance permits numerical residue at 0V/5V, not electrical overvoltage. */
export function classifyUnoInput(volts:number|null):UnoInputLevel {
 if(volts===null)return 'FLOATING';
 if(!Number.isFinite(volts)||volts< -1e-9||volts>5+1e-9)return 'INVALID';
 if(volts<=UNO_INPUT_LOW_MAX_VOLTS)return 'LOW';
 if(volts>=UNO_INPUT_HIGH_MIN_VOLTS)return 'HIGH';
 return 'INDETERMINATE';
}
