export type Primitive = string | number | bigint | boolean | symbol | null | undefined
export type Narrow<T, U> = 0 extends (1 & T) ? U : T & U

export function requirePrimitive(value: unknown): asserts value is Primitive {
	if (value !== null && value !== undefined && !['string', 'number', 'bigint', 'boolean', 'symbol'].includes(typeof value))
		throw new TypeError('Expected primitive')
}
