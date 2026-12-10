/* eslint-disable unused-imports/no-unused-vars -- Standalone compile-time assertions deliberately use types without runtime references. */
import type { Pipeline } from 'stepweave'
import { createBuilder, createPipeline, success } from 'stepweave'
import { array, length, literal, number, oneOf, record, string, tuple } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
type Out<P extends { execute: (...a: any[]) => any }> = Extract<Awaited<ReturnType<P['execute']>>, { ok: true }>['value']
const v = createBuilder({ array, length, number, string, tuple })
const a = v.array(v.number())
const pair = a.length(2)
type Pair = Check<Eq<Out<typeof pair>, [number, number]>>
const used = a.use(length(2))
type Used = Check<Eq<Out<typeof used>, [number, number]>>
const direct = createPipeline({ mode: 'sync', steps: [array(number()), length(2)] })
type Direct = Check<Eq<Out<typeof direct>, [number, number]>>
const nested = v.use(a.asStep())
	.length(2)
type Nested = Check<Eq<Out<typeof nested>, [number, number]>>
const p = v.tuple([{ spread: pair }, v.string()])
type Parent = Check<Eq<Out<typeof p>, [number, number, string]>>
const asyncPair = v.async()
	.array(v.number())
	.length(2)
type Async = Check<Eq<Out<typeof asyncPair>, [number, number]>>
const dynamic: number = 2
const dynamicPair = a.length(dynamic)
	.length(2)
type Dynamic = Check<Eq<Out<typeof dynamicPair>, [number, number]>>
const union: 1 | 2 = Math.random() > 0.5 ? 1 : 2
const unionPair = a.length(union)
type Union = Check<Eq<Out<typeof unionPair>, [number] | [number, number]>>
const huge = a.length(1000000)
type Huge = Check<Eq<Out<typeof huge>, number[] & { length: 1000000 }>>
function sparseNumbers(length: number): number[] {
	// Set array length without inserting properties: actual holes, not explicit undefined.
	const result: number[] = []
	result.length = length
	return result
}
const sparse = a.transform(xs => sparseNumbers(xs.length))
	.length(2)
type Sparse = Check<Eq<Out<typeof sparse>, number[] & { length: 2 }>>
const recovered = a.recover(() => sparseNumbers(2))
	.length(2)
type Recovered = Check<Eq<Out<typeof recovered>, number[] & { length: 2 }>>
const raw = a.handleResult(() => success(sparseNumbers(2)))
	.length(2)
type Raw = Check<Eq<Out<typeof raw>, number[] & { length: 2 }>>
const rebuilt = sparse.array(v.number())
	.length(2)
type Rebuilt = Check<Eq<Out<typeof rebuilt>, [number, number]>>
const widened: Pipeline<unknown, number[], any, 'sync'> = a
const afterWiden = v.use(widened.asStep())
	.length(2)
type Widened = Check<Eq<Out<typeof afterWiden>, number[] & { length: 2 }>>
const rawLength = length(2)
	.run(success(sparseNumbers(2)))
if (rawLength.ok) {
	// @ts-expect-error length alone cannot guarantee a slot
	const n: number = rawLength.value[0]
}
const result = p.execute([1, 2, 'x'])
if (!result.ok || JSON.stringify(result.value) !== '[1,2,"x"]')
	throw new Error('dense spread mismatch')
const sparseResult = sparse.execute([1, 2])
if (!sparseResult.ok || Object.hasOwn(sparseResult.value, 0) || sparseResult.value[0] !== undefined)
	throw new Error('sparse barrier mismatch')
const directNested = createPipeline({ mode: 'sync', steps: [a.asStep(), length(2)] })
type DirectNested = Check<Eq<Out<typeof directNested>, [number, number]>>
const directSparse = createPipeline({ mode: 'sync', steps: [sparse.asStep(), length(2)] })
type DirectSparse = Check<Eq<Out<typeof directSparse>, number[] & { length: 2 }>>
const fixedInput = a.use(length(2)
	.forInput<number[]>())
type FixedInput = Check<Eq<Out<typeof fixedInput>, number[] & { length: 2 }>>
const zero = a.length(0)
type Zero = Check<Eq<Out<typeof zero>, []>>
const impossible = pair.length(3)
type Impossible = Check<Eq<Out<typeof impossible>, never>>
const afterNestedRecovery = v.use(recovered.asStep())
	.length(2)
type AfterNestedRecovery = Check<Eq<Out<typeof afterNestedRecovery>, number[] & { length: 2 }>>
// A value brand survives a mutation returning the same object, even when its fact is false.
declare const denseBrand: unique symbol
type DenseNumbers = number[] & { readonly [denseBrand]: true }
function mutate<T extends number[]>(xs: T): T {
	delete xs[0]
	return xs
}
const branded = mutate([1, 2] as DenseNumbers)
type BrandSurvives = Check<Eq<typeof branded, DenseNumbers>>
if (branded[0] !== undefined)
	throw new Error('brand counterexample did not execute')
const mutated = a.transform(mutate)
	.length(2)
type Mutated = Check<Eq<Out<typeof mutated>, number[] & { length: 2 }>>
const mutatedResult = mutated.execute([1, 2])
if (!mutatedResult.ok || mutatedResult.value[0] !== undefined)
	throw new Error('mutation barrier mismatch')
const denseTuple = v.tuple([{ spread: v.array(v.number()) }])
	.length(2)
type DenseTuple = Check<Eq<Out<typeof denseTuple>, [number, number]>>
if (false) {
	// @ts-expect-error output length of an arbitrary tuple spread is not its input width
	v.tuple([{ spread: denseTuple }])
	// @ts-expect-error two definite rest segments
	v.tuple([{ spread: a }, { spread: a }])
}
const r = createBuilder({ record, oneOf, number, string, literal })
const finite = r.record({ key: r.string()
	.transform(s => s.toLowerCase())
	.oneOf('a', 'b'), value: r.number() })
type Finite = Check<Eq<Out<typeof finite>, Record<'a' | 'b', number>>>
const open = record({ key: string(), value: number() })
type Open = Check<Eq<import('stepweave').Output<typeof open>, Record<string, number>>>
if (finite.execute({ A: 1 }).ok || !finite.execute({ A: 1, B: 2 }).ok)
	throw new Error('record witness mismatch')
if (false) {
	// @ts-expect-error finite arbitrary transform needs a concrete witness
	r.record({ key: r.string()
		.transform(() => 'a' as const), value: r.number() })
	// @ts-expect-error incomplete required keys
	record({ key: oneOf('a', 'b'), value: number(), requiredKeys: ['a'] })
}
