import { defineStepFactory } from '../../../index'

export const trimStart = /* @__PURE__ */ defineStepFactory('trimStart', { mode: 'sync' })
	.description('Trim leading whitespace.')
	.contract<{ input: string, output: string }>()
	.implement(({ step }) => () => step(({ value, success }) => success(value.trimStart())))
	.build()
