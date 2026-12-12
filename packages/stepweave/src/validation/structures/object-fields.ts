import type { ArgumentsDependent, Output, Result, Step } from '../../index'
import type { Policy } from '../../internal/visit'
import type { Issues, ValidationContract } from '../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../shared'
import { failure, success } from '../../index'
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

export function validateDeclaredFields<C>(
	value: object,
	keys: readonly (string | symbol)[],
	children: Readonly<Record<PropertyKey, (value: unknown) => Result<unknown, Issues<C>>>>,
	missing: (key: PropertyKey) => Issues<C>,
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
			group = prependPath(key, missing(key))
		}
		else {
			const result = children[key]!((value as Record<PropertyKey, unknown>)[key])
			if (result.ok) {
				if (!issues) {
					out ??= createDeclaredOutput(keys)
					out[key] = result.value
				}
				continue
			}
			group = prependPath(key, result.error)
		}
		if (policy === 'fail-fast')
			return failure(joinIssueGroups([group]))
		if (issues)
			issues.push(group)
		else
			issues = [group]
	}
	return issues ? failure(joinIssueGroups(issues)) : success(out ?? {})
}
