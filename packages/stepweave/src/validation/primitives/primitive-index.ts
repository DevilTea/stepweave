// Map uses SameValueZero; isolate negative zero to preserve Object.is semantics.
// The token stays private to this index, so caller symbols cannot collide.
export function createPrimitiveIndex<T>(duplicateMessage: string) {
	const negativeZero = Symbol('negative zero')
	const keyFor = (value: unknown) => Object.is(value, -0) ? negativeZero : value
	const index = new Map<unknown, T>()
	return {
		add(key: unknown, value: T) {
			const token = keyFor(key)
			if (index.has(token))
				throw new TypeError(duplicateMessage)
			index.set(token, value)
		},
		get(key: unknown): T | undefined {
			return index.get(keyFor(key))
		},
	}
}
