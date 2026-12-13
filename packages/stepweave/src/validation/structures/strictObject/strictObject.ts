import type { ObjectContract, ObjectFailures, ShapeOutput } from '../object-fields'
import { reuseInternalChildHandles } from '../../../internal/core'
import { ownKeysOfCopy } from '../../../internal/own-keys'
import { requirePolicy } from '../../../internal/visit'
import { defineValidationStepFactory, joinIssueGroups } from '../../../validation-authoring'
import { createFieldHandleList, isObjectValue, normalizeObjectShape, validateDeclaredFields } from '../object-fields'

interface StrictObjectFailures extends ObjectFailures {
	unexpectedKeys: { keys: readonly (string | symbol)[], expectedKeys: readonly (string | symbol)[] }
}
interface StrictObjectContract extends ObjectContract {
	failures: StrictObjectFailures
}

const strictObjectFactory = /* @__PURE__ */ defineValidationStepFactory('strictObject', { mode: 'sync' })
	.description('Validate declared own properties and reject undeclared own keys.')
	.contract<StrictObjectContract>()
	.failureDocs({ notObject: { description: 'Expected a non-array object' }, missingKey: { description: 'Missing required own property' }, unexpectedKeys: { description: 'Undeclared own properties' } })
	.implement(({ step }) => <const A extends StrictObjectContract['params']>(...args: A) => {
		const [shape, policy = 'fail-fast'] = args
		requirePolicy(policy)
		const snapshot = normalizeObjectShape<A[0]>(shape)
		const keys = Object.freeze(ownKeysOfCopy(snapshot))
		const known = new Set(keys)
		const handles = createFieldHandleList(keys)
		return step<A>({ children: snapshot, execute: ({ value, success, fail, failWith, children }) => {
			if (!isObjectValue(value))
				return fail('notObject', { value })
			const extras = Reflect.ownKeys(value)
				.filter(key => !known.has(key))
			const unexpected = extras.length ? fail('unexpectedKeys', { keys: Object.freeze(extras), expectedKeys: keys }) : undefined
			if (unexpected && policy === 'fail-fast')
				return unexpected
			const r = validateDeclaredFields(value, keys, handles(children), key => fail('missingKey', { key }).error, policy)
			if (unexpected)
				return r.ok ? unexpected : failWith(joinIssueGroups([unexpected.error, r.error]))
			return r.ok ? success(r.value as ShapeOutput<A[0]>) : failWith(r.error)
		} })
	})
	.build()
// Like object, the kernel keeps child handles internal and returns a Result
// minted by its helpers, so context-free calls can bind the handles once.
export const strictObject = /* @__PURE__ */ reuseInternalChildHandles(strictObjectFactory)
