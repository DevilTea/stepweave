import { defineStepFactory } from '../../../index'

export const toLowercase = /* @__PURE__ */ defineStepFactory('toLowercase', { mode: 'sync' })
	.description('Convert a string to lowercase.')
	.contract<{ input: string, output: string }>()
	.implement(({ step }) => () => step(({ value, success }) => success(value.toLowerCase())))
	.build()
