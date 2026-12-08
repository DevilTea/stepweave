export type Numeric = number | bigint
export type NumericKind<T> = T extends number ? number : bigint
// Reject an operand whose runtime numeric kind is not statically determined.
export type SingleNumericKind<N> = [N] extends [number] ? unknown : [N] extends [bigint] ? unknown : never
export type CompatibleNumericKind<V, N> = [V] extends [NumericKind<N>] ? unknown : never
