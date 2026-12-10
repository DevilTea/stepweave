import type { Pipeline } from './index'
import type { EvidenceOf } from './internal/core'
import { expect, it } from 'vitest'
import { createBuilder, defineStepFactory, success } from './index'
import { createPipeline } from './internal/pipeline'
import { array, length, literal, number, oneOf, string, tuple } from './validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ array, length, literal, number, oneOf, string, tuple })
it('infers fixed and rest spreads from configured terminal evidence', () => {
	const a = v.tuple([v.literal(1), v.literal(2)])
	const b = v.tuple([v.literal(3), v.literal(4)])
	const p = v.tuple([{ spread: a }, { spread: b }])
	type _P = Check<Eq<Extract<ReturnType<typeof p.execute>, { ok: true }>['value'], [1, 2, 3, 4]>>
	expect(p.execute([1, 2, 3, 4]))
		.toEqual(success([1, 2, 3, 4]))
	const q = v.tuple([{ spread: a }, { spread: v.array(v.number()) }, { spread: b }])
	expect(q.execute([1, 2, 9, 3, 4]))
		.toEqual(success([1, 2, 9, 3, 4]))
	expect(q.execute([1, 2, 3, 4]))
		.toEqual(success([1, 2, 3, 4]))
	const fixedArray = v.array(v.number())
		.length(2)
	const r = v.tuple([{ spread: fixedArray }, { spread: b }])
	expect(r.execute([7, 8, 3, 4]))
		.toEqual(success([7, 8, 3, 4]))
	expect(() => v.tuple([{ spread: v.array(v.number()) }, { spread: v.array(v.number()) }] as never))
		.toThrow(/multiple rest/)
})
it('preserves evidence through direct createPipeline, use, asStep and aliased registration', () => {
	const base = tuple([literal(1), literal(2)])
	const asDirect = createPipeline({ mode: 'sync', steps: [base] })
	const viaUse = v.use(base)
	const viaAsStep = v.use(asDirect.asStep())
	const viaAlias = createBuilder({ t: tuple, literal })
		.t([literal(1), literal(2)])
	const p = v.tuple([{ spread: base }, { spread: asDirect }, { spread: viaUse }, { spread: viaAsStep }, { spread: viaAlias }])
	expect(p.execute([1, 2, 1, 2, 1, 2, 1, 2, 1, 2]))
		.toEqual(success([1, 2, 1, 2, 1, 2, 1, 2, 1, 2]))
	const k = createPipeline({ mode: 'sync', steps: [string(), oneOf('a', 'b')] })
	type E = EvidenceOf<typeof k>
	type _E = Check<E extends { kind: 'stepweave.validation/finite-members', members: readonly ['a', 'b'] } ? true : false>
	expect(k.asStep().definition.evidence)
		.toEqual({ kind: 'stepweave.validation/finite-members', members: ['a', 'b'] })
	const keyUse = v.string()
		.use(oneOf('a', 'b'))
	type _U = Check<EvidenceOf<typeof keyUse> extends { kind: 'stepweave.validation/finite-members', members: readonly ['a', 'b'] } ? true : false>
	expect(keyUse.asStep().definition.evidence)
		.toEqual({ kind: 'stepweave.validation/finite-members', members: ['a', 'b'] })
})
it('input evidence survives success transformations, not recovery', () => {
	const p = v.tuple([v.number(), v.number()])
	const erased: Pipeline<unknown, [number, number], any, 'sync'> = p
	const transformed = p.transform(x => x)
	const recovered = p.recover(() => [1, 2] as [number, number])
	type _T = Check<Eq<EvidenceOf<typeof transformed>, unknown>>
	type _R = Check<Eq<EvidenceOf<typeof recovered>, unknown>>
	if (false) {
		// @ts-expect-error recover clears evidence
		v.tuple([{ spread: recovered }])
		// @ts-expect-error explicit widening erases static evidence
		v.tuple([{ spread: erased }])
	}
	expect(v.tuple([{ spread: transformed, take: 2 }])
		.execute([1, 2]))
		.toEqual(success([1, 2]))
	expect(v.tuple([{ spread: transformed }])
		.execute([1, 2]))
		.toEqual(success([1, 2]))
	expect(p.asStep().definition.evidence)
		.toMatchObject({ kind: 'stepweave.validation/segment-width', take: 2 })
})
it('terminal length after arbitrary transform is not a proof of original slice width', () => {
	const shrink = v.array(v.number())
		.transform(xs => xs.slice(0, 2))
		.length(2)
	expect(shrink.execute([1, 2, 3]))
		.toEqual(success([1, 2]))
	if (false) {
		// @ts-expect-error no usable input boundary
		v.tuple([{ spread: shrink }, v.string()])
	}
	expect(() => v.tuple([{ spread: shrink }, v.string()] as never))
		.toThrow(TypeError)
	const explicit = v.tuple([{ spread: shrink, take: 3 }, v.string()])
	expect(explicit.execute([1, 2, 3, 'x']))
		.toEqual(success([1, 2, 'x']))
})
it('metadata captures computed width, not mutable raw params', () => {
	const config = [v.number(), v.number()]
	const inner = v.tuple(config)
	config.pop()
	expect(v.tuple([{ spread: inner }])
		.execute([1, 2]))
		.toEqual(success([1, 2]))
})

it('permits general-purpose author-declared evidence without special validation factory logic', () => {
	const channel = defineStepFactory('example-channel', { mode: 'sync' })
		.description('Example evidence')
		.contract<{ input: unknown, output: string, readonly evidence: { readonly kind: 'example-channel', readonly name: 'example' } }>()
		.implement(({ step }) => () => step({ evidence: { kind: 'example-channel', name: 'example' }, execute: ({ success }) => success('example') }))
		.build()
	const p = createBuilder({ channel })
		.channel()
	type _E = Check<Eq<EvidenceOf<typeof p>, { readonly kind: 'example-channel', readonly name: 'example' }>>
	expect(p.execute(0))
		.toEqual(success('example'))
	expect(p.asStep().definition.evidence)
		.toEqual({ kind: 'example-channel', name: 'example' })
})

it('retains refinement through a later success transform and nested asStep', () => {
	const a = v.array(v.number())
		.length(2)
	const p = a.transform(xs => xs.slice(0, 1))
	const rest = v.tuple([{ spread: p }, v.string()])
	expect(rest.execute([1, 2, 'x']))
		.toEqual(success([1, 'x']))
	const nested = v.use(a.asStep())
		.transform(xs => xs.slice(0, 1))
	expect(v.tuple([{ spread: nested }, v.string()])
		.execute([1, 2, 'x']))
		.toEqual(success([1, 'x']))
	const head = v.transform(() => [1, 2])
		.length(2)
	const recovered = a.recover(() => [1, 2])
		.length(2)
	if (false) {
		// @ts-expect-error no original input constraint
		v.tuple([{ spread: head }])
		// @ts-expect-error earlier failure can be recovered
		v.tuple([{ spread: recovered }])
	}
	expect(() => v.tuple([{ spread: head }] as never))
		.toThrow(TypeError)
	expect(() => v.tuple([{ spread: recovered }] as never))
		.toThrow(TypeError)
})

it('agrees on boundary across non-fluent assembly and raw result barriers', () => {
	const child = createPipeline({ mode: 'sync', steps: [array(number()), length(2)] })
	expect(v.tuple([{ spread: child }, v.string()])
		.execute([1, 2, 'x']))
		.toEqual(success([1, 2, 'x']))
	const direct = v.array(v.number())
		.use(length(2)
			.forInput<number[]>())
	expect(v.tuple([{ spread: direct }, v.string()])
		.execute([1, 2, 'x']))
		.toEqual(success([1, 2, 'x']))
	const raw = direct.handleResult(() => success([1, 2]))
		.length(2)
	const nested = v.use(direct.recover(() => [1, 2])
		.asStep())
	if (false) {
		// @ts-expect-error raw can bypass initial failure
		v.tuple([{ spread: raw }])
		// @ts-expect-error nested recovery destroys original input proof
		v.tuple([{ spread: nested }])
	}
	expect(() => v.tuple([{ spread: raw }] as never))
		.toThrow(TypeError)
	expect(() => v.tuple([{ spread: nested }] as never))
		.toThrow(TypeError)
})

it('infers input width independently of output shape and rejects definite multiple rest', () => {
	const fixed = v.tuple([v.number(), v.number()])
	type _Fixed = Check<Eq<EvidenceOf<typeof fixed>['take'], 2>>
	const shrink = fixed.transform(xs => xs.slice(0, 1))
	const nested = v.tuple([{ spread: shrink }, v.string()])
	type _Nested = Check<Eq<EvidenceOf<typeof nested>['take'], 3>>
	expect(nested.execute([1, 2, 'x']))
		.toEqual(success([1, 'x']))
	const rest = v.tuple([v.string(), { spread: v.array(v.number()) }])
	type _Rest = Check<Eq<EvidenceOf<typeof rest>['take'], 'rest'>>
	const a = v.array(v.number())
	const l = a.length(2)
	const p = v.tuple([{ spread: l }, { spread: rest }])
	type _P = Check<Eq<EvidenceOf<typeof p>['take'], 'rest'>>
	expect(p.execute([1, 2, 'x', 3]))
		.toEqual(success([1, 2, 'x', 3]))
	const n = 2 as number
	const dynamic = v.tuple([{ spread: a.length(n) }, v.string()])
	type _Dynamic = Check<Eq<EvidenceOf<typeof dynamic>['take'], number>>
	expect(dynamic.execute([1, 2, 'x']))
		.toEqual(success([1, 2, 'x']))
	const either = 2 as 1 | 2
	const union = v.tuple([{ spread: a.length(either) }, v.string()])
	type _Union = Check<Eq<EvidenceOf<typeof union>['take'], 2 | 3>>
	expect(union.execute([1, 2, 'x']))
		.toEqual(success([1, 2, 'x']))
	const mixed = 2 as 2 | 'rest'
	const may = v.tuple([{ spread: a, take: mixed }, { spread: a }])
	type _May = Check<Eq<EvidenceOf<typeof may>['take'], 'rest'>>
	expect(may.execute([1, 2, 3]))
		.toEqual(success([1, 2, 3]))
	expect(() => v.tuple([{ spread: a, take: 'rest' as 2 | 'rest' }, { spread: a }]))
		.toThrow(/multiple rest/)
	const large = v.tuple([{ spread: a, take: 100_000 }])
	type _Large = Check<Eq<EvidenceOf<typeof large>['take'], number>>
	expect(large.asStep().definition.evidence)
		.toMatchObject({ take: 100_000 })
	if (false) {
		// @ts-expect-error definite multiple rests
		v.tuple([{ spread: a }, { spread: rest }])
		// @ts-expect-error same gate on direct factory
		tuple([{ spread: a, take: 'rest' }, { spread: a, take: 'rest' }])
		// @ts-expect-error explicit policy cannot override invalid widths
		v.tuple([{ spread: a }, { spread: a }], 'collect-all')
	}
})

it('establishing a new output fact dominates preservation and relation widening is conservative', () => {
	const old = defineStepFactory('old', { mode: 'sync' })
		.description('Old fact')
		.contract<{ input: unknown, output: number[], evidence: { outputFact: 'probe/old' } }>()
		.implement(({ step }) => () => step({ evidence: { outputFact: 'probe/old' }, execute: ({ success }) => success([1]) }))
		.build()
	const replace = defineStepFactory('replace', { mode: 'sync' })
		.description('Replace fact')
		.contract<{ input: number[], output: number[], evidence: { outputFact: 'probe/new', preservesOutput: 'probe/old' } }>()
		.implement(({ step }) => () => step({ evidence: { outputFact: 'probe/new', preservesOutput: 'probe/old' }, execute: ({ value, success }) => success(value) }))
		.build()
	const b = createBuilder({ old, replace })
	const _p = b.old()
		.replace()
	type _New = Check<Eq<import('./internal/core').FactOf<(typeof _p)[typeof import('./internal/core').stepEvidence]>, 'probe/new'>>
	const rel = defineStepFactory('relation', { mode: 'sync' })
		.description('Widened relation')
		.contract<{ input: unknown, output: number[], evidence: { input: { kind: 'stepweave.validation/segment-width', take: 'rest' }, preserves: string } }>()
		.implement(({ step }) => () => step({ evidence: { input: { kind: 'stepweave.validation/segment-width', take: 'rest' }, preserves: 'other-plugin/length' }, execute: ({ success }) => success([1, 2]) }))
		.build()
	const q = createBuilder({ rel, length })
		.rel()
		.length(2)
	type B = import('./internal/core').BoundaryOf<typeof q>
	type _Barrier = Check<Eq<B['refined'], unknown>>
	expect(q.asStep().definition.boundary)
		.toMatchObject({ clean: false })
})

it('treats an empty nested Pipeline as identity for input boundaries', () => {
	const empty = v.input()
	const fixed = v.use(empty.asStep())
		.tuple([v.number(), v.number()])
	expect(v.tuple([{ spread: fixed }])
		.execute([1, 2]))
		.toEqual(success([1, 2]))
	const identity = v.input<number[]>()
	const lengthAfterIdentity = v.array(v.number())
		.use(identity.asStep())
		.length(2)
	expect(v.tuple([{ spread: lengthAfterIdentity }, v.string()])
		.execute([1, 2, 'x']))
		.toEqual(success([1, 2, 'x']))
})
