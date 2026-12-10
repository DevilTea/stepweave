import { defineStepFactory } from '../../../index'

export const trimEnd = /* @__PURE__ */ defineStepFactory('trimEnd', { mode: 'sync' })
	.description('Trim trailing whitespace.')
	.contract<{ input: string, output: string }>()
	.implement(({ step }) => () => step(({ value, success }) => success(value.trimEnd())))
	.build()
