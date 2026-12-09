import type { Bound, Configured, ErrorOf, Generic, Output, Step } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { Policy } from '../../../internal/visit'
import type { Issue, Issues, ValidationContract } from '../../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import { failure } from '../../../index'
import { visitIndexed } from '../../../internal/visit'
import { createValidationStepFactory, flattenIssues, prependPath } from '../../../validation-authoring'
import { normalizeValidationChild } from '../../shared'

interface SpreadSegment { readonly spread: ValidationChild<readonly unknown[]>, readonly take: number | 'rest' }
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
interface TupleContract extends ValidationContract, Generic<{ O: unknown, C: unknown }> {
	input: unknown
	output: this['generics']['O']
	failures: {
		notArray: { value: unknown }
		notLength: { value: unknown[], expected: number, length: number }
		notMinLength: { value: unknown[], minimum: number, length: number }
	}
	children: Readonly<Record<string, Step<unknown, unknown, Issues<this['generics']['C']>>>>
	factory: <const S extends Elements>(config: S, policy?: Policy) => TupleStep<S>
}
type TupleStep<S extends Elements> = Configured<Bound<TupleContract, { O: TupleOutput<S>, C: Cause<Kids<S[number]>> }>, 'sync'>
interface TupleFluent extends FluentOverride { method: <const S extends Elements>(config: S, policy?: Policy) => Next<this, Output<TupleStep<S>>, ErrorOf<TupleStep<S>>> }
function projectSpread<C>(startIndex: number, endIndexExclusive: number, [first, ...rest]: Issues<C>): Issues<C> {
	const project = (issue: Issue<C>): Issue<C> => ({
		...issue,
		path: typeof issue.path[0] === 'number' ? [startIndex + issue.path[0], ...issue.path.slice(1)] : issue.path,
		provenance: [{ kind: 'tuple-spread', startIndex, endIndexExclusive }, ...(issue.provenance ?? [])],
	})
	return [project(first), ...rest.map(project)]
}

export const tuple = /* @__PURE__ */ createValidationStepFactory('tuple', { mode: 'sync' })
	.description('Validate ordered tuple segments')
	.interfaces<TupleContract>()
	.failures({ notArray: { description: 'Expected array' }, notLength: { description: 'Expected exact tuple input length' }, notMinLength: { description: 'Expected minimum tuple input length' } })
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
			if (spread && (!Object.hasOwn(element, 'spread') || !Object.hasOwn(element, 'take') || Reflect.ownKeys(element).length !== 2))
				throw new TypeError('Invalid tuple spread descriptor')
			const role = (spread ? 'spread:' : 'item:') + i
			const take = spread ? element.take : 1
			if (take === 'rest') {
				if (hasRest)
					throw new TypeError('Tuple cannot contain multiple rest segments')
				hasRest = true
			}
			else {
				if (!Number.isSafeInteger(take) || take < 0 || !Number.isSafeInteger(fixed + take))
					throw new TypeError('Invalid tuple segment width')
				fixed += take
			}
			entries[role] = normalizeValidationChild(spread ? element.spread : element) as Step<unknown, unknown, Issues<C>>
			plan.push({ role, spread, take })
		}
		return step<{ O: TupleOutput<S>, C: C }>({ children: entries, execute: ({ value, success, fail, failWith, children }) => {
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
	.fluent<TupleFluent>()
	.done()
