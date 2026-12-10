/* eslint-disable style/newline-per-chained-call -- Keep negative type contracts on the asserted line. */
import type { ErrorOf, Output, Own } from 'stepweave'
import { createBuilder, success } from 'stepweave'
import { after, before, date, number } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
class TaggedDate extends Date { readonly tag = 'test' }
const v = createBuilder({ date, after, before, number })
const min = new Date(1)
const max = new Date(3)
const p = v.input<TaggedDate>().after(min).before(max)
const _d = v.date().after(min).before(max)
type _P = Check<Eq<Output<typeof p>, TaggedDate>>
type _D = Check<Eq<Output<typeof _d>, Date>>
type _E = Check<Eq<ErrorOf<typeof p>[number]['cause'], Own<{ notAfter: { value: TaggedDate, boundTime: number }, notBefore: { value: TaggedDate, boundTime: number } }>>>
min.setTime(100)
max.setTime(-100)
const input = new TaggedDate(2)
const result = p.execute(input)
if (!result.ok || result.value !== input)
	throw new Error('bound snapshot or Date identity mismatch')
if (p.definition.steps[0]?.params[0] !== 1 || p.definition.steps[1]?.params[0] !== 3)
	throw new Error('bound must be recorded as epoch milliseconds')
if (p.execute(new TaggedDate(1)).ok || p.execute(new TaggedDate(3)).ok)
	throw new Error('strict boundary mismatch')
if (v.date().execute(Object.create(Date.prototype)).ok || v.date().execute(new Date(NaN)).ok)
	throw new Error('invalid Date accepted')
const direct = after(new Date(1)).run(success(input))
if (!direct.ok || direct.value !== input)
	throw new Error('direct factory mismatch')
if (false) {
	// @ts-expect-error invalid input
	v.number().after(new Date(1))
	// @ts-expect-error invalid bound
	v.date().before(1)
}
