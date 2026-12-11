import type { ValidationContract } from '../../../validation-authoring'
import { success } from '../../../index'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { registerLowering } from '../../../internal/lowering'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { projectedFailure } from '../../lowering'

interface NumberFailure { notNumber: { value: unknown } }
interface NumberContract extends ValidationContract { input: unknown, output: number, failures: NumberFailure }
function evaluate<S, F>(value: unknown, accept: (value: number) => S, reject: (code: 'notNumber', payload: { value: unknown }) => F): S | F {
	return typeof value === 'number' ? accept(value) : reject('notNumber', { value })
}
const numberFactory = /* @__PURE__ */ defineValidationStepFactory('number', { mode: 'sync' })
	.description('Number')
	.contract<NumberContract>()
	.failureDocs({ notNumber: { description: 'Expected number' } })
	.implement(({ step }) => () => registerLowering(step(({ value, success, fail }) => evaluate(value, success, fail)), () => value => evaluate(value, success, projectedFailure)))
	.build()
export const number = /* @__PURE__ */ bindInternalLeafHelpers(numberFactory)
