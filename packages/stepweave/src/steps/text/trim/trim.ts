import { defineStepFactory } from '../../../index'

export const trim = /* @__PURE__ */ defineStepFactory('trim', { mode: 'sync' })
	.description('Trim surrounding whitespace.')
	.contract<{ input: string, output: string }>()
	.implement(({ step }) => () => step(({ value, success }) => success(value.trim())))
	.build()
