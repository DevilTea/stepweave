const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

/** Canonical RFC 4648 standard padded or URL-safe unpadded text; no decoding. */
export function canonicalBase64(value: string, url: boolean): boolean {
	const table = alphabet + (url ? '-_' : '+/')
	const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0
	if (url ? padding !== 0 : value.length % 4 !== 0)
		return false
	const body = value.slice(0, value.length - padding)
	if (!(url ? /^[\w-]*$/ : /^[A-Z0-9+/]*$/i).test(body))
		return false
	const remainder = body.length % 4
	if (remainder === 1 || (!url && padding !== (remainder === 2 ? 2 : remainder === 3 ? 1 : 0)))
		return false
	if (remainder === 0)
		return true
	const last = table.indexOf(body.at(-1)!)
	return (last & (remainder === 2 ? 15 : 3)) === 0
}
