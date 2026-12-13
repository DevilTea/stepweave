import type { ArgumentsDependent, Failure, Output, Result, Step } from '../../index'
import type { Policy } from '../../internal/visit'
import type { Issues, ValidationContract } from '../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../shared'
import { failure, success } from '../../index'
import { listOwnKeys } from '../../internal/own-keys'
import { joinIssueGroups, prependPath } from '../../validation-authoring'
import { normalizeValidationChild } from '../shared'

export type ObjectShape = Readonly<Record<PropertyKey, ValidationChild>>
export type ShapeOutput<S extends ObjectShape> = { -readonly [K in keyof S]: Output<ChildStep<S[K]>> }
type ShapeCause<S extends ObjectShape> = Cause<S[keyof S]>
type DynamicChildren<C> = Readonly<Record<PropertyKey, Step<unknown, unknown, Issues<C>>>>
export interface ObjectFailures { notObject: { value: unknown }, missingKey: { key: PropertyKey } }
export interface ObjectContract extends ValidationContract, ArgumentsDependent {
	params: [shape: ObjectShape, policy?: Policy]
	input: unknown
	output: ShapeOutput<Extract<this['args'][0], ObjectShape>>
	failures: ObjectFailures
	children: DynamicChildren<ShapeCause<Extract<this['args'][0], ObjectShape>>>
}

function normalizeObjectShape<S extends ObjectShape>(shape: S): DynamicChildren<ShapeCause<S>> {
	// Each role accepts unknown and its cause is in the union of the shape's causes.
	return Object.freeze(Object.fromEntries(Reflect.ownKeys(shape)
		.map(key => [key, normalizeValidationChild(shape[key]!)]))) as DynamicChildren<ShapeCause<S>>
}

export function isObjectValue(value: unknown): value is object {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function writeObjectField(out: Record<PropertyKey, unknown>, key: PropertyKey, value: unknown, enumerable = true): void {
	Object.defineProperty(out, key, { value, enumerable, writable: true, configurable: true })
}

// The private key arrays belong to configured shapes. Cache only an
// immutable-by-convention template; each invocation receives a fresh copy.
const outputTemplates = new WeakMap<readonly (string | symbol)[], Record<PropertyKey, unknown>>()
function createDeclaredOutput(keys: readonly (string | symbol)[]): Record<PropertyKey, unknown> {
	let template = outputTemplates.get(keys)
	if (!template) {
		template = Object.fromEntries(keys.map(key => [key, undefined]))
		outputTemplates.set(keys, template)
	}
	return { ...template }
}

export type FieldHandle<C> = (value: unknown) => Result<unknown, Issues<C>>

// Field handles in key order, so each field indexes a list instead of
// looking its key up in the handle record. Handle records are frozen, and
// context-free calls reuse one record, so the list built for the last
// record is kept and rebuilt only when a different record arrives.
export function createFieldHandleList(keys: readonly (string | symbol)[]): <C>(children: Readonly<Record<PropertyKey, FieldHandle<C>>>) => readonly FieldHandle<C>[] {
	let record: object | undefined
	let list: readonly FieldHandle<any>[] = []
	return (children) => {
		if (children !== record) {
			list = keys.map(key => children[key]!)
			record = children
		}
		return list
	}
}

// Shared configuration of object, strictObject and looseObject: the frozen
// snapshot of normalized children, its keys in Reflect.ownKeys order and
// the field handle list for those keys. The key list is left unfrozen:
// freezing it changes its elements kind and slowed the field loop by about
// 11% on a flat object.
export function prepareObjectShape<S extends ObjectShape>(shape: S) {
	const snapshot = normalizeObjectShape(shape)
	const keys = listOwnKeys(snapshot)
	return { snapshot, keys, handles: createFieldHandleList(keys) }
}

export function validateDeclaredFields<C>(
	value: object,
	keys: readonly (string | symbol)[],
	handles: readonly FieldHandle<C>[],
	// The Step's own fail helper, passed as is so that no reporter closure is
	// allocated per call (Round 65); it is called only for a missing key.
	reject: (code: 'missingKey', payload: { key: PropertyKey }) => Failure<Issues<C>>,
	policy: Policy,
): Result<Record<PropertyKey, unknown>, Issues<C>> {
	// Copy own slots lazily before any writes. Even __proto__ and numeric
	// keys already exist as writable data properties on the fresh output.
	let out: Record<PropertyKey, unknown> | undefined
	let issues: [Issues<C>, ...Issues<C>[]] | undefined
	for (let index = 0; index < keys.length; index++) {
		const key = keys[index]!
		let group: Issues<C>
		if (!Object.hasOwn(value, key)) {
			group = prependPath(key, reject('missingKey', { key }).error)
		}
		else {
			const result = handles[index]!((value as Record<PropertyKey, unknown>)[key])
			if (result.ok) {
				if (!issues) {
					out ??= createDeclaredOutput(keys)
					out[key] = result.value
				}
				continue
			}
			group = prependPath(key, result.error)
		}
		// prependPath returns a fresh list, so a single group is already the
		// joined issue list and needs no copy (Round 66).
		if (policy === 'fail-fast')
			return failure(group)
		if (issues)
			issues.push(group)
		else
			issues = [group]
	}
	return issues ? failure(issues.length === 1 ? issues[0] : joinIssueGroups(issues)) : success(out ?? {})
}
