import { defineStepFactory, success } from '../../../index'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { registerLowering } from '../../../internal/lowering'

function evaluate(value: string): string {
	return value.trim()
}
const trimFactory = /* @__PURE__ */ defineStepFactory('trim', { mode: 'sync' })
	.description('Trim surrounding whitespace.')
	.contract<{ input: string, output: string }>()
	.implement(({ step }) => () => registerLowering(step(({ value, success }) => success(evaluate(value))), () => value => success(evaluate(value))))
	.build()
export const trim = /* @__PURE__ */ bindInternalLeafHelpers(trimFactory)
