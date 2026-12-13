// Own keys of an object in the order Reflect.ownKeys returns them (integer
// keys, other strings in creation order, then symbols). V8 builds the two
// lists on a much faster path than Reflect.ownKeys. A Proxy sees two calls
// of its ownKeys trap instead of one, so use this on a caller's value only
// where that is an accepted part of the contract: strictObject's undeclared
// key check (Round 48). Other caller values keep Reflect.ownKeys.
export function listOwnKeys(object: object): (string | symbol)[] {
	const names: (string | symbol)[] = Object.getOwnPropertyNames(object)
	const symbols = Object.getOwnPropertySymbols(object)
	return symbols.length === 0 ? names : names.concat(symbols)
}
