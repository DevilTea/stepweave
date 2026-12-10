import type { Bound, Configured, ErrorOf, Generic, Output, Result, Step } from '../../../index'
import type { EvidenceOf } from '../../../internal/core'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { Policy } from '../../../internal/visit'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import { failure, success } from '../../../index'
import { visitIndexed } from '../../../internal/visit'
import { createValidationStepFactory, flattenIssues, prependPath } from '../../../validation-authoring'
import { normalizeValidationChild } from '../../shared'

type ChildOutput<S> = Output<ChildStep<S>>
interface Marker<S> { source: S, index: number }

// The first successful insertion owns the key. Native Map implements SameValueZero.
function claim<K, S>(seen: Map<K, Marker<S>>, key: K, source: S, index: number): Marker<S> | undefined {
	const first = seen.get(key)
	if (!first)
		seen.set(key, { source, index })
	return first
}
function pair<K, V, C>(
	key: () => Result<K, Issues<C>>,
	value: () => Result<V, Issues<C>>,
	policy: Policy,
): Result<[K, V], Issues<C>> {
	const k = key()
	if (!k.ok && policy === 'fail-fast')
		return k
	const v = value()
	if (!k.ok)
		return v.ok ? k : failure(flattenIssues([k.error, v.error]))
	return v.ok ? success([k.value, v.value]) : v
}
interface RecordShape { readonly key: ValidationChild<PropertyKey>, readonly value: ValidationChild, readonly requiredKeys?: readonly PropertyKey[] }
type PairKids<K, V, C> = Readonly<{ key: Step<unknown, K, Issues<C>>, value: Step<unknown, V, Issues<C>> }>
type RequiredPart<K extends PropertyKey> = K extends unknown ? Record<never, never> extends Record<K, never> ? never : K : never
type Canonical<K extends PropertyKey> = K extends number ? `${K}` : K
type IsUnion<T, U = T> = T extends unknown ? [U] extends [T] ? false : true : never
type Concrete<K extends PropertyKey> = [K] extends [never] ? false : [K] extends [RequiredPart<K>] ? true extends IsUnion<K> ? false : true : false
type ConcreteTuple<A extends readonly PropertyKey[], I extends unknown[] = []> = number extends A['length'] ? false : true extends IsUnion<A> ? false : true extends IsUnion<A['length']> ? false : I['length'] extends A['length'] ? true : Concrete<A[I['length']]> extends true ? ConcreteTuple<A, [...I, unknown]> : false
type KeyOf<S extends RecordShape> = Extract<ChildOutput<S['key']>, PropertyKey>
type CheckMembers<S extends RecordShape, A extends readonly PropertyKey[]> = ConcreteTuple<A> extends true ? [Canonical<RequiredPart<KeyOf<S>>>] extends [Canonical<A[number]>] ? [Canonical<A[number]>] extends [Canonical<RequiredPart<KeyOf<S>>>] ? unknown : never : never : never
type CheckWitness<S extends RecordShape> = 'requiredKeys' extends keyof S ? S extends { readonly requiredKeys: infer A extends readonly PropertyKey[] } ? CheckMembers<S, A> : never : EvidenceOf<S['key']> extends { readonly kind: 'stepweave.validation/finite-members', readonly members: infer A extends readonly PropertyKey[] } ? CheckMembers<S, A> : [RequiredPart<KeyOf<S>>] extends [never] ? unknown : never
type InvalidWitness<S extends RecordShape> = S extends unknown ? [CheckWitness<S>] extends [never] ? true : false : never
type Witness<S extends RecordShape> = true extends IsUnion<S> ? never : true extends InvalidWitness<S> ? never : unknown

type RecordOutput<K, V> = Record<Extract<K, PropertyKey>, V>
interface DuplicateRecordKey<K> { value: object, firstKey: PropertyKey, key: PropertyKey, transformedKey: K, canonicalKey: string | symbol, firstIndex: number, index: number }
interface RecordFailures<K> { notObject: { value: unknown }, missingKey: { key: PropertyKey }, duplicateTransformedKey: DuplicateRecordKey<K> }
interface RecordEvidence { readonly kind: 'stepweave.validation/record-required-keys', readonly members: readonly (string | symbol)[] }
interface RecordContract extends ValidationContract, Generic<{ K: unknown, V: unknown, C: unknown }> {
	input: unknown
	output: RecordOutput<this['generics']['K'], this['generics']['V']>
	readonly evidence: RecordEvidence
	failures: RecordFailures<this['generics']['K']>
	children: PairKids<this['generics']['K'], this['generics']['V'], this['generics']['C']>
	factory: <const S extends RecordShape>(shape: S & Witness<S>, policy?: Policy) => RecordStep<S>
}
type RecordStep<S extends RecordShape> = Configured<Bound<RecordContract, { K: Extract<ChildOutput<S['key']>, PropertyKey>, V: ChildOutput<S['value']>, C: Cause<S['key'] | S['value']> }>, 'sync'>
interface RecordFluent extends FluentOverride { method: <const S extends RecordShape>(shape: S & Witness<S>, policy?: Policy) => Next<this, Output<RecordStep<S>>, ErrorOf<RecordStep<S>>, RecordEvidence> }
function canonicalKey(key: PropertyKey): string | symbol {
	if (typeof key !== 'string' && typeof key !== 'symbol' && typeof key !== 'number')
		throw new TypeError('Invalid record key')
	return typeof key === 'number' ? String(key) : key
}
function keyIssue<C>(source: PropertyKey, issues: Issues<C>): Issues<C> {
	const [first, ...rest] = prependPath(source, issues)
	const annotate = (i: typeof first) => ({ ...i, provenance: [{ kind: 'record-key' as const }, ...(i.provenance ?? [])] })
	return [annotate(first), ...rest.map(annotate)]
}
export const record = /* @__PURE__ */ createValidationStepFactory('record', { mode: 'sync' })
	.description('Validate record keys and values')
	.interfaces<RecordContract>()
	.failures({ notObject: { description: 'Expected a non-array object' }, missingKey: { description: 'Missing record key' }, duplicateTransformedKey: { description: 'Duplicate transformed record key' } })
	.implement(({ step }) => <const S extends RecordShape>(shape: S, policy: Policy = 'fail-fast') => {
		type K = Extract<ChildOutput<S['key']>, PropertyKey>
		type V = ChildOutput<S['value']>
		type C = Cause<S['key'] | S['value']>
		const keyChild = normalizeValidationChild(shape.key)
		const evidence = keyChild.definition.evidence as { kind: string, members?: readonly PropertyKey[] } | undefined
		const members = 'requiredKeys' in shape ? shape.requiredKeys : evidence?.kind === 'stepweave.validation/finite-members' ? evidence.members : []
		if (!Array.isArray(members))
			throw new TypeError('Expected a dense requiredKeys array')
		const destinations = new Set<string | symbol>()
		for (let index = 0; index < members.length; index++) {
			if (!Object.hasOwn(members, index))
				throw new TypeError('Expected a dense requiredKeys array')
			destinations.add(canonicalKey(members[index]!))
		}
		const requiredKeys = Object.freeze([...destinations])
		return step<{ K: K, V: V, C: C }>({ evidence: Object.freeze({ kind: 'stepweave.validation/record-required-keys', members: requiredKeys }), children: { key: keyChild, value: normalizeValidationChild(shape.value) } as PairKids<K, V, C>, execute: ({ value, success, fail, failWith, children }) => {
			if (typeof value !== 'object' || value === null || Array.isArray(value))
				return fail('notObject', { value })
			const keys = Reflect.ownKeys(value)
				.filter(k => Object.prototype.propertyIsEnumerable.call(value, k))
			const out = {} as RecordOutput<K, V>
			const seen = new Map<string | symbol, Marker<PropertyKey>>()
			const encountered = new Set<string | symbol>()
			const visited = visitIndexed(keys.length, (index) => {
				const key = keys[index]!
				const p = pair(() => {
					const r = children.key(key)
					if (!r.ok)
						return failure(keyIssue(key, r.error))
					encountered.add(canonicalKey(r.value))
					return r
				}, () => {
					if (!Object.hasOwn(value, key))
						return failure(prependPath(key, fail('missingKey', { key }).error))
					const r = children.value((value as Record<PropertyKey, unknown>)[key])
					return r.ok ? r : failure(prependPath(key, r.error))
				}, policy)
				if (!p.ok)
					return p
				const [k, next] = p.value
				const canonical = canonicalKey(k)
				const first = claim(seen, canonical, key, index)
				if (first)
					return failure(keyIssue(key, fail('duplicateTransformedKey', { value, firstKey: first.source, key, transformedKey: k, canonicalKey: canonical, firstIndex: first.index, index }).error))
				Object.defineProperty(out, canonical, { value: next, enumerable: true, writable: true, configurable: true })
				return { ok: true, value: undefined } as const
			}, policy)
			if (!visited.ok && policy === 'fail-fast')
				return failWith(flattenIssues(visited.error))
			const missing = visitIndexed(requiredKeys.length, (index) => {
				const key = requiredKeys[index]!
				return encountered.has(key) ? { ok: true, value: undefined } as const : failure(prependPath(key, fail('missingKey', { key }).error))
			}, policy)
			if (!visited.ok)
				return failWith(flattenIssues(missing.ok ? visited.error : [visited.error[0], ...visited.error.slice(1), ...missing.error]))
			return missing.ok ? success(out) : failWith(flattenIssues(missing.error))
		} })
	})
	.fluent<RecordFluent>()
	.done()
