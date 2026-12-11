import type { Bound, Configured, Generic } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import { defineStepFactory } from '../../../index'

type Arrays = readonly unknown[]
type SortItem<I> = I extends readonly(infer T)[] ? T : never
type SortOutput<I> = I extends readonly(infer T)[] ? T[] : never
type Compare<I extends Arrays> = (a: SortItem<I>, b: SortItem<I>) => number
interface SortContract extends Generic<{ I: Arrays }> {
	input: this['generics']['I']
	output: SortOutput<this['generics']['I']>
	factory: <I extends Arrays>(compare?: Compare<I>) => Configured<Bound<SortContract, { I: I }>, 'sync'>
}
interface SortFluent extends FluentOverride {
	method: (compare?: Compare<Extract<this['value'], Arrays>>) => Next<this, SortOutput<this['value']>>
}
export const toSorted = /* @__PURE__ */ defineStepFactory('toSorted', { mode: 'sync' })
	.description('Return a sorted copy of an array.')
	.contract<SortContract>()
	.implement(({ step }) => <I extends Arrays>(compare?: Compare<I>, ...extra: never[]) => {
		if (extra.length || (compare !== undefined && typeof compare !== 'function'))
			throw new TypeError('Expected callable comparator')
		const checked = compare === undefined
			? undefined
			: (a: SortItem<I>, b: SortItem<I>) => {
					const result = compare(a, b)
					if (typeof result !== 'number')
						throw new TypeError('Comparator must return number')
					return result
				}
		return step<{ I: I }>(({ value, success }) => {
			const native = (Array.prototype as { toSorted?: (this: readonly SortItem<I>[], compare?: Compare<I>) => SortItem<I>[] }).toSorted
			if (typeof native === 'function')
				return success(native.call(value as readonly SortItem<I>[], checked) as SortOutput<Arrays & I>)
			const items: SortItem<I>[] = []
			const length = value.length
			for (let i = 0; i < length; i++)items.push(value[i] as SortItem<I>)
			return success(items.sort(checked) as SortOutput<Arrays & I>)
		})
	})
	.fluentOverride<SortFluent>()
	.build()
