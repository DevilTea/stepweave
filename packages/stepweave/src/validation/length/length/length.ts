import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { LengthBearing } from '../../measurement/shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface LengthFailure<V, N> { notLength: { value: V, expected: N, length: number } }
interface SegmentWidth<N> { readonly kind: 'stepweave.validation/segment-width', readonly take: N }
type LengthEvidence<N> = SegmentWidth<N> & { readonly input: SegmentWidth<N>, readonly refinement: SegmentWidth<N>, readonly preserves: 'stepweave.validation/array-length', readonly preservesOutput: 'stepweave.validation/dense-array' }
// Refine only the measured length, not the presence of individual slots.
// Experimental: budgeted expansion, with structural preservation fallback.
type ArraySlots<V extends readonly unknown[], N extends number, A extends unknown[] = []>
	= A['length'] extends N ? A : A['length'] extends 64 ? never : ArraySlots<V, N, [...A, V[A['length']]]>
type PreserveMutability<V extends readonly unknown[], T extends unknown[]> = V extends unknown[] ? T : Readonly<T>
type RefineArrayLength<V extends readonly unknown[], N extends number, T = ArraySlots<V, N>>
	= [V['length']] extends [N] ? V
		: N extends V['length'] ? [T] extends [never] ? V & { length: N }
			: T extends unknown[] ? PreserveMutability<V, T> extends V ? PreserveMutability<V, T> : V & { length: N } : never
			: never

type RefineLength<V, N, Q> = V extends readonly unknown[] ? N extends number ? number extends N ? V : `${N}` extends `-${string}` ? V : `${N}` extends `${bigint}` ? N extends V['length'] ? V['length'] extends N ? V : 0 extends (1 & Q) ? V & { length: N } : [Q] extends [never] ? V & { length: N } : [Q] extends ['stepweave.validation/dense-array'] ? RefineArrayLength<V, N> : V & { length: N } : never : V : never : V
interface LengthContract extends ValidationContract, Dependent, ArgumentsDependent {
	params: [expected: number]
	readonly evidence: LengthEvidence<this['args'][0]>
	input: LengthBearing
	output: RefineLength<this['currentInput'], this['args'][0], this['currentEvidence']>
	failures: LengthFailure<this['currentInput'], this['args'][0]>
}
const lengthFactory = /* @__PURE__ */ defineValidationStepFactory('length', { mode: 'sync' })
	.description('Expected exact length')
	.contract<LengthContract>()
	.failureDocs({ notLength: { description: 'Expected exact length' } })
	.dependent()
	.implement(({ step }) => <const A extends LengthContract['params']>(...args: A) => step<A>({ evidence: Object.freeze({ kind: 'stepweave.validation/segment-width', take: args[0], input: Object.freeze({ kind: 'stepweave.validation/segment-width', take: args[0] }), refinement: Object.freeze({ kind: 'stepweave.validation/segment-width', take: args[0] }), preserves: 'stepweave.validation/array-length', preservesOutput: 'stepweave.validation/dense-array' }), execute: ({ value, success, fail }) => {
		const length = value.length
		return length === args[0] ? success(value as Parameters<typeof success>[0]) : fail('notLength', { value, expected: args[0], length })
	} }))
	.build()
// A closed kernel that returns one fresh Result, so its helpers are bound
// once at setup like minLength.
export const length = /* @__PURE__ */ bindInternalLeafHelpers(lengthFactory)
