import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface StringifyFailure<V> {
	unserializable: { value: V }
	serializationFailed: { value: V, error: unknown }
}
interface StringifyJSONContract extends ValidationContract, Dependent {
	input: unknown
	output: string
	failures: StringifyFailure<this['currentInput']>
}
const stringifyJSONFactory = /* @__PURE__ */ defineValidationStepFactory('stringifyJSON', { mode: 'sync' })
	.description('Serialize a value with native JSON.stringify semantics.')
	.contract<StringifyJSONContract>()
	.failureDocs({ unserializable: { description: 'JSON.stringify returned undefined' }, serializationFailed: { description: 'JSON.stringify threw an error' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => {
		let text: string | undefined
		try {
			text = JSON.stringify(value)
		}
		catch (error) {
			return fail('serializationFailed', { value, error })
		}
		return text === undefined ? fail('unserializable', { value }) : success(text)
	}))
	.build()
export const stringifyJSON = /* @__PURE__ */ bindInternalLeafHelpers(stringifyJSONFactory)
