export type PlatformInstance<K extends PropertyKey> = typeof globalThis extends Record<K, abstract new (...args: never[]) => infer T> ? T : unknown

// Use the platform getter as the brand check, not the caller's property or
// instanceof. Browser and Node implementations need not handle proxies alike.
export function hasPlatformBrand(value: unknown, name: 'Blob' | 'File', property: 'size' | 'name'): boolean {
	try {
		const constructor = Reflect.get(globalThis, name)
		if (typeof constructor !== 'function' || !constructor.prototype)
			return false
		const getter = Object.getOwnPropertyDescriptor(constructor.prototype, property)?.get
		if (!getter)
			return false
		getter.call(value)
		return true
	}
	catch {
		return false
	}
}
