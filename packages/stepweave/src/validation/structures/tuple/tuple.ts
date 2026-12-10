import type { Bound, Configured, ErrorOf, Generic, Output, Step } from '../../../index'
import type { BoundaryCarrier } from '../../../internal/core'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { Policy } from '../../../internal/visit'
import type { Issue, Issues, ValidationContract } from '../../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import { failure } from '../../../index'
import { visitIndexed } from '../../../internal/visit'
import { defineValidationStepFactory, flattenIssues, prependPath } from '../../../validation-authoring'
import { normalizeValidationChild } from '../../shared'

interface SegmentWidth { readonly kind: 'stepweave.validation/segment-width', readonly take: number | 'rest' }
type SpreadSegment = { readonly spread: ValidationChild<readonly unknown[]>, readonly take: number | 'rest' } | { readonly spread: ValidationChild<readonly unknown[]> & BoundaryCarrier<{ initial: SegmentWidth & { take: number } } | { refined: SegmentWidth & { take: number } } | { initial: SegmentWidth, clean: true }>, readonly take?: never }
type Element = ValidationChild | SpreadSegment
type Elements = readonly Element[]
// Optional elements disappear at runtime rather than becoming placeholders before a suffix.
type Prefixes<T extends readonly unknown[], A extends unknown[] = []>
	= A['length'] extends T['length'] ? A | (A['length'] extends Required<T>['length'] ? never : Prefixes<T, [...A, T[A['length']]]>) : Prefixes<T, [...A, T[A['length']]]>
type Spread<T> = T extends readonly unknown[] ? T extends Required<T> ? [...T] : number extends T['length'] ? T[number][] : Prefixes<T> : never
type Slot<E> = E extends SpreadSegment ? Spread<Output<ChildStep<E['spread']>>> : E extends ValidationChild ? [Output<ChildStep<E>>] : never
type Flatten<S extends Elements, A extends unknown[] = []> = number extends S['length'] ? [...A, ...Slot<S[number]>[number][]] : S extends readonly [infer H extends Element, ...infer T extends Elements] ? Flatten<T, [...A, ...Slot<H>]> : A
type TupleOutput<S extends Elements> = S extends readonly ValidationChild[] ? { -readonly [K in keyof S]: Output<ChildStep<S[K]>> } : Flatten<S>
type Kids<E> = E extends SpreadSegment ? E['spread'] : E
// Input width is independent of transformed child output length.
type BoundaryTake<B> = B extends { initial: SegmentWidth & { take: infer N extends number } } ? N
	: B extends { refined: SegmentWidth & { take: infer N extends number } } ? N
		: B extends { initial: SegmentWidth & { take: infer N }, clean: true } ? N : never
type Take<E> = E extends { readonly take: infer N extends number | 'rest' } ? N
	: E extends { readonly spread: BoundaryCarrier<infer B> } ? BoundaryTake<B> : 1
// Bounded arithmetic: large/dynamic widths retain a fixed numeric kind without literal expansion.
type Units<N extends number, A extends unknown[] = []> = number extends N ? unknown[] : A['length'] extends N ? A : A['length'] extends 64 ? unknown[] : Units<N, [...A, unknown]>
type AddWidth<A extends unknown[] | 'rest', B extends number | 'rest'> = A extends unknown[] ? B extends number ? number extends A['length'] ? unknown[] : '256' extends keyof A ? unknown[] : [...A, ...Units<B>] : 'rest' : 'rest'
type Measured<A> = A extends unknown[] ? A['length'] : A
type FoldWidth<S extends Elements, A extends unknown[] | 'rest' = []> = number extends S['length'] ? Measured<AddWidth<A, number | Extract<Take<S[number]>, 'rest'>>> : S extends readonly [infer H extends Element, ...infer T extends Elements] ? FoldWidth<T, AddWidth<A, Take<H>>> : Measured<A>
type Width<S extends Elements> = S extends readonly ValidationChild[] ? S['length'] : FoldWidth<S>
type MultipleRest<S extends Elements, Seen extends boolean = false> = S extends readonly [infer H extends Element, ...infer T extends Elements] ? [Take<H>] extends ['rest'] ? Seen extends true ? true : MultipleRest<T, true> : MultipleRest<T, Seen> : false
type Policies<S extends Elements> = [S] extends [readonly ValidationChild[]] ? [policy?: Policy] : [Extract<Take<S[number]>, 'rest'>] extends [never] ? [policy?: Policy] : true extends MultipleRest<S> ? [invalid: never] : [policy?: Policy]
interface TupleEvidence<W> { readonly kind: 'stepweave.validation/segment-width', readonly take: W, readonly input: { readonly kind: 'stepweave.validation/segment-width', readonly take: W }, readonly outputFact: 'stepweave.validation/dense-array' }
interface TupleContract extends ValidationContract, Generic<{ O: unknown, C: unknown, W: number | 'rest' }> {
	input: unknown
	readonly evidence: TupleEvidence<this['generics']['W']>
	output: this['generics']['O']
	failures: {
		notArray: { value: unknown }
		notLength: { value: unknown[], expected: number, length: number }
		notMinLength: { value: unknown[], minimum: number, length: number }
	}
	children: Readonly<Record<string, Step<unknown, unknown, Issues<this['generics']['C']>>>>
	factory: <const S extends Elements>(config: S, ...policy: Policies<S>) => TupleStep<S>
}
type TupleStep<S extends Elements> = Configured<Bound<TupleContract, { O: TupleOutput<S>, C: Cause<Kids<S[number]>>, W: Width<S> }>, 'sync'>
interface TupleFluent extends FluentOverride { method: <const S extends Elements>(config: S, ...policy: Policies<S>) => Next<this, Output<TupleStep<S>>, ErrorOf<TupleStep<S>>, TupleEvidence<Width<S>>> }
function projectSpread<C>(startIndex: number, endIndexExclusive: number, [first, ...rest]: Issues<C>): Issues<C> {
	const project = (issue: Issue<C>): Issue<C> => ({
		...issue,
		path: typeof issue.path[0] === 'number' ? [startIndex + issue.path[0], ...issue.path.slice(1)] : issue.path,
		provenance: [{ kind: 'tuple-spread', startIndex, endIndexExclusive }, ...(issue.provenance ?? [])],
	})
	return [project(first), ...rest.map(project)]
}

export const tuple = /* @__PURE__ */ defineValidationStepFactory('tuple', { mode: 'sync' })
	.description('Validate ordered tuple segments')
	.contract<TupleContract>()
	.failureDocs({ notArray: { description: 'Expected array' }, notLength: { description: 'Expected exact tuple input length' }, notMinLength: { description: 'Expected minimum tuple input length' } })
	.implement(({ step }) => <const S extends Elements>(config: S, policy: Policy = 'fail-fast') => {
		type C = Cause<Kids<S[number]>>
		if (!Array.isArray(config))
			throw new TypeError('Expected dense tuple configuration array')
		const entries: Record<string, Step<unknown, unknown, Issues<C>>> = {}
		const plan: { role: string, spread: boolean, take: number | 'rest' }[] = []
		let fixed = 0
		let hasRest = false
		for (let i = 0; i < config.length; i++) {
			if (!Object.hasOwn(config, i))
				throw new TypeError('Expected dense tuple configuration array')
			const element = config[i]!
			if (typeof element !== 'object' || element === null)
				throw new TypeError('Invalid tuple element')
			const spread = 'spread' in element
			if (spread && (!Object.hasOwn(element, 'spread') || Reflect.ownKeys(element).length !== (Object.hasOwn(element, 'take') ? 2 : 1)))
				throw new TypeError('Invalid tuple spread descriptor')
			const role = (spread ? 'spread:' : 'item:') + i
			const child = normalizeValidationChild(spread ? element.spread : element) as Step<unknown, unknown, Issues<C>>
			const e = child.definition.evidence as { input?: SegmentWidth } | undefined
			const boundary = Object.hasOwn(child.definition, 'boundary') ? child.definition.boundary as { initial: SegmentWidth, refined?: SegmentWidth, clean: boolean } | undefined : e?.input ? { initial: e.input, refined: undefined, clean: true } : undefined
			const initial = boundary?.initial?.kind === 'stepweave.validation/segment-width' ? boundary.initial : undefined
			const refined = boundary?.refined?.kind === 'stepweave.validation/segment-width' ? boundary.refined : undefined
			const evidence = typeof initial?.take === 'number' ? initial : typeof refined?.take === 'number' ? refined : boundary?.clean ? initial : undefined
			const take = spread ? Object.hasOwn(element, 'take') ? element.take : evidence?.kind === 'stepweave.validation/segment-width' ? evidence.take : undefined : 1
			if (take === 'rest') {
				if (hasRest)
					throw new TypeError('Tuple cannot contain multiple rest segments')
				hasRest = true
			}
			else {
				if (typeof take !== 'number' || !Number.isSafeInteger(take) || take < 0 || !Number.isSafeInteger(fixed + take))
					throw new TypeError('Invalid tuple segment width')
				fixed += take
			}
			entries[role] = child
			plan.push({ role, spread, take })
		}
		const take = (hasRest ? 'rest' : fixed) as (number | 'rest') & Width<S>
		return step<{ O: TupleOutput<S>, C: C, W: Width<S> }>({ evidence: Object.freeze({ kind: 'stepweave.validation/segment-width', take, input: Object.freeze({ kind: 'stepweave.validation/segment-width', take }), outputFact: 'stepweave.validation/dense-array' }), children: entries, execute: ({ value, success, fail, failWith, children }) => {
			if (!Array.isArray(value))
				return fail('notArray', { value })
			const length = value.length
			if (!hasRest && length !== fixed)
				return fail('notLength', { value, expected: fixed, length })
			if (hasRest && length < fixed)
				return fail('notMinLength', { value, minimum: fixed, length })
			const out: unknown[] = []
			let cursor = 0
			const visited = visitIndexed(plan.length, (i) => {
				const slot = plan[i]!
				const start = cursor
				const take = slot.take === 'rest' ? length - fixed : slot.take
				cursor += take
				if (!slot.spread) {
					const r = children[slot.role]!(value[start])
					if (!r.ok)
						return failure(prependPath(start, r.error))
					out.push(r.value)
				}
				else {
					const segment: unknown[] = []
					for (let j = start; j < cursor; j++) segment.push(value[j])
					const r = children[slot.role]!(segment)
					if (!r.ok) {
						return failure(projectSpread(start, cursor, r.error))
					}
					if (!Array.isArray(r.value))
						throw new TypeError('spread child must output array')
					const outputLength = r.value.length
					for (let j = 0; j < outputLength; j++) out.push(r.value[j])
				}
				return { ok: true, value: undefined } as const
			}, policy)
			return visited.ok ? success(out as TupleOutput<S>) : failWith(flattenIssues(visited.error))
		} })
	})
	.fluentOverride<TupleFluent>()
	.build()
