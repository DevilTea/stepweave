import type { ArgumentsDependent, Output, Step } from '../../../index'
import type { Policy } from '../../../internal/visit'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import { failure } from '../../../index'
import { visitIndexed } from '../../../internal/visit'
import { defineValidationStepFactory, flattenIssues, prependPath } from '../../../validation-authoring'
import { normalizeValidationChild } from '../../shared'

type Shape = Readonly<Record<PropertyKey, ValidationChild>>
type ShapeOutput<S extends Shape> = { -readonly [K in keyof S]: Output<ChildStep<S[K]>> }
type ShapeCause<S extends Shape> = Cause<S[keyof S]>
type DynamicChildren<C> = Readonly<Record<PropertyKey, Step<unknown, unknown, Issues<C>>>>
interface ObjectContract extends ValidationContract, ArgumentsDependent {
	params: [shape: Shape, policy?: Policy]
	input: unknown
	output: ShapeOutput<Extract<this['args'][0], Shape>>
	failures: { notObject: { value: unknown }, missingKey: { key: PropertyKey } }
	children: DynamicChildren<ShapeCause<Extract<this['args'][0], Shape>>>
}
export const object = /* @__PURE__ */ defineValidationStepFactory('object', { mode: 'sync' })
	.description('Validate declared own properties')
	.contract<ObjectContract>()
	.failureDocs({ notObject: { description: 'Expected a non-array object' }, missingKey: { description: 'Missing required own property' } })
	.implement(({ step }) => <const A extends ObjectContract['params']>(...args: A) => {
		const [shape, policy = 'fail-fast'] = args
		type S = A[0]
		// Each role accepts unknown and its cause is in the union of the declared shape's causes.
		type C = ShapeCause<S>
		const snapshot = Object.freeze(Object.fromEntries(Reflect.ownKeys(shape)
			.map(key => [key, normalizeValidationChild(shape[key]!)]))) as DynamicChildren<C>
		const keys = Reflect.ownKeys(snapshot)
		return step<A>({ children: snapshot, execute: ({ value, success, fail, failWith, children }) => {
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
	.build()
