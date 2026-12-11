import type { ErrorOf, Output, Own } from '../../../index'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { date } from './date'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

it('distinguishes native Date brands from prototype lookalikes and invalid dates', () => {
	const p = createBuilder({ date })
		.date()
	type _Output = Check<Eq<Output<typeof p>, Date>>
	type _Failure = Check<Eq<ErrorOf<typeof p>[number]['cause'], Own<{ notDate: { value: unknown }, invalidDate: { value: Date } }>>>
	for (const value of [new Date(0), new class extends Date {}(1), runInNewContext('new Date(2)') as Date, Object.assign(new Date(3), { getTime: () => NaN }), new Date(8.64e15), new Date(-8.64e15)]) {
		const r = p.execute(value)
		expect(r)
			.toEqual(success(value))
		expect(r.ok && r.value)
			.toBe(value)
	}
	for (const value of [undefined, null, 0, '2026-01-01', {}, { getTime: () => 0 }, Object.create(Date.prototype), new Proxy(new Date(0), {})]) {
		expect(p.execute(value))
			.toEqual(failure([{ path: [], cause: { code: 'notDate', payload: { value } } }]))
	}
	for (const value of [new Date(NaN), runInNewContext('new Date(NaN)') as Date, Object.assign(new Date(NaN), { getTime: () => 0 })]) {
		const r = p.execute(value)
		expect(r)
			.toEqual(failure([{ path: [], cause: { code: 'invalidDate', payload: { value } } }]))
		expect(!r.ok && r.error[0].cause.payload.value)
			.toBe(value)
	}
})
