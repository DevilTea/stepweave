import type { Bound, Configured, ErrorOf, Generic, Output, Result, Step } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { Policy } from '../../../internal/visit'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import type { Marker } from '../shared'
import { failure } from '../../../index'
import { visitIndexed } from '../../../internal/visit'
import { defineValidationStepFactory, flattenIssues, prependPath } from '../../../validation-authoring'
import { normalizeValidationChild } from '../../shared'
import { claim, pair } from '../shared'

type ChildOutput<S> = Output<ChildStep<S>>
function snapshotMap(value: unknown): [unknown, unknown][] | undefined {
	let iterator: IterableIterator<[unknown, unknown]>
	try {
		iterator = Map.prototype.entries.call(value)
	}
	catch { return undefined }
	return Array.from(iterator)
}
function project<O, C>(index: number, role: 'key' | 'value', result: Result<O, Issues<C>>) {
	return result.ok ? result : failure(prependPath(index, prependPath(role, result.error)))
}
interface PairShape<K extends ValidationChild = ValidationChild, V extends ValidationChild = ValidationChild> { readonly key: K, readonly value: V }
type PairKids<K, V, C> = Readonly<{ key: Step<unknown, K, Issues<C>>, value: Step<unknown, V, Issues<C>> }>
interface DuplicateMapKey<K> { value: Map<unknown, unknown>, firstKey: unknown, key: unknown, transformedKey: K, firstIndex: number, index: number }
interface MapFailures<K> { notMap: { value: unknown }, duplicateTransformedKey: DuplicateMapKey<K> }
interface MapContract extends ValidationContract, Generic<{ K: unknown, V: unknown, C: unknown }> {
	input: unknown
	output: Map<this['generics']['K'], this['generics']['V']>
	failures: MapFailures<this['generics']['K']>
	children: PairKids<this['generics']['K'], this['generics']['V'], this['generics']['C']>
	factory: <const S extends PairShape>(shape: S, policy?: Policy) => MapStep<S>
}
type MapStep<S extends PairShape> = Configured<Bound<MapContract, { K: ChildOutput<S['key']>, V: ChildOutput<S['value']>, C: Cause<S['key'] | S['value']> }>, 'sync'>
interface MapFluent extends FluentOverride { method: <const S extends PairShape>(shape: S, policy?: Policy) => Next<this, Output<MapStep<S>>, ErrorOf<MapStep<S>>> }
export const map = /* @__PURE__ */ defineValidationStepFactory('map', { mode: 'sync' })
	.description('Validate Map keys and values')
	.contract<MapContract>()
	.failureDocs({ notMap: { description: 'Expected Map' }, duplicateTransformedKey: { description: 'Duplicate transformed Map key' } })
	.implement(({ step }) => <const S extends PairShape>(shape: S, policy: Policy = 'fail-fast') => {
		type K = ChildOutput<S['key']>
		type V = ChildOutput<S['value']>
		type C = Cause<S['key'] | S['value']>
		return step<{ K: K, V: V, C: C }>({ children: { key: normalizeValidationChild(shape.key), value: normalizeValidationChild(shape.value) } as PairKids<K, V, C>, execute: ({ value, success, fail, failWith, children }) => {
			const items = snapshotMap(value)
			if (!items)
				return fail('notMap', { value })
			const out = new Map<K, V>()
			const seen = new Map<K, Marker<unknown>>()
			const visited = visitIndexed(items.length, (index) => {
				const [key, v] = items[index]!
				const p = pair(() => project(index, 'key', children.key(key)), () => project(index, 'value', children.value(v)), policy)
				if (!p.ok)
					return p
				const [k, next] = p.value
				const first = claim(seen, k, key, index)
				if (first)
					return failure(prependPath(index, prependPath('key', fail('duplicateTransformedKey', { value: value as Map<unknown, unknown>, firstKey: first.source, key, transformedKey: k, firstIndex: first.index, index }).error)))
				out.set(k, next)
				return { ok: true, value: undefined } as const
			}, policy)
			return visited.ok ? success(out) : failWith(flattenIssues(visited.error))
		} })
	})
	.fluentOverride<MapFluent>()
	.build()
