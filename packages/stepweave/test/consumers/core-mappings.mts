/* eslint-disable antfu/no-top-level-await -- Exact packed async runtime assertion. */
import type { ErrorOf, Output, Result } from 'stepweave'
import type { Issues } from 'stepweave/validation'
import { createBuilder, failure, success } from 'stepweave'
import { array, number, refine, refineAsync, unknown } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
function equal(actual: unknown, expected: unknown) {
	if (JSON.stringify(actual) !== JSON.stringify(expected))
		throw new Error('Unexpected Result')
}
const v = createBuilder({ array, number, refine, refineAsync, unknown })
const narrowed = v.input<string | number>()
	.refine(x => typeof x === 'string')
type _Narrow = Check<Eq<Output<typeof narrowed>, string>>
type _Failure = Check<Eq<ErrorOf<typeof narrowed>, Issues<{ readonly code: 'predicateFailed', readonly payload: { value: string | number } }>>>
equal(narrowed.execute(42), failure([{ path: [], cause: { code: 'predicateFailed', payload: { value: 42 } } }]))
equal(narrowed.execute('hello'), success('hello'))
const asyncRefinement = v.async()
	.input<1 | 2>()
	.refineAsync(async x => x === 1)
type _Async = Check<Eq<Output<typeof asyncRefinement>, 1 | 2>>
equal(await asyncRefinement.execute(1), success(1))
const p = v.number()
	.recover(() => 0)
type _P = Check<Eq<ReturnType<typeof p.execute>, Result<number, never>>>
equal(p.execute('bad'), success(0))
const retained = v.number()
	.recoverToResult(error => failure(error))
equal(retained.execute('bad'), v.number()
	.execute('bad'))
const casting = v.input()
	.transform(value => value as string)
type _Cast = Check<Eq<Output<typeof casting>, string>>
equal(casting.execute(123), success(123))
const broad = v.number()
	.unknown()
type _Broad = Check<Eq<Output<typeof broad>, unknown>>
equal(broad.execute(2), success(2))
if (false) {
	v.input<number>()
	// @ts-expect-error explicit async required
		.refineAsync(async n => n > 0)
	v.input<number>()
	// @ts-expect-error requires boolean
		.refine(async n => n > 0)
	// @ts-expect-error async child not allowed in sync array
	v.array(v.async()
		.refineAsync(async () => true))
}
