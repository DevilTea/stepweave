import type { ObjectContract, ShapeOutput } from '../object-fields'
import { requirePolicy } from '../../../internal/visit'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { isObjectValue, normalizeObjectShape, validateDeclaredFields } from '../object-fields'

export const object = /* @__PURE__ */ defineValidationStepFactory('object', { mode: 'sync' })
	.description('Validate declared own properties')
	.contract<ObjectContract>()
	.failureDocs({ notObject: { description: 'Expected a non-array object' }, missingKey: { description: 'Missing required own property' } })
	.implement(({ step }) => <const A extends ObjectContract['params']>(...args: A) => {
		const [shape, policy = 'fail-fast'] = args
		requirePolicy(policy)
		const snapshot = normalizeObjectShape<A[0]>(shape)
		const keys = Reflect.ownKeys(snapshot)
		return step<A>({ children: snapshot, execute: ({ value, success, fail, failWith, children }) => {
			if (!isObjectValue(value))
				return fail('notObject', { value })
			const r = validateDeclaredFields(value, keys, children, key => fail('missingKey', { key }).error, policy)
			return r.ok ? success(r.value as ShapeOutput<A[0]>) : failWith(r.error)
		} })
	})
	.build()
