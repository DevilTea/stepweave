import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { Primitive } from '../../primitives/shared'
import { factoryMode, getOperationIdentity, registerOperationFactory } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { requirePrimitive } from '../../primitives/shared'

type Pair = readonly [Primitive, Primitive]
type Key<Row> = Row extends Pair ? Row[0] : never
type Match<Row, V> = Row extends readonly [infer K, infer O] ? [K & V] extends [never] ? never : O : never
interface LookupFailure<V, K> { unmappedValue: { value: V, expectedValues: readonly K[] } }
interface LookupContract extends ValidationContract, ArgumentsDependent, Dependent {
	params: [first: Pair, ...rest: Pair[]]
	input: unknown
	output: Match<this['args'][number], this['currentInput']>
	failures: LookupFailure<this['currentInput'], Key<this['args'][number]>>
}
const normalizedLookup = /* @__PURE__ */ defineValidationStepFactory('lookup', { mode: 'sync' })
	.description('Look up a primitive value in a finite mapping.')
	.contract<LookupContract>()
	.failureDocs({ unmappedValue: { description: 'No configured key matches the input' } })
	.dependent()
	.implement(({ step }) => <const A extends LookupContract['params']>(...args: A) => {
		// Map uses SameValueZero; isolate negative zero to retain Object.is semantics.
		const negativeZero = Symbol('lookup negative zero')
		const keyFor = (value: unknown) => Object.is(value, -0) ? negativeZero : value
		const index = new Map<unknown, Pair>()
		for (const row of args) {
			const key = keyFor(row[0])
			if (index.has(key))
				throw new TypeError('Duplicate lookup key')
			index.set(key, row)
		}
		const expectedValues = Object.freeze(args.map(row => row[0])) as readonly Key<A[number]>[]
		return step<A>(({ value, success, fail }) => {
			const row = index.get(keyFor(value))
			return row === undefined ? fail('unmappedValue', { value, expectedValues }) : success(row[1] as Parameters<typeof success>[0])
		})
	})
	.build()

function createLookupFactory() {
	const identity = getOperationIdentity(normalizedLookup)
	if (!identity)
		throw new TypeError('Unregistered normalized factory')
	const configure = (...rows: LookupContract['params']) => {
		if (!rows.length)
			throw new TypeError('At least one lookup pair required')
		const snapshot = rows.map((row): Pair => {
			if (!Array.isArray(row) || row.length !== 2 || !Object.hasOwn(row, 0) || !Object.hasOwn(row, 1))
				throw new TypeError('Expected a dense two-element lookup pair')
			const key: unknown = row[0]
			const value: unknown = row[1]
			requirePrimitive(key)
			requirePrimitive(value)
			return Object.freeze([key, value] as const)
		})
		return normalizedLookup(snapshot[0]!, ...snapshot.slice(1))
	}
	// Copy the nested parameter arrays before the core freezes its outer params.
	// The copied pairs retain exactly the same primitive values and type families.
	return registerOperationFactory(Object.defineProperty(configure, factoryMode, { value: normalizedLookup[factoryMode] }) as typeof normalizedLookup, identity)
}

export const lookup = /* @__PURE__ */ createLookupFactory()
