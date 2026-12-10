import { defineStepFactory } from '../../../index'

export const toUppercase = /* @__PURE__ */ defineStepFactory('toUppercase', { mode: 'sync' })
	.description('Converts a string to uppercase.')
	.contract<{ input: string, output: string }>()
	.implement(({ step }) => () => step(({ value, success }) => success(value.toUpperCase())))
	.build()
