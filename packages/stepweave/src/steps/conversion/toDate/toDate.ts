import { defineStepFactory } from '../../../index'

export const toDate = /* @__PURE__ */ defineStepFactory('toDate', { mode: 'sync' })
	.description('Construct a Date with native semantics.')
	.contract<{ input: string | number, output: Date }>()
	.implement(({ step }) => () => step(({ value, success }) => success(new Date(value))))
	.build()
