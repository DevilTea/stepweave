import type { Bound, Configured, Generic } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { AsMap, Maps, MapValueCallback, MapValueOutput, MK, MV } from '../callback-types'
import { defineStepFactory } from '../../../index'

interface MapValuesContract extends Generic<{ I: Maps, O: unknown }> {
	input: this['generics']['I']
	output: MapValueOutput<this['generics']['I'], this['generics']['O']>
	factory: <I extends Maps, O>(mapper: MapValueCallback<I, O>) => Configured<Bound<MapValuesContract, { I: I, O: O }>, 'sync'>
}
interface MapValuesFluent extends FluentOverride {
	method: <O>(mapper: MapValueCallback<AsMap<this['value']>, O>) => Next<this, MapValueOutput<AsMap<this['value']>, O>>
}
export const mapValues = /* @__PURE__ */ defineStepFactory('mapValues', { mode: 'sync' })
	.description('Map values without changing their keys.')
	.contract<MapValuesContract>()
	.implement(({ step }) => <I extends Maps, O>(mapper: MapValueCallback<I, O>, ...extra: never[]) => {
		if (extra.length || typeof mapper !== 'function')
			throw new TypeError('Expected callable value mapper')
		return step<{ I: I, O: O }>(({ value, success }) => {
			const entries = [...value] as [MK<I>, MV<I>][]
			return success(new Map(entries.map(([key, item], index) => [key, mapper(item, key, index, value)])) as MapValueOutput<Maps & I, O>)
		})
	})
	.fluentOverride<MapValuesFluent>()
	.build()
