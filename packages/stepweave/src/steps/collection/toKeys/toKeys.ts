import type { Dependent } from '../../../index'
import type { Collection, Keys } from '../shared'
import { defineStepFactory } from '../../../index'

interface ProjectionContract extends Dependent {
	input: Collection
	output: Keys<this['currentInput']>
}
export const toKeys = /* @__PURE__ */ defineStepFactory('toKeys', { mode: 'sync' })
	.description('Collect native collection keys into an array.')
	.contract<ProjectionContract>()
	.dependent()
	.implement(({ step }) => () => step(({ value, success }) => success([...value.keys()] as Parameters<typeof success>[0])))
	.build()
