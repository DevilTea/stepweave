export type Collection = readonly unknown[] | ReadonlyMap<unknown, unknown> | ReadonlySet<unknown>
type Entry<T> = T extends ReadonlyMap<infer K, infer V> ? [K, V] : T extends ReadonlySet<infer V> ? [V, V] : T extends readonly (infer V)[] ? [number, V] : never
type Key<T> = T extends ReadonlyMap<infer K, unknown> ? K : T extends ReadonlySet<infer V> ? V : T extends readonly unknown[] ? number : never
type Value<T> = T extends ReadonlyMap<unknown, infer V> ? V : T extends ReadonlySet<infer V> ? V : T extends readonly (infer V)[] ? V : never
export type Entries<T> = T extends Collection ? Entry<T>[] : never
export type Keys<T> = T extends Collection ? Key<T>[] : never
export type Values<T> = T extends Collection ? Value<T>[] : never
