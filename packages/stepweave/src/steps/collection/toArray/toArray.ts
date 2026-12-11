import type { Dependent } from '../../../index'
import { defineStepFactory } from '../../../index'

type ArrayOutput<T> = T extends Iterable<infer E> ? E[] : never
interface ArrayContract extends Dependent {
	input: Iterable<unknown>
	output: ArrayOutput<this['currentInput']>
}
export const toArray = /* @__PURE__ */ defineStepFactory('toArray', { mode: 'sync' })
	.description('Collect a finite synchronous iterable into an array.')
	.contract<ArrayContract>()
	.dependent()
	.implement(({ step }) => () => step(({ value, success }) => success([...value] as Parameters<typeof success>[0])))
	.build()
