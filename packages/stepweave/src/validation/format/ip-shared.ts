function ipv4(value: string): boolean {
	if (value.length > 15)
		return false
	const parts = value.split('.')
	return parts.length === 4 && parts.every(s => /^(?:0|[1-9]\d{0,2})$/.test(s) && Number(s) <= 255)
}
function ipv6(value: string): boolean {
	if (value.length > 45)
		return false
	const halves = value.split('::')
	if (halves.length > 2)
		return false
	const compressed = halves.length === 2
	const left = halves[0] ? halves[0].split(':') : []
	const right = halves[1] ? halves[1].split(':') : []
	if (compressed && left.some(s => s.includes('.')))
		return false
	const groups = [...left, ...right]
	let units = 0
	for (const [i, part] of groups.entries()) {
		if (i === groups.length - 1 && part.includes('.')) {
			if (!ipv4(part))
				return false
			units += 2
		}
		else {
			if (!/^[a-f0-9]{1,4}$/i.test(part))
				return false
			units++
		}
	}
	return compressed ? units < 8 : units === 8
}
export function addressVersion(value: string): 0 | 4 | 6 {
	return ipv4(value) ? 4 : ipv6(value) ? 6 : 0
}
