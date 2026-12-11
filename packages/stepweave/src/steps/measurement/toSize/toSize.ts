import type { Dependent } from '../../../index'
import { defineStepFactory } from '../../../index'

interface MeasurementContract extends Dependent {
	input: { size: number }
	output: this['currentInput'] extends { size: infer N extends number } ? N : number
}
export const toSize = /* @__PURE__ */ defineStepFactory('toSize', { mode: 'sync' })
	.description('Read the numeric size property.')
	.contract<MeasurementContract>()
	.dependent()
	.implement(({ step }) => () => step(({ value, success }) => success(value.size as Parameters<typeof success>[0])))
	.build()
