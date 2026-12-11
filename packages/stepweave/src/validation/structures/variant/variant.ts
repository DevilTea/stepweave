import type { ArgumentsDependent, Dependent, Output, Step } from '../../../index'
import type { Issue, Issues, ValidationContract } from '../../../validation-authoring'
import type { Primitive } from '../../primitives/shared'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import { factoryMode, getOperationIdentity, registerOperationFactory } from '../../../internal/core'
import { defineValidationStepFactory, prependPath } from '../../../validation-authoring'
import { createPrimitiveIndex } from '../../primitives/primitive-index'
import { requirePrimitive } from '../../primitives/shared'
import { normalizeValidationChild } from '../../shared'
import { isObjectValue } from '../object-fields'

type Row = readonly [Primitive, ValidationChild]
type Rows<A> = Extract<A, Row>
type Tag<R> = R extends Row ? R[0] : never
type Branch<R> = R extends Row ? R[1] : never
type VariantChildren<R> = Readonly<Record<string, Step<unknown, unknown, Issues<Cause<Branch<R>>>>>>
type Received<T, D> = T extends unknown ? D extends keyof T ? T[D] : unknown : never
type Select<R, V> = R extends Row ? [R[0] & V] extends [never] ? never : Output<ChildStep<R[1]>> : never
interface VariantFailures<K> {
	notObject: { value: unknown }
	missingKey: { key: string | symbol }
	invalidDiscriminator: { value: object, discriminator: string | symbol, received: unknown, expected: readonly K[] }
}
interface VariantContract extends ValidationContract, ArgumentsDependent, Dependent {
	params: [discriminator: PropertyKey, first: Row, ...rest: Row[]]
	input: unknown
	output: Select<Rows<this['args'][number]>, Received<this['currentInput'], this['args'][0]>>
	failures: VariantFailures<Tag<Rows<this['args'][number]>>>
	children: VariantChildren<Rows<this['args'][number]>>
}

function annotateVariant<C>(discriminator: string | symbol, discriminatorValue: Primitive, branchIndex: number, [first, ...rest]: Issues<C>): Issues<C> {
	const annotate = (issue: Issue<C>): Issue<C> => ({ ...issue, provenance: [{ kind: 'variant', discriminator, discriminatorValue, branchIndex }, ...(issue.provenance ?? [])] })
	return [annotate(first), ...rest.map(annotate)]
}

const normalizedVariant = /* @__PURE__ */ defineValidationStepFactory('variant', { mode: 'sync' })
	.description('Select a branch by an own primitive discriminator.')
	.contract<VariantContract>()
	.failureDocs({ notObject: { description: 'Expected a non-array object' }, missingKey: { description: 'Missing own discriminator property' }, invalidDiscriminator: { description: 'No configured tag matches the discriminator' } })
	.dependent()
	.implement(({ step }) => <const A extends VariantContract['params']>(...args: A) => {
		const [discriminator, ...rows] = args
		const key = typeof discriminator === 'symbol' ? discriminator : String(discriminator)
		const index = createPrimitiveIndex<number>('Duplicate variant tag')
		const expected = Object.freeze(rows.map(row => row[0])) as readonly Tag<Rows<A[number]>>[]
		type C = Cause<Branch<Rows<A[number]>>>
		const children: Record<string, Step<unknown, unknown, Issues<C>>> = {}
		for (const [i, [tag, branch]] of rows.entries()) {
			index.add(tag, i)
			children[String(i)] = normalizeValidationChild(branch) as Step<unknown, unknown, Issues<C>>
		}
		return step<A>({ children, execute: ({ value, success, fail, failWith, children }) => {
			if (!isObjectValue(value))
				return fail('notObject', { value })
			if (!Object.hasOwn(value, key))
				return failWith(prependPath(key, fail('missingKey', { key }).error))
			const received: unknown = Reflect.get(value, key)
			const branchIndex = index.get(received)
			if (branchIndex === undefined)
				return failWith(prependPath(key, fail('invalidDiscriminator', { value, discriminator: key, received, expected }).error))
			const r = children[String(branchIndex)]!(value)
			return r.ok ? success(r.value as Parameters<typeof success>[0]) : failWith(annotateVariant(key, expected[branchIndex], branchIndex, r.error))
		} })
	})
	.build()

function createVariantFactory() {
	const identity = getOperationIdentity(normalizedVariant)
	if (!identity)
		throw new TypeError('Unregistered normalized factory')
	const configure = (discriminator: PropertyKey, ...rows: Row[]) => {
		if (typeof discriminator !== 'string' && typeof discriminator !== 'number' && typeof discriminator !== 'symbol')
			throw new TypeError('Expected a discriminator property key')
		if (!rows.length)
			throw new TypeError('At least one variant pair required')
		const snapshot = rows.map((row): Row => {
			if (!Array.isArray(row) || row.length !== 2 || !Object.hasOwn(row, 0) || !Object.hasOwn(row, 1))
				throw new TypeError('Expected a dense two-element variant pair')
			const tag: unknown = row[0]
			const branch: unknown = row[1]
			requirePrimitive(tag)
			// The normalized factory verifies ownership and mode before configuration finishes.
			return Object.freeze([tag, branch as ValidationChild] as const)
		})
		return normalizedVariant(discriminator, snapshot[0]!, ...snapshot.slice(1))
	}
	return registerOperationFactory(Object.defineProperty(configure, factoryMode, { value: normalizedVariant[factoryMode] }) as typeof normalizedVariant, identity)
}

export const variant = /* @__PURE__ */ createVariantFactory()
