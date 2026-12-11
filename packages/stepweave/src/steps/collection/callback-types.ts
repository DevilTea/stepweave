export type Items = readonly unknown[] | ReadonlySet<unknown>
export type Item<I> = I extends readonly (infer T)[] ? T : I extends ReadonlySet<infer T> ? T : never
export type Mapped<I, O> = I extends readonly unknown[] ? O[] : I extends ReadonlySet<unknown> ? Set<O> : never
export type ItemCallback<I extends Items, O> = (item: Item<I>, index: number, source: I) => O
export type Guard<I extends Items, N extends Item<I>> = (item: Item<I>, index: number, source: I) => item is N
export type AsItems<V> = Extract<V, Items>

export type Maps = ReadonlyMap<unknown, unknown>
export type AsMap<V> = Extract<V, Maps>
export type MK<I> = I extends ReadonlyMap<infer K, unknown> ? K : never
export type MV<I> = I extends ReadonlyMap<unknown, infer V> ? V : never
export type MapKeyCallback<I extends Maps, O> = (key: MK<I>, value: MV<I>, index: number, source: I) => O
export type MapValueCallback<I extends Maps, O> = (value: MV<I>, key: MK<I>, index: number, source: I) => O
export type MapKeyOutput<I, O> = I extends ReadonlyMap<unknown, infer V> ? Map<O, V> : never
export type MapValueOutput<I, O> = I extends ReadonlyMap<infer K, unknown> ? Map<K, O> : never
