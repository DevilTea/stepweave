import { isHostname } from './hostname-shared'

export function isEmail(value: string): boolean {
	if (value.length > 254)
		return false
	const at = value.indexOf('@')
	if (at < 1 || at > 64)
		return false
	const local = value.slice(0, at)
	const domain = value.slice(at + 1)
	return local.split('.')
		.every(atom => /^[\w!#$%&'*+/=?^\x60{|}~-]+$/.test(atom)) && isHostname(domain, false)
}
