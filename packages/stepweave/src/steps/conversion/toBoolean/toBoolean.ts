import { defineStepFactory } from '../../../index'

export const toBoolean = /* @__PURE__ */ defineStepFactory('toBoolean', { mode: 'sync' })
	.description('Convert with native Boolean truthiness.')
	.contract<{ input: unknown, output: boolean }>()
	.implement(({ step }) => () => step(({ value, success }) => success(Boolean(value))))
	.build()
