export interface LengthBearing { length: number }
export interface SizeBearing { size: number }
export type MeasurementKey = 'length' | 'size'
// Unconfigured gate accepts either capability; a configured union key requires both.
export type MeasurementInput<K> = Record<Extract<K, MeasurementKey>, number> & (LengthBearing | SizeBearing)
