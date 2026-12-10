/* eslint-disable style/newline-per-chained-call -- Keep negative type contracts on the asserted line. */
import type { ErrorOf, Output } from 'stepweave'
import { createBuilder, success } from 'stepweave'
import { normalize, split, toLowercase, trimEnd, trimStart } from 'stepweave/steps'
import { number, string } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ string, number, normalize, split, toLowercase, trimEnd, trimStart })
const p = v.input<string>().trimStart().trimEnd().normalize().toLowercase().split(',')
const q = v.input<string>().split(/(x)?b/)
const _mixed = v.input<string>().split(Math.random() > 0.5 ? ',' : /b/)
const _direct = split(',')
type _P = Check<Eq<Output<typeof p>, string[]>>
type _Q = Check<Eq<Output<typeof q>, (string | undefined)[]>>
type _Mixed = Check<Eq<Output<typeof _mixed>, (string | undefined)[]>>
type _Direct = Check<Eq<Output<typeof _direct>, string[]>>
type _Failure = Check<Eq<ErrorOf<typeof q>, never>>
const r = q.execute('ab')
if (!r.ok || r.value[1] !== undefined || r.value.length !== 3 || !Object.hasOwn(r.value, 1))
	throw new Error('unmatched capture must be an actual undefined slot')
if (JSON.stringify(p.execute('  É,A  ')) !== JSON.stringify(success(['é', 'a'])))
	throw new Error('text transform composition mismatch')
if (q.definition.steps[0]?.params[0] instanceof RegExp)
	throw new Error('RegExp retained in Definition')
if (false) {
	// @ts-expect-error invalid input
	v.number().split(',')
	// @ts-expect-error invalid form
	v.string().normalize('bad')
	// @ts-expect-error invalid limit
	v.string().split(',', '2')
	// @ts-expect-error required separator
	v.string().split()
}
