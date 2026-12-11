import type { ArgumentsDependent, Output, Result, Step } from '../../index'
import type { Policy } from '../../internal/visit'
import type { Issues, ValidationContract } from '../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../shared'
import { failure, success } from '../../index'
import { flattenIssues, prependPath } from '../../validation-authoring'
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

export function normalizeObjectShape<S extends ObjectShape>(shape: S): DynamicChildren<ShapeCause<S>> {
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

export function validateDeclaredFields<C>(
	value: object,
	keys: readonly (string | symbol)[],
	children: Readonly<Record<PropertyKey, (value: unknown) => Result<unknown, Issues<C>>>>,
	missing: (key: PropertyKey) => Issues<C>,
	policy: Policy,
): Result<Record<PropertyKey, unknown>, Issues<C>> {
	// Create own staging slots only on success; writes cannot hit inherited
	// numeric setters, and fromEntries creates own data properties.
	let entries: [PropertyKey, unknown][] | undefined
	let issues: [Issues<C>, ...Issues<C>[]] | undefined
	for (let index = 0; index < keys.length; index++) {
		const key = keys[index]!
		let group: Issues<C>
		if (!Object.hasOwn(value, key)) {
			group = prependPath(key, missing(key))
		}
		else {
			const result = children[key]!((value as Record<PropertyKey, unknown>)[key])
			if (result.ok) {
				if (!issues) {
					entries ??= keys.map(key => [key, undefined])
					entries[index]![1] = result.value
				}
				continue
			}
			group = prependPath(key, result.error)
		}
		if (policy === 'fail-fast')
			return failure(flattenIssues([group]))
		if (issues)
			issues.push(group)
		else
			issues = [group]
	}
	return issues ? failure(flattenIssues(issues)) : success(entries ? Object.fromEntries(entries) : {})
}
