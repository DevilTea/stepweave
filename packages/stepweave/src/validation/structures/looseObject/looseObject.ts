import type { ObjectContract, ObjectShape, ShapeOutput } from '../object-fields'
import { reuseInternalChildHandles } from '../../../internal/core'
import { ownKeysOfCopy } from '../../../internal/own-keys'
import { requirePolicy } from '../../../internal/visit'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { createFieldHandleList, isObjectValue, normalizeObjectShape, validateDeclaredFields, writeObjectField } from '../object-fields'

type LooseOutput<S extends ObjectShape> = ShapeOutput<S> & Record<PropertyKey, unknown>
interface LooseObjectContract extends ObjectContract {
	output: LooseOutput<Extract<this['args'][0], ObjectShape>>
}
const looseObjectFactory = /* @__PURE__ */ defineValidationStepFactory('looseObject', { mode: 'sync' })
	.description('Validate declared own properties and preserve undeclared own values.')
	.contract<LooseObjectContract>()
	.failureDocs({ notObject: { description: 'Expected a non-array object' }, missingKey: { description: 'Missing required own property' } })
	.implement(({ step }) => <const A extends LooseObjectContract['params']>(...args: A) => {
		const [shape, policy = 'fail-fast'] = args
		requirePolicy(policy)
		const snapshot = normalizeObjectShape<A[0]>(shape)
		const keys = ownKeysOfCopy(snapshot)
		const known = new Set(keys)
		const handles = createFieldHandleList(keys)
		return step<A>({ children: snapshot, execute: ({ value, success, fail, failWith, children }) => {
			if (!isObjectValue(value))
				return fail('notObject', { value })
			const r = validateDeclaredFields(value, keys, handles(children), key => fail('missingKey', { key }).error, policy)
			if (!r.ok)
				return failWith(r.error)
			// Observe extras only on success, against the original receiver.
			for (const key of Reflect.ownKeys(value)) {
				if (known.has(key))
					continue
				const descriptor = Object.getOwnPropertyDescriptor(value, key)
				if (descriptor)
					writeObjectField(r.value, key, Reflect.get(value, key), descriptor.enumerable)
			}
			return success(r.value as LooseOutput<A[0]>)
		} })
	})
	.build()
// Like object, the kernel keeps child handles internal and returns a Result
// minted by its helpers, so context-free calls can bind the handles once.
export const looseObject = /* @__PURE__ */ reuseInternalChildHandles(looseObjectFactory)
