import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

/** Native JSON.parse output, including JavaScript number precision and range. */
export type JSONValue = null | boolean | number | string | JSONValue[] | { [key: string]: JSONValue }

interface ParseFailure<V> { invalidJSON: { value: V, error: unknown } }
interface ParseJSONContract extends ValidationContract, Dependent {
	input: string
	output: JSONValue
	failures: ParseFailure<this['currentInput']>
}
const parseJSONFactory = /* @__PURE__ */ defineValidationStepFactory('parseJSON', { mode: 'sync' })
	.description('Parse native JSON text into a JavaScript value.')
	.contract<ParseJSONContract>()
	.failureDocs({ invalidJSON: { description: 'JSON parsing failed' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => {
		let parsed: JSONValue
		try {
			parsed = JSON.parse(value) as JSONValue
		}
		catch (error) {
			return fail('invalidJSON', { value, error })
		}
		return success(parsed)
	}))
	.build()
export const parseJSON = /* @__PURE__ */ bindInternalLeafHelpers(parseJSONFactory)
