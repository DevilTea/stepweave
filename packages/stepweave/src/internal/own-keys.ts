// Own keys of an ordinary object this package created, such as a spread
// copy or a frozen snapshot. For an ordinary object this is the list
// Reflect.ownKeys returns, in the same order (integer keys, other strings
// in creation order, then symbols), and V8 builds it on a much faster path.
// Never use it on a caller's value: a Proxy would run its ownKeys trap twice.
export function ownKeysOfCopy(copy: object): (string | symbol)[] {
	const names: (string | symbol)[] = Object.getOwnPropertyNames(copy)
	const symbols = Object.getOwnPropertySymbols(copy)
	return symbols.length === 0 ? names : names.concat(symbols)
}
