export function isIsoDate(value: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
		return false
	const year = Number(value.slice(0, 4))
	const month = Number(value.slice(5, 7))
	const day = Number(value.slice(8, 10))
	const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
	const max = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
	return max !== undefined && day >= 1 && day <= max
}
export function isIsoTime(value: string): boolean {
	return /^(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:[.,]\d+)?|24:00:00(?:[.,]0+)?)$/.test(value)
}
export function isIsoDateTime(value: string): boolean {
	if (value[10] !== 'T' || !isIsoDate(value.slice(0, 10)))
		return false
	let clock = value.slice(11)
	if (clock.endsWith('Z')) {
		clock = clock.slice(0, -1)
	}
	else if (/[+-]/.test(clock)) {
		if (!/[+-](?:[01]\d|2[0-3]):[0-5]\d$/.test(clock))
			return false
		clock = clock.slice(0, -6)
	}
	return isIsoTime(clock)
}
