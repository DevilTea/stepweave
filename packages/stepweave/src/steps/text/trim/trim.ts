import { createStepFactory } from '../../../index'

export const trim = /* @__PURE__ */ createStepFactory('trim', { mode: 'sync' })
	.description('Trim surrounding whitespace.')
	.interfaces<{ input: string, output: string }>()
	.implement(({ step }) => () => step(({ value, success }) => success(value.trim())))
	.done()
