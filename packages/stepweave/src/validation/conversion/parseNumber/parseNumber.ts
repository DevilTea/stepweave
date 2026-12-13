import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface ParseFailure<V> { invalidNumberText: { value: V } }
interface Contract extends ValidationContract, Dependent {
	input: string
	output: number
	failures: ParseFailure<this['currentInput']>
}
const parseNumberFactory = /* @__PURE__ */ defineValidationStepFactory('parseNumber', { mode: 'sync' })
	.description('Parse nonblank text into a finite number.')
	.contract<Contract>()
	.failureDocs({ invalidNumberText: { description: 'Invalid number text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => {
		const parsed = Number(value)
		return value.trim() !== '' && Number.isFinite(parsed) ? success(parsed) : fail('invalidNumberText', { value })
	}))
	.build()
export const parseNumber = /* @__PURE__ */ bindInternalLeafHelpers(parseNumberFactory)
