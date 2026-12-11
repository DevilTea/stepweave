import type { ErrorOf, Output } from '../../../index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { ip } from './ip'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('validates bare addresses and version restrictions', () => {
	for (const value of ['0.0.0.0', '255.255.255.255', '192.0.2.1']) {
		assert.deepEqual(ip()
			.run(success(value)), success(value))
		assert.deepEqual(ip(4)
			.run(success(value)), success(value))
		assert.deepEqual(ip(6)
			.run(success(value)), failure([{ path: [], cause: { code: 'notIp', payload: { value, version: 6 } } }]))
	}
	for (const value of ['::', '::1', '1::', '::ffff:192.0.2.1', '1:2:3:4:5:6:192.0.2.1', '1:2:3:4:5:6:7:8']) {
		assert.deepEqual(ip()
			.run(success(value)), success(value))
		assert.deepEqual(ip(6)
			.run(success(value)), success(value))
		assert.deepEqual(ip(4)
			.run(success(value)), failure([{ path: [], cause: { code: 'notIp', payload: { value, version: 4 } } }]))
	}
	for (const value of ['01.2.3.4', '256.1.1.1', '1.2.3', ':::', '1::2::3', '1:2:3:4:5:6:7:8::', '192.0.2.1::', '::ffff:192.00.2.1', 'fe80::1%eth0', '[::1]', '::1/128', '1.2.3.4:80', '::1\n', '']) {
		assert.deepEqual(ip()
			.run(success(value)), failure([{ path: [], cause: { code: 'notIp', payload: { value, version: undefined } } }]))
	}
	assert.throws(() => ip(5 as 4), TypeError)
	assert.deepEqual(ip(6).definition.params, [6])
	assert.deepEqual(ip().definition.failures, ['notIp'])
})
it('infers omitted literal and dynamic version payloads', () => {
	const v = createBuilder({ ip })
	const _p0 = v.input<'::1'>()
		.ip()
	const _p4 = v.input<'::1'>()
		.ip(4)
	const optional: [version?: 4 | 6] = []
	const _dynamic = v.input<'::1'>()
		.ip(...optional)
	type _Output = Check<Eq<Output<typeof _p0>, '::1'>>
	type _P0 = Check<Eq<ErrorOf<typeof _p0>[number]['cause']['payload']['version'], undefined>>
	type _P4 = Check<Eq<ErrorOf<typeof _p4>[number]['cause']['payload']['version'], 4>>
	type _Dyn = Check<Eq<ErrorOf<typeof _dynamic>[number]['cause']['payload']['version'], 4 | 6 | undefined>>
	if (false) {
		// @ts-expect-error restricted version
		ip(5)
		v.input<number>()
		// @ts-expect-error string required
			.ip()
	}
})
