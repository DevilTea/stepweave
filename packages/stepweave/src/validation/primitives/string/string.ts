import type { ValidationContract } from '../../../validation-authoring'
import { success } from '../../../index'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { registerLowering } from '../../../internal/lowering'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { projectedFailure } from '../../lowering'

interface NotText { notText: { value: unknown } }
interface Text extends ValidationContract { input: unknown, output: string, failures: NotText }
function evaluate<S, F>(value: unknown, accept: (value: string) => S, reject: (code: 'notText', payload: { value: unknown }) => F): S | F {
	return typeof value === 'string' ? accept(value) : reject('notText', { value })
}
const stringFactory = /* @__PURE__ */ defineValidationStepFactory('string', { mode: 'sync' })
	.description('String')
	.contract<Text>()
	.failureDocs({ notText: { description: 'Expected string' } })
	.implement(({ step }) => () => registerLowering(step(({ value, success, fail }) => evaluate(value, success, fail)), () => value => evaluate(value, success, projectedFailure)))
	.build()
export const string = /* @__PURE__ */ bindInternalLeafHelpers(stringFactory)
