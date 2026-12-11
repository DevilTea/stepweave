import type { Dependent } from '../../../index'
import type { Collection, Values } from '../shared'
import { defineStepFactory } from '../../../index'

interface ProjectionContract extends Dependent {
	input: Collection
	output: Values<this['currentInput']>
}
export const toValues = /* @__PURE__ */ defineStepFactory('toValues', { mode: 'sync' })
	.description('Collect native collection values into an array.')
	.contract<ProjectionContract>()
	.dependent()
	.implement(({ step }) => () => step(({ value, success }) => success([...value.values()] as Parameters<typeof success>[0])))
	.build()
