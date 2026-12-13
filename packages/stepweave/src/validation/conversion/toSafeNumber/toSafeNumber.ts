import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

const minimum = -9007199254740991n
const maximum = 9007199254740991n
interface RangeFailure<V> { outOfSafeIntegerRange: { value: V, minimum: bigint, maximum: bigint } }
interface Contract extends ValidationContract, Dependent {
	input: bigint
	output: number
	failures: RangeFailure<this['currentInput']>
}
const toSafeNumberFactory = /* @__PURE__ */ defineValidationStepFactory('toSafeNumber', { mode: 'sync' })
	.description('Convert a bigint within the safe integer range to number.')
	.contract<Contract>()
	.failureDocs({ outOfSafeIntegerRange: { description: 'Bigint is outside the safe integer range' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => value < minimum || value > maximum ? fail('outOfSafeIntegerRange', { value, minimum, maximum }) : success(Number(value))))
	.build()
export const toSafeNumber = /* @__PURE__ */ bindInternalLeafHelpers(toSafeNumberFactory)
