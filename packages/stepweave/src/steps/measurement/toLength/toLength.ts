import type { Dependent } from '../../../index'
import { defineStepFactory } from '../../../index'

interface MeasurementContract extends Dependent {
	input: { length: number }
	output: this['currentInput'] extends { length: infer N extends number } ? N : number
}
export const toLength = /* @__PURE__ */ defineStepFactory('toLength', { mode: 'sync' })
	.description('Read the numeric length property.')
	.contract<MeasurementContract>()
	.dependent()
	.implement(({ step }) => () => step(({ value, success }) => success(value.length as Parameters<typeof success>[0])))
	.build()
