/* eslint-disable style/newline-per-chained-call -- Keep negative type contracts on the asserted line. */
import type { ErrorOf, Output, Own } from 'stepweave'
import { createBuilder, success } from 'stepweave'
import { lookup, object, string } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ lookup, string, object })
const root = v.lookup(['Y', true], ['N', false], ['missing', undefined])
const _only = v.input<'Y'>().lookup(['Y', true], ['N', false])
const _broad = v.string().lookup(['Y', true], [1, 42])
const _impossible = v.input<'Z'>().lookup(['Y', true], ['N', false])
const nested = v.object({ enabled: root })
type _Root = Check<Eq<Output<typeof root>, boolean | undefined>>
type _Literal = Check<Eq<Output<typeof _only>, true>>
type _Broad = Check<Eq<Output<typeof _broad>, true>>
type _Impossible = Check<Eq<Output<typeof _impossible>, never>>
type _Nested = Check<Eq<Output<typeof nested>, { enabled: boolean | undefined }>>
type _Failure = Check<Eq<ErrorOf<typeof _only>[number]['cause'], Own<{ unmappedValue: { value: 'Y', expectedValues: readonly ('Y' | 'N')[] } }>>>
const symbol = Symbol('key')
const row: [string, number] = ['before', 1]
const scoped = createBuilder().register({ convert: lookup })
const snapshot = scoped.convert(row, [symbol, undefined], [-0, 'negative'], [0, 'positive'], [NaN, true])
row[0] = 'after'
row[1] = 2
for (const [input, output] of [['before', 1], [symbol, undefined], [-0, 'negative'], [0, 'positive'], [NaN, true]] as const) {
	const result = snapshot.execute(input)
	if (!result.ok || !Object.is(result.value, output))
		throw new Error('lookup value mismatch')
}
if (!Object.isFrozen(snapshot.definition.steps[0]?.params[0]) || snapshot.definition.steps[0]?.params[0] === row || snapshot.execute('after').ok)
	throw new Error('lookup snapshot mismatch')
const direct = lookup(['Y', true], ['N', false]).run(success('Y' as const))
type _Direct = Check<Eq<Extract<typeof direct, { ok: true }>['value'], true>>
if (!direct.ok || direct.value !== true)
	throw new Error('lookup direct mismatch')
const miss = nested.execute({ enabled: 'bad' })
if (miss.ok || miss.error[0].path[0] !== 'enabled' || miss.error[0].cause.code !== 'unmappedValue')
	throw new Error('lookup projection mismatch')
if (false) {
	// @ts-expect-error primitive output
	v.lookup(['Y', {}])
	// @ts-expect-error primitive key
	v.lookup([{}, true])
	// @ts-expect-error empty mapping
	v.lookup()
}
