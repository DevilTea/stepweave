/* eslint-disable unused-imports/no-unused-vars -- Standalone compile-time assertions deliberately use types without runtime references. */
import type { Dependent, Pipeline } from 'stepweave'
import { createBuilder, createPipeline, createStepFactory, success } from 'stepweave'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
type Out<P extends { execute: (...a: any[]) => any }> = Extract<Awaited<ReturnType<P['execute']>>, { ok: true }>['value']
const nonempty = createStepFactory('customNonempty', { mode: 'sync' })
	.description('Create a fresh nonempty collection')
	.interfaces<{ input: unknown, output: number[], readonly evidence: { readonly outputFact: 'example/nonempty' } }>()
	.implement(({ step }) => () => step({ evidence: { outputFact: 'example/nonempty' }, execute: ({ success }) => success([42]) }))
	.done()
const clone = createStepFactory('customClone', { mode: 'sync' })
	.description('Copy collection without changing its extent')
	.interfaces<{ input: number[], output: number[], readonly evidence: { readonly preservesOutput: 'example/nonempty' } }>()
	.implement(({ step }) => () => step({ evidence: { preservesOutput: 'example/nonempty' }, execute: ({ value, success }) => success([...value]) }))
	.done()
interface Head extends Dependent {
	input: number[]
	output: [this['currentEvidence']] extends ['example/nonempty'] ? number : number | undefined
}
const head = createStepFactory('customHead', { mode: 'sync' })
	.description('Get the first element if present')
	.interfaces<Head>()
	.dependent()
	.implement(({ step }) => () => step(({ value, success }) => success(value[0] as Parameters<typeof success>[0])))
	.done()
const v = createBuilder({ nonempty, clone, head })
const a = v.nonempty()
const p = a.clone()
	.head()
type P = Check<Eq<Out<typeof p>, number>>
const used = a.use(clone())
	.use(head())
type U = Check<Eq<Out<typeof used>, number>>
const direct = createPipeline({ mode: 'sync', steps: [nonempty(), clone(), head()] })
type D = Check<Eq<Out<typeof direct>, number>>
const nested = v.use(a.clone()
	.asStep())
	.head()
type N = Check<Eq<Out<typeof nested>, number>>
const otherwise = v.input<number[]>()
	.clone()
	.head()
type O = Check<Eq<Out<typeof otherwise>, number | undefined>>
const erased = a.transform((xs) => {
	xs.length = 0
	return xs
})
	.clone()
	.head()
type E = Check<Eq<Out<typeof erased>, number | undefined>>
const cleared = a.recover(() => [] as number[])
	.head()
type R = Check<Eq<Out<typeof cleared>, number | undefined>>
const widened: Pipeline<unknown, number[], never, 'sync'> = a
const w = v.use(widened.asStep())
	.head()
type W = Check<Eq<Out<typeof w>, number | undefined>>
const nestedClone = v.input<number[]>()
	.clone()
const afterNestedClone = a.use(nestedClone.asStep())
	.head()
type NC = Check<Eq<Out<typeof afterNestedClone>, number | undefined>>
const standalone = head()
	.run(success([] as number[]))
type Standalone = Check<Eq<typeof standalone, { readonly ok: true, readonly value: number | undefined } | { readonly ok: false, readonly error: never }>>
const maybe = Math.random() > 0.5
	? nonempty()
	: v.transform(() => [] as number[])
			.asStep()
const union = createPipeline({ mode: 'sync', steps: [maybe, head()] })
type Union = Check<Eq<Out<typeof union>, number | undefined>>
for (const x of [p, used, direct, nested]) {
	const r = x.execute(null)
	if (!r.ok || r.value !== 42)
		throw new Error('custom evidence mismatch')
}
const result = erased.execute(null)
if (!result.ok || result.value !== undefined)
	throw new Error('custom evidence barrier mismatch')
