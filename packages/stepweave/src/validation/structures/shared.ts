import type { Result } from '../../index'
import type { Policy } from '../../internal/visit'
import type { Issues } from '../../validation-authoring'
import { failure, success } from '../../index'
import { joinIssueGroups } from '../../validation-authoring'

export interface Marker<S> { source: S, index: number }

// The first successful insertion owns the key. Native Map implements SameValueZero.
export function claim<K, S>(seen: Map<K, Marker<S>>, key: K, source: S, index: number): Marker<S> | undefined {
	const first = seen.get(key)
	if (!first)
		seen.set(key, { source, index })
	return first
}
// For private stable snapshots, the index alone recovers the original owner.
export function claimIndex<K>(seen: Map<K, number>, key: K, index: number): number | undefined {
	const first = seen.get(key)
	if (first === undefined)
		seen.set(key, index)
	return first
}
export function pair<K, V, C>(
	key: () => Result<K, Issues<C>>,
	value: () => Result<V, Issues<C>>,
	policy: Policy,
): Result<[K, V], Issues<C>> {
	const k = key()
	if (!k.ok && policy === 'fail-fast')
		return k
	const v = value()
	if (!k.ok)
		return v.ok ? k : failure(joinIssueGroups([k.error, v.error]))
	return v.ok ? success([k.value, v.value]) : v
}
