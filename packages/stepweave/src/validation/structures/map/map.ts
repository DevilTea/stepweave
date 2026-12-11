import type { ArgumentsDependent, Output, Result, Step } from '../../../index'
import type { Policy } from '../../../internal/visit'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import type { Marker } from '../shared'
import { failure } from '../../../index'
import { requirePolicy, visitIndexed } from '../../../internal/visit'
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
type MapOutput<S extends PairShape> = Map<ChildOutput<S['key']>, ChildOutput<S['value']>>
type MapChildren<S extends PairShape> = PairKids<ChildOutput<S['key']>, ChildOutput<S['value']>, Cause<S['key' | 'value']>>
interface MapContract extends ValidationContract, ArgumentsDependent {
	params: [shape: PairShape, policy?: Policy]
	input: unknown
	output: MapOutput<Extract<this['args'][0], PairShape>>
	failures: MapFailures<ChildOutput<Extract<this['args'][0], PairShape>['key']>>
	children: MapChildren<Extract<this['args'][0], PairShape>>
}
export const map = /* @__PURE__ */ defineValidationStepFactory('map', { mode: 'sync' })
	.description('Validate Map keys and values')
	.contract<MapContract>()
	.failureDocs({ notMap: { description: 'Expected Map' }, duplicateTransformedKey: { description: 'Duplicate transformed Map key' } })
	.implement(({ step }) => <const A extends MapContract['params']>(...args: A) => {
		const [shape, policy = 'fail-fast'] = args
		requirePolicy(policy)
		type S = A[0]
		type K = ChildOutput<S['key']>
		type V = ChildOutput<S['value']>
		type C = Cause<S['key'] | S['value']>
		return step<A>({ children: { key: normalizeValidationChild(shape.key), value: normalizeValidationChild(shape.value) } as PairKids<K, V, C>, execute: ({ value, success, fail, failWith, children }) => {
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
	.build()
