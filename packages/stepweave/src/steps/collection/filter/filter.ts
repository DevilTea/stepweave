import type { Bound, Configured, Generic } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { AsItems, Guard, Item, ItemCallback, Items, Mapped } from '../callback-types'
import { defineStepFactory } from '../../../index'

interface FilterContract extends Generic<{ I: Items, O: unknown }> {
	input: this['generics']['I']
	output: Mapped<this['generics']['I'], this['generics']['O']>
	factory: {
		<I extends Items, N extends Item<I>>(predicate: Guard<I, N>): FilterStep<I, N>
		<I extends Items>(predicate: ItemCallback<I, boolean>): FilterStep<I, Item<I>>
	}
}
type FilterStep<I extends Items, O> = Configured<Bound<FilterContract, { I: I, O: O }>, 'sync'>
interface FilterMethod<S extends FluentOverride> {
	<N extends Item<AsItems<S['value']>>>(predicate: Guard<AsItems<S['value']>, N>): Next<S, Mapped<AsItems<S['value']>, N>>
	(predicate: ItemCallback<AsItems<S['value']>, boolean>): Next<S, Mapped<AsItems<S['value']>, Item<AsItems<S['value']>>>>
}
interface FilterFluent extends FluentOverride { method: FilterMethod<this> }
export const filter = /* @__PURE__ */ defineStepFactory('filter', { mode: 'sync' })
	.description('Filter array or Set items by a synchronous predicate.')
	.contract<FilterContract>()
	.implement(({ step }) => <I extends Items>(predicate: ItemCallback<I, boolean>, ...extra: never[]) => {
		if (extra.length || typeof predicate !== 'function')
			throw new TypeError('Expected callable predicate')
		const check = (item: Item<I>, index: number, source: I) => {
			const result = predicate(item, index, source)
			if (typeof result !== 'boolean')
				throw new TypeError('Predicate must return boolean')
			return result
		}
		return step<{ I: I, O: Item<I> }>(({ value, success }) => {
			const result = Array.isArray(value)
				? value.filter((item, index) => check(item, index, value))
				: new Set([...(value as ReadonlySet<Item<I>>)].filter((item, index) => check(item, index, value)))
			return success(result as Mapped<I, Item<I>>)
		})
	})
	.fluentOverride<FilterFluent>()
	.build()
