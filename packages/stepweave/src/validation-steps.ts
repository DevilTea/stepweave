import type { Bound, Configured, Dependent, ErrorOf, FinalError, Generic, Output, Step } from './index'
import type { ArgumentsDependent } from './internal/core'
import type { FluentOverride, Next } from './internal/pipeline'
import type { Policy } from './internal/visit'
import type { Issues, ValidationContract } from './validation-authoring'
import { failure } from './index'
import { visitIndexed } from './internal/visit'
import { createValidationStepFactory, flattenIssues, prependBranch, prependPath } from './validation-authoring'

interface NotText { notText: { value: unknown } }
interface Text extends ValidationContract { input: unknown, output: string, failures: NotText }
export const string = /* @__PURE__ */ createValidationStepFactory('string', { mode: 'sync' })
	.description('String')
	.interfaces<Text>()
	.failures({ notText: { description: 'Expected string' } })
	.implement(({ step }) => () => step(({ value, success, fail }) => typeof value === 'string' ? success(value) : fail('notText', { value })))
	.done()
interface NotArray { notArray: { value: unknown } }
// eslint-disable-next-line ts/consistent-type-definitions -- Record-compatible closed property map.
type Kids<O, E> = { item: Step<unknown, O, Issues<E>> }
interface ArrayContract extends ValidationContract, Generic<{ O: unknown, E: unknown }> {
	input: unknown
	output: this['generics']['O'][]
	failures: NotArray
	children: Kids<this['generics']['O'], this['generics']['E']>
	factory: <O, E>(item: Step<unknown, O, Issues<E>>, policy?: Policy) => ArrayStep<O, E>
}
type ArrayStep<O, E> = Configured<Bound<ArrayContract, { O: O, E: E }>, 'sync'>
interface ArrayFluent extends FluentOverride { method: <O, E>(item: Step<unknown, O, Issues<E>>, policy?: Policy) => Next<this, Output<ArrayStep<O, E>>, ErrorOf<ArrayStep<O, E>>> }
export const array = /* @__PURE__ */ createValidationStepFactory('array', { mode: 'sync' })
	.description('Array')
	.interfaces<ArrayContract>()
	.failures({ notArray: { description: 'Expected array' } })
	.implement(({ step }) => <O, E>(item: Step<unknown, O, Issues<E>>, policy: Policy = 'fail-fast') => step<{ O: O, E: E }>({
		children: { item },
		execute: ({ value, success, fail, failWith, children }) => {
			if (!Array.isArray(value))
				return fail('notArray', { value })
			const out: O[] = []
			const r = visitIndexed(value.length, (index) => {
				const child = children.item(value[index])
				if (!child.ok)
					return failure(prependPath(index, child.error))
				out.push(child.value)
				return { ok: true, value: undefined } as const
			}, policy)
			return r.ok ? success(out) : failWith(flattenIssues(r.error))
		},
	}))
	.fluent<ArrayFluent>()
	.done()
interface MinFailure<T> { tooShort: { value: T, minimum: number } }
interface Min extends ValidationContract, Dependent { params: [minimum: number], input: { length: number }, output: this['currentInput'], failures: MinFailure<this['currentInput']> }
export const minLength = /* @__PURE__ */ createValidationStepFactory('minLength', { mode: 'sync' })
	.description('Min')
	.interfaces<Min>()
	.failures({ tooShort: { description: 'Too short' } })
	.dependent()
	.implement(({ step }) => minimum => step(({ value, success, fail }) => value.length >= minimum ? success(value) : fail('tooShort', { value, minimum })))
	.done()

type Literal = string | number | boolean | bigint | symbol | null | undefined
interface LiteralFailure<L> { notLiteral: { value: unknown, expected: L } }
interface LiteralContract extends ValidationContract, ArgumentsDependent {
	params: [expected: Literal]
	input: unknown
	output: this['args'][0]
	failures: LiteralFailure<this['args'][0]>

}
export const literal = /* @__PURE__ */ createValidationStepFactory('literal', { mode: 'sync' })
	.description('Expected literal')
	.interfaces<LiteralContract>()
	.failures({ notLiteral: { description: 'Value does not match the expected literal' } })
	.implement(({ step }) => <const A extends LiteralContract['params']>(...args: A) => step<A>(({ value, success, fail }) => Object.is(value, args[0]) ? success(args[0]) : fail('notLiteral', { value, expected: args[0] })))
	.done()

type ValidationChild = Step<unknown, unknown, Issues<unknown>>
type Shape = Readonly<Record<PropertyKey, ValidationChild>>
type ShapeOutput<S extends Shape> = { -readonly [K in keyof S]: S[K] extends Step<unknown, infer O, unknown> ? O : never }
type IssueCause<E> = E extends Issues<infer C> ? C : never
type Cause<S> = IssueCause<ErrorOf<S>>
type DynamicChildren<C> = Readonly<Record<PropertyKey, Step<unknown, unknown, Issues<C>>>>
interface ObjectContract extends ValidationContract, Generic<{ O: unknown, C: unknown }> {
	input: unknown
	output: this['generics']['O']
	failures: { notObject: { value: unknown }, missingKey: { key: PropertyKey } }
	children: DynamicChildren<this['generics']['C']>
	factory: <const S extends Shape>(shape: S, policy?: Policy) => ObjectStep<S>
}
type ObjectStep<S extends Shape> = Configured<Bound<ObjectContract, { O: ShapeOutput<S>, C: Cause<S[keyof S]> }>, 'sync'>
interface ObjectFluent extends FluentOverride { method: <const S extends Shape>(shape: S, policy?: Policy) => Next<this, Output<ObjectStep<S>>, ErrorOf<ObjectStep<S>>> }
export const object = /* @__PURE__ */ createValidationStepFactory('object', { mode: 'sync' })
	.description('Validate declared own properties')
	.interfaces<ObjectContract>()
	.failures({ notObject: { description: 'Expected a non-array object' }, missingKey: { description: 'Missing required own property' } })
	.implement(({ step }) => <const S extends Shape>(shape: S, policy: Policy = 'fail-fast') => {
		// Each role accepts unknown and its cause is in the union of the declared shape's causes.
		type C = Cause<S[keyof S]>
		const snapshot = Object.freeze(Object.fromEntries(Reflect.ownKeys(shape)
			.map(key => [key, shape[key]]))) as DynamicChildren<C>
		const keys = Reflect.ownKeys(snapshot)
		return step<{ O: ShapeOutput<S>, C: C }>({ children: snapshot, execute: ({ value, success, fail, failWith, children }) => {
			if (typeof value !== 'object' || value === null || Array.isArray(value))
				return fail('notObject', { value })
			const out: Record<PropertyKey, unknown> = {}
			const r = visitIndexed(keys.length, (index) => {
				const key = keys[index]!
				if (!Object.hasOwn(value, key))
					return failure(prependPath(key, fail('missingKey', { key }).error))
				const result = children[key]!((value as Record<PropertyKey, unknown>)[key])
				if (!result.ok)
					return failure(prependPath(key, result.error))
				Object.defineProperty(out, key, { value: result.value, enumerable: true, writable: true, configurable: true })
				return { ok: true, value: undefined } as const
			}, policy)
			return r.ok ? success(out as ShapeOutput<S>) : failWith(flattenIssues(r.error))
		} })
	})
	.fluent<ObjectFluent>()
	.done()

type Branches = readonly [ValidationChild, ...ValidationChild[]]
type BranchOutput<B extends Branches> = B[number] extends infer S ? S extends Step<unknown, infer O, unknown> ? O : never : never
type UnionChildren<O, C> = Readonly<Record<string, Step<unknown, O, Issues<C>>>>
interface UnionContract extends ValidationContract, Generic<{ O: unknown, C: unknown }> {
	input: unknown
	output: this['generics']['O']
	children: UnionChildren<this['generics']['O'], this['generics']['C']>
	factory: <const B extends Branches>(branches: B) => UnionStep<B>
}
type UnionStep<B extends Branches> = Configured<Bound<UnionContract, { O: BranchOutput<B>, C: Cause<B[number]> }>, 'sync'>
interface UnionFluent extends FluentOverride { method: <const B extends Branches>(branches: B) => Next<this, Output<UnionStep<B>>, ErrorOf<UnionStep<B>>> }
export const union = /* @__PURE__ */ createValidationStepFactory('union', { mode: 'sync' })
	.description('First successful branch')
	.interfaces<UnionContract>()
	.implement(({ step }) => <const B extends Branches>(branches: B) => {
		if (branches.length === 0)
			throw new TypeError('Expected nonempty dense branches')
		type O = BranchOutput<B>
		type C = Cause<B[number]>
		const entries: Record<string, Step<unknown, O, Issues<C>>> = {}
		for (let i = 0; i < branches.length; i++) {
			if (!Object.hasOwn(branches, i))
				throw new TypeError('Expected nonempty dense branches')
			entries[String(i)] = branches[i] as Step<unknown, O, Issues<C>>
		}
		const keys = Object.keys(entries)
		return step<{ O: O, C: C }>({ children: entries, execute: ({ value, success, failWith, children }) => {
			const errors: Issues<C>[] = []
			for (const key of keys) {
				const r = children[key]!(value)
				if (r.ok)
					return success(r.value)
				errors.push(prependBranch(Number(key), r.error))
			}
			const [first, ...rest] = errors
			if (!first)
				throw new TypeError('Expected nonempty branches')
			// Conditional never remains unresolved for generic C; a nonempty failure proves this branch is inhabited.
			return failWith(flattenIssues([first, ...rest]) as FinalError<Bound<UnionContract, { O: O, C: C }>>)
		} })
	})
	.fluent<UnionFluent>()
	.done()
