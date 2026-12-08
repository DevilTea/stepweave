import { createStepFactory } from '../../../index'

export const toUppercase = /* @__PURE__ */ createStepFactory('toUppercase', { mode: 'sync' })
	.description('Converts a string to uppercase.')
	.interfaces<{ input: string, output: string }>()
	.implement(({ step }) => () => step(({ value, success }) => success(value.toUpperCase())))
	.done()
