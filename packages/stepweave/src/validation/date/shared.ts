// Native Date internal-slot check; unlike instanceof, this accepts cross-realm
// Dates and rejects objects that merely inherit Date.prototype.
export function readDateTime(value: unknown): number | undefined {
	try {
		return Date.prototype.getTime.call(value as Date)
	}
	catch {
		return undefined
	}
}

export function snapshotDateBound(bound: Date): number {
	const time = readDateTime(bound)
	if (time === undefined || !Number.isFinite(time))
		throw new TypeError('Expected valid Date bound')
	return time
}
