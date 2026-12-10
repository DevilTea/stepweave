export type Numeric = number | bigint
export type NumericKind<T> = T extends number ? number : bigint
// The unbound contract admits both kinds; a configured argument fixes the input kind.
export type NumericInput<A extends readonly unknown[]> = number extends A['length'] ? Numeric : NumericKind<A[0]>
export type NumericArgsValid<A extends readonly unknown[]> = [A[0]] extends [number] ? true : [A[0]] extends [bigint] ? true : false
