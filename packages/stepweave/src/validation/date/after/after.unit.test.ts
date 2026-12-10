/* eslint-disable style/newline-per-chained-call -- Keep negative type contracts on the asserted line. */
import type { ErrorOf, Output, Own } from '../../../index'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { date } from '../date/date'
import { after } from './after'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
class TaggedDate extends Date { readonly tag = 'tag' }

it('checks the strict native time boundary and preserves the exact subtype', () => {
	const bound = new Date(1)
	const step = after(bound)
	const v = createBuilder({ date, after })
	const p = v.input<TaggedDate>().after(bound)
	type _Output = Check<Eq<Output<typeof p>, TaggedDate>>
	type _Error = Check<Eq<ErrorOf<typeof p>[number]['cause'], Own<{ notAfter: { value: TaggedDate, boundTime: number } }>>>
	const value = new TaggedDate(2)
	const r = p.execute(value)
	expect(r.ok && r.value).toBe(value)
	for (const rejected of [new TaggedDate(1), new TaggedDate(0), new TaggedDate(NaN), Object.create(Date.prototype) as TaggedDate])
		expect(p.execute(rejected)).toEqual(failure([{ path: [], cause: { code: 'notAfter', payload: { value: rejected, boundTime: 1 } } }]))
	bound.setTime(1000)
	expect(step.definition.params).toEqual([1])
	expect(p.definition.steps[0]?.params).toEqual([1])
	expect(step.run(success(value))).toEqual(success(value))
	expect(p.execute(value)).toEqual(success(value))
	value.setTime(0)
	expect(p.execute(value).ok).toBe(false)
	const direct = v.date().after(new Date(1))
	expect(direct.execute(runInNewContext('new Date(2)')).ok).toBe(true)
	expect(direct.execute(Object.assign(new Date(2), { getTime: () => NaN })).ok).toBe(true)
})

it('rejects invalid bound configuration without executing a pipeline', () => {
	for (const bound of [new Date(NaN), Object.create(Date.prototype), new Proxy(new Date(1), {}), '2026-01-01', 1])
		expect(() => after(bound as Date)).toThrow(TypeError)
	const crossRealm = runInNewContext('new Date(1)') as Date
	expect(after(crossRealm).definition.params).toEqual([1])
	expect(after(Object.assign(new Date(1), { getTime: () => 500 })).definition.params).toEqual([1])
	if (false) {
		// @ts-expect-error numeric bound is not a Date
		after(1)
		// @ts-expect-error current input must be Date
		createBuilder({ after }).input<number>().after(new Date(1))
	}
})
