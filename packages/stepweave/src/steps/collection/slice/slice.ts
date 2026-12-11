import type { Dependent } from '../../../index'
import { defineStepFactory } from '../../../index'

type SliceOutput<T> = T extends string ? string : T extends readonly (infer E)[] ? E[] : never
interface SliceContract extends Dependent {
	params: [start?: number, end?: number]
	input: string | readonly unknown[]
	output: SliceOutput<this['currentInput']>
}
export const slice = /* @__PURE__ */ defineStepFactory('slice', { mode: 'sync' })
	.description('Slice a string or array without mutating it.')
	.contract<SliceContract>()
	.dependent()
	.implement(({ step }) => (...args) => {
		if (args.length > 2 || args.some(bound => bound !== undefined && typeof bound !== 'number'))
			throw new TypeError('slice() bounds must be numbers or undefined')
		return step(({ value, success }) => success(value.slice(...args) as Parameters<typeof success>[0]))
	})
	.build()
