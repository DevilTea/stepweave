import type { Bound, Configured, ErrorOf, Generic } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { AsMap, MapKeyCallback, MapKeyOutput, Maps, MK, MV } from '../../../steps/collection/callback-types'
import type { ValidationContract } from '../../../validation-authoring'
import type { Marker } from '../../structures/shared'
import { defineValidationStepFactory, prependPath } from '../../../validation-authoring'
import { claim } from '../../structures/shared'

interface MapKeyFailures<I, O> { duplicateTransformedKey: { value: I, firstKey: MK<I>, key: MK<I>, transformedKey: O, firstIndex: number, index: number } }
interface MapKeysContract extends ValidationContract, Generic<{ I: Maps, O: unknown }> {
	input: this['generics']['I']
	output: MapKeyOutput<this['generics']['I'], this['generics']['O']>
	failures: MapKeyFailures<this['generics']['I'], this['generics']['O']>
	factory: <I extends Maps, O>(mapper: MapKeyCallback<I, O>) => MapKeysStep<I, O>
}
type MapKeysStep<I extends Maps, O> = Configured<Bound<MapKeysContract, { I: I, O: O }>, 'sync'>
interface MapKeysFluent extends FluentOverride {
	method: <O>(mapper: MapKeyCallback<AsMap<this['value']>, O>) => Next<this, MapKeyOutput<AsMap<this['value']>, O>, ErrorOf<MapKeysStep<AsMap<this['value']>, O>>>
}
export const mapKeys = /* @__PURE__ */ defineValidationStepFactory('mapKeys', { mode: 'sync' })
	.description('Map keys without overwriting transformed collisions.')
	.contract<MapKeysContract>()
	.failureDocs({ duplicateTransformedKey: { description: 'Duplicate key' } })
	.implement(({ step }) => <I extends Maps, O>(mapper: MapKeyCallback<I, O>, ...extra: never[]) => {
		if (extra.length || typeof mapper !== 'function')
			throw new TypeError('Expected callable key mapper')
		return step<{ I: I, O: O }>(({ value, success, fail, failWith }) => {
			const entries = [...value] as [MK<I>, MV<I>][]
			const out = new Map<O, MV<I>>()
			const seen = new Map<O, Marker<MK<I>>>()
			for (const [index, [key, item]] of entries.entries()) {
				const transformedKey = mapper(key, item, index, value)
				const first = claim(seen, transformedKey, key, index)
				if (first)
					return failWith(prependPath(index, prependPath('key', fail('duplicateTransformedKey', { value, firstKey: first.source, key, transformedKey, firstIndex: first.index, index }).error)))
				out.set(transformedKey, item)
			}
			return success(out as MapKeyOutput<Maps & I, O>)
		})
	})
	.fluentOverride<MapKeysFluent>()
	.build()
