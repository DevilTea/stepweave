import type { Dependent } from '../../../index'
import type { Collection, Entries } from '../shared'
import { defineStepFactory } from '../../../index'

interface ProjectionContract extends Dependent {
	input: Collection
	output: Entries<this['currentInput']>
}
export const toEntries = /* @__PURE__ */ defineStepFactory('toEntries', { mode: 'sync' })
	.description('Collect native collection entries into an array.')
	.contract<ProjectionContract>()
	.dependent()
	.implement(({ step }) => () => step(({ value, success }) => success([...value.entries()] as Parameters<typeof success>[0])))
	.build()
