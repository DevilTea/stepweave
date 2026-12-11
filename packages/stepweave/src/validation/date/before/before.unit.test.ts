/* eslint-disable style/newline-per-chained-call -- Keep negative type contracts on the asserted line. */
import type { ErrorOf, Output, Own } from '../../../index'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { date } from '../date/date'
import { before } from './before'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
class TaggedDate extends Date { readonly tag = 'tag' }

it('checks the strict native time boundary and preserves the exact subtype', () => {
	const bound = new Date(1)
	const step = before(bound)
	const v = createBuilder({ date, before })
	const p = v.input<TaggedDate>().before(bound)
	type _Output = Check<Eq<Output<typeof p>, TaggedDate>>
	type _Error = Check<Eq<ErrorOf<typeof p>[number]['cause'], Own<{ notBefore: { value: TaggedDate, boundTime: number } }>>>
	const value = new TaggedDate(0)
	const r = p.execute(value)
	expect(r.ok && r.value).toBe(value)
	for (const rejected of [new TaggedDate(1), new TaggedDate(2), new TaggedDate(NaN), Object.create(Date.prototype) as TaggedDate])
		expect(p.execute(rejected)).toEqual(failure([{ path: [], cause: { code: 'notBefore', payload: { value: rejected, boundTime: 1 } } }]))
	bound.setTime(-1000)
	expect(step.definition.params).toEqual([1])
	expect(p.definition.steps[0]?.params).toEqual([1])
	expect(step.run(success(value))).toEqual(success(value))
	expect(p.execute(value)).toEqual(success(value))
	value.setTime(2)
	expect(p.execute(value).ok).toBe(false)
	const direct = v.date().before(new Date(1))
	expect(direct.execute(runInNewContext('new Date(0)')).ok).toBe(true)
	expect(direct.execute(Object.assign(new Date(0), { getTime: () => NaN })).ok).toBe(true)
})

it('rejects invalid bound configuration without executing a pipeline', () => {
	for (const bound of [new Date(NaN), Object.create(Date.prototype), new Proxy(new Date(1), {}), '2026-01-01', 1])
		expect(() => before(bound as Date)).toThrow(TypeError)
	const crossRealm = runInNewContext('new Date(1)') as Date
	expect(before(crossRealm).definition.params).toEqual([1])
	expect(before(Object.assign(new Date(1), { getTime: () => 500 })).definition.params).toEqual([1])
	if (false) {
		// @ts-expect-error numeric bound is not a Date
		before(1)
		// @ts-expect-error current input must be Date
		createBuilder({ before }).input<number>().before(new Date(1))
	}
})
