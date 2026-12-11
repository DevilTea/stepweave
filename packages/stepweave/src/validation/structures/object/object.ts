import type { Failure, Own, Result } from '../../../index'
import type { Policy } from '../../../internal/visit'
import type { Issues } from '../../../validation-authoring'
import type { Cause } from '../../shared'
import type { ObjectContract, ObjectFailures, ShapeOutput } from '../object-fields'
import { failure, success } from '../../../index'
import { reuseInternalChildHandles } from '../../../internal/core'
import { registerLowering } from '../../../internal/lowering'
import { requirePolicy } from '../../../internal/visit'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { projectedFailure } from '../../lowering'
import { isObjectValue, normalizeObjectShape, validateDeclaredFields } from '../object-fields'

type OwnCause = Own<ObjectFailures>
type RejectArgs = [code: 'notObject', payload: ObjectFailures['notObject']] | [code: 'missingKey', payload: ObjectFailures['missingKey']]
function rejectObject(...args: RejectArgs): Failure<Issues<OwnCause>> {
	return args[0] === 'notObject' ? projectedFailure('notObject', args[1]) : projectedFailure('missingKey', args[1])
}
function evaluate<O, C, S, F extends Failure<Issues<C | OwnCause>>>(
	value: unknown,
	keys: readonly (string | symbol)[],
	children: Readonly<Record<PropertyKey, (input: unknown) => Result<unknown, Issues<C>>>>,
	policy: Policy,
	accept: (output: O) => S,
	reject: (...args: RejectArgs) => F,
	rejectWith: (issues: Issues<C | OwnCause>) => F,
): S | F {
	if (!isObjectValue(value))
		return reject('notObject', { value })
	const r = validateDeclaredFields<C | OwnCause>(value, keys, children, key => reject('missingKey', { key }).error, policy)
	return r.ok ? accept(r.value as O) : rejectWith(r.error)
}
const objectFactory = /* @__PURE__ */ defineValidationStepFactory('object', { mode: 'sync' })
	.description('Validate declared own properties')
	.contract<ObjectContract>()
	.failureDocs({ notObject: { description: 'Expected a non-array object' }, missingKey: { description: 'Missing required own property' } })
	.implement(({ step }) => <const A extends ObjectContract['params']>(...args: A) => {
		const [shape, policy = 'fail-fast'] = args
		requirePolicy(policy)
		const snapshot = normalizeObjectShape<A[0]>(shape)
		const keys = Reflect.ownKeys(snapshot)
		const configured = step<A>({ children: snapshot, execute: ({ value, success, fail, failWith, children }) => evaluate(value, keys, children, policy, success, fail, failWith) })
		return registerLowering(configured, (context) => {
			type C = Cause<A[0][keyof A[0]]>
			const entries: [PropertyKey, (value: unknown) => Result<unknown, Issues<C>>][] = []
			for (const key of keys) {
				const run = context.child(snapshot[key]!)
				if (!run)
					return undefined
				entries.push([key, run])
			}
			const children = Object.freeze(Object.fromEntries(entries))
			return value => evaluate(value, keys, children, policy, success<ShapeOutput<A[0]>>, rejectObject, failure)
		})
	})
	.build()
export const object = /* @__PURE__ */ reuseInternalChildHandles(objectFactory)
