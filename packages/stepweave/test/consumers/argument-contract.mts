/* eslint-disable style/newline-per-chained-call -- Keep negative type contracts on the asserted line. */
import type { ArgumentsDependent, ErrorOf, Output, Own } from 'stepweave'
import { createBuilder, defineStepFactory } from 'stepweave'
import { atLeast, atMost, greaterThan, lessThan, multipleOf, number, object, string, union } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
type Valid<T> = T extends 'ok' ? true : T extends 'impossible' ? never : T extends 'uncertain' ? boolean : false
interface Guarded extends ArgumentsDependent {
	params: [value: string]
	input: unknown
	output: this['args'][0]
	failures: { invalid: { value: unknown } }
	readonly argsValid: Valid<this['args'][0]>
}
const guarded = defineStepFactory('example/guarded', { mode: 'sync' })
	.description('Guard the configured argument')
	.contract<Guarded>()
	.failureDocs({ invalid: { description: 'Invalid input' } })
	.implement(({ step }) => <const A extends Guarded['params']>(...args: A) => step<A>(({ value, success, fail }) => value === args[0] ? success(args[0]) : fail('invalid', { value })))
	.build()

const v = createBuilder({ guarded, object, string, number, union, atLeast, atMost, greaterThan, lessThan, multipleOf })
const p = v.guarded('ok')
const s = guarded('ok')
const _chain = v.input().guarded('ok')
type _Output = Check<Eq<Output<typeof p>, 'ok'>>
type _Direct = Check<Eq<Output<typeof s>, 'ok'>>
type _Chain = Check<Eq<Output<typeof _chain>, 'ok'>>
type _Error = Check<Eq<ErrorOf<typeof p>, Own<{ invalid: { value: unknown } }>>>
if (!p.execute('ok').ok || p.execute('wrong').ok || Object.hasOwn(s.definition, 'argsValid'))
	throw new Error('Incorrect runtime result or leaked type-only guard')
const shape = v.object({ name: v.string(), nested: v.object({ count: v.number() }) })
type _Shape = Check<Eq<Output<typeof shape>, { name: string, nested: { count: number } }>>
type _Codes = Check<Eq<ErrorOf<typeof shape>[number]['cause']['code'], 'notObject' | 'missingKey' | 'notText' | 'notNumber'>>
const branch = v.union([v.string(), v.number()])
type _Union = Check<Eq<Output<typeof branch>, string | number>>
if (!shape.execute({ name: 'a', nested: { count: 1 } }).ok || !branch.execute(1).ok)
	throw new Error('Incorrect collection result')
if (false) {
	const ambiguous = 'ok' as 'ok' | 'bad'
	// @ts-expect-error false guard on factory
	guarded('bad')
	// @ts-expect-error false guard on root
	v.guarded('bad')
	// @ts-expect-error false guard on chained fluent call
	v.input().guarded('bad')
	// @ts-expect-error boolean guard is not definitely true
	guarded('uncertain')
	// @ts-expect-error never is not evidence of validity
	v.guarded('impossible')
	// @ts-expect-error ambiguous guard
	guarded(ambiguous)
	// @ts-expect-error ambiguous guard
	v.guarded(ambiguous)
	// @ts-expect-error async root uses the same constraint
	v.async().guarded('bad')
	const args = [3] as [number] | [bigint]
	const n = v.number()
	// @ts-expect-error ambiguous tuple
	n.atLeast(...args)
	// @ts-expect-error ambiguous tuple
	n.atMost(...args)
	// @ts-expect-error ambiguous tuple
	n.greaterThan(...args)
	// @ts-expect-error ambiguous tuple
	n.lessThan(...args)
	// @ts-expect-error ambiguous tuple
	n.multipleOf(...args)
}
