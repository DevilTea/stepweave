export function isHostname(value: string, allowRootDot: boolean): boolean {
	const host = allowRootDot && value.endsWith('.') ? value.slice(0, -1) : value
	if (host.length === 0 || host.length > 253)
		return false
	const labels = host.split('.')
	return labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)) && !/^\d+$/.test(labels.at(-1)!)
}
