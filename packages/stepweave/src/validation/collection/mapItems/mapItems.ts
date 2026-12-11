import type { Bound, Configured, ErrorOf, Generic } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { AsItems, Item, ItemCallback, Items, Mapped } from '../../../steps/collection/callback-types'
import type { ValidationContract } from '../../../validation-authoring'
import type { Marker } from '../../structures/shared'
import { factoryMode, getOperationIdentity, registerOperationFactory } from '../../../internal/core'
import { defineValidationStepFactory, prependPath } from '../../../validation-authoring'
import { claim } from '../../structures/shared'

type Dup = 'reject' | 'dedupe'
interface Settings { readonly onDuplicate?: Dup }
type Option<I> = [Extract<I, readonly unknown[]>] extends [never] ? [I] extends [ReadonlySet<unknown>] ? Settings : never : never
type Duplicate<A> = [A] extends [[{ readonly onDuplicate: 'dedupe' }]] ? 'dedupe' : Dup
type SetInput<I> = I extends readonly unknown[] ? never : I extends ReadonlySet<unknown> ? I : never
type SetItem<I> = Item<SetInput<I>>
type MapFailures<I, O, D> = [I] extends [readonly unknown[]] ? Record<never, never>
	: [D] extends ['dedupe'] ? Record<never, never> : {
			duplicateTransformedItem: { value: SetInput<I>, firstItem: SetItem<I>, item: SetItem<I>, transformedItem: O, firstIndex: number, index: number }
		}
interface MapContract extends ValidationContract, Generic<{ I: Items, O: unknown, D: Dup }> {
	input: this['generics']['I']
	output: Mapped<this['generics']['I'], this['generics']['O']>
	failures: MapFailures<this['generics']['I'], this['generics']['O'], this['generics']['D']>
	factory: <I extends Items, O, const A extends [options?: Option<I> | undefined] = [options?: Option<I> | undefined]>(mapper: ItemCallback<I, O>, ...options: A) => MapStep<I, O, Duplicate<A>>
}
type MapStep<I extends Items, O, D extends Dup> = Configured<Bound<MapContract, { I: I, O: O, D: D }>, 'sync'>
interface MapFluent extends FluentOverride {
	method: <O, const A extends [options?: Option<AsItems<this['value']>> | undefined] = [options?: Option<AsItems<this['value']>> | undefined]>(mapper: ItemCallback<AsItems<this['value']>, O>, ...options: A) => Next<this, Mapped<AsItems<this['value']>, O>, ErrorOf<MapStep<AsItems<this['value']>, O, Duplicate<A>>>>
}
// Broad implementation includes duplicate failure
// Narrow factory return justified
// by the runtime receiver and literal dedupe switch, following the existing set pattern.
const normalizedMapItems = /* @__PURE__ */ defineValidationStepFactory('mapItems', { mode: 'sync' })
	.description('Map array or Set items, rejecting transformed Set collisions by default.')
	.contract<MapContract>()
	.failureDocs({ duplicateTransformedItem: { description: 'Duplicate mapped item' } })
	.implement(({ step }) => <I extends Items, O, const A extends [options?: Option<I> | undefined] = [options?: Option<I> | undefined]>(mapper: ItemCallback<I, O>, ...options: A) => {
		if (typeof mapper !== 'function')
			throw new TypeError('Expected callable item mapper')
		const dedupe = options[0]?.onDuplicate === 'dedupe'
		const configured = step<{ I: Items, O: O, D: Dup }>(({ value, success, fail, failWith }) => {
			if (Array.isArray(value)) {
				if (options[0] !== undefined)
					throw new TypeError('Set options require a Set receiver')
				return success(value.map((item, index) => mapper(item, index, value as unknown as I)))
			}
			const source = value as ReadonlySet<Item<I>>
			const out = new Set<O>()
			const seen = dedupe ? undefined : new Map<O, Marker<Item<I>>>()
			for (const [index, item] of [...source].entries()) {
				const transformedItem = mapper(item, index, value as I)
				const first = seen ? claim(seen, transformedItem, item, index) : undefined
				if (first)
					return failWith(prependPath(index, fail('duplicateTransformedItem', { value: source, firstItem: first.source, item, transformedItem, firstIndex: first.index, index }).error))
				out.add(transformedItem)
			}
			return success(out)
		})
		return configured as unknown as MapStep<I, O, Duplicate<A>>
	})
	.fluentOverride<MapFluent>()
	.build()

function createMapItemsFactory() {
	const identity = getOperationIdentity(normalizedMapItems)
	if (!identity)
		throw new TypeError('Unregistered normalized factory')
	const configure = (...args: unknown[]) => {
		if (args.length < 1 || args.length > 2 || typeof args[0] !== 'function')
			throw new TypeError('Expected mapper and optional Set options')
		const mapper = args[0] as ItemCallback<Items, unknown>
		const options = args[1]
		if (options === undefined)
			return normalizedMapItems(mapper)
		if (typeof options !== 'object' || options === null || Array.isArray(options))
			throw new TypeError('Invalid Set options')
		const { onDuplicate = 'reject' } = options as Settings
		if (onDuplicate !== 'reject' && onDuplicate !== 'dedupe')
			throw new TypeError('Invalid Set duplicate policy')
		return normalizedMapItems(mapper as ItemCallback<ReadonlySet<unknown>, unknown>, Object.freeze({ onDuplicate }))
	}
	return registerOperationFactory(Object.defineProperty(configure, factoryMode, { value: normalizedMapItems[factoryMode] }) as unknown as typeof normalizedMapItems, identity)
}
export const mapItems = /* @__PURE__ */ createMapItemsFactory()
