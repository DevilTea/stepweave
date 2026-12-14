import type { Bound, Configured, ErrorOf, Generic, Output, Result, Step } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { Policy } from '../../../internal/visit'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import { failure, success } from '../../../index'
import { reuseInternalChildHandles } from '../../../internal/core'
import { registerLowering } from '../../../internal/lowering'
import { requirePolicy } from '../../../internal/visit'
import { defineValidationStepFactory, prependPath } from '../../../validation-authoring'
import { projectedFailure } from '../../lowering'
import { normalizeValidationChild } from '../../shared'
import { joinFreshIssueGroups } from '../shared'

interface NotArray { notArray: { value: unknown } }
// eslint-disable-next-line ts/consistent-type-definitions -- Record-compatible closed property map.
type Kids<O, E> = { item: Step<unknown, O, Issues<E>> }
interface ArrayEvidence { readonly kind: 'stepweave.validation/segment-width', readonly take: 'rest', readonly input: { readonly kind: 'stepweave.validation/segment-width', readonly take: 'rest' }, readonly preserves: 'stepweave.validation/array-length', readonly outputFact: 'stepweave.validation/dense-array' }
interface ArrayContract extends ValidationContract, Generic<{ O: unknown, E: unknown }> {
	input: unknown
	readonly evidence: ArrayEvidence
	output: this['generics']['O'][]
	failures: NotArray
	children: Kids<this['generics']['O'], this['generics']['E']>
	factory: { <const S extends ValidationChild>(item: S, policy?: Policy): ArrayStep<S>, <O, E = never>(item: ValidationChild<O, E>, policy?: Policy): ArrayStep<ValidationChild<O, E>> }
}
type ArrayStep<S extends ValidationChild> = Configured<Bound<ArrayContract, { O: Output<ChildStep<S>>, E: Cause<S> }>, 'sync'>
interface ArrayFluent extends FluentOverride { method: (<const S extends ValidationChild>(item: S, policy?: Policy) => Next<this, Output<ArrayStep<S>>, ErrorOf<ArrayStep<S>>, ArrayEvidence>) & (<O, E = never>(item: ValidationChild<O, E>, policy?: Policy) => Next<this, Output<ArrayStep<ValidationChild<O, E>>>, ErrorOf<ArrayStep<ValidationChild<O, E>>>, ArrayEvidence>) }
function evaluate<O, E, S, F1, F2>(
	value: unknown,
	child: (input: unknown) => Result<O, Issues<E>>,
	policy: Policy,
	accept: (out: O[]) => S,
	reject: (code: 'notArray', payload: NotArray['notArray']) => F1,
	rejectWith: (error: Issues<E>) => F2,
): S | F1 | F2 {
	if (!Array.isArray(value))
		return reject('notArray', { value })
	// The same traversal as visitIndexed (length read once, each index read
	// once, the first issue group returned under fail-fast), inlined so a
	// passing item needs no visitor Result (Round 59).
	const length = value.length
	const out: O[] = []
	let groups: [Issues<E>, ...Issues<E>[]] | undefined
	for (let index = 0; index < length; index++) {
		const result = child(value[index])
		if (result.ok) {
			out.push(result.value)
			continue
		}
		const group = prependPath(index, result.error)
		// A fresh group from prependPath is already an issue list (Round 66).
		if (policy === 'fail-fast')
			return rejectWith(group)
		if (groups)
			groups.push(group)
		else
			groups = [group]
	}
	return groups ? rejectWith(joinFreshIssueGroups(groups)) : accept(out)
}
const arrayFactory = /* @__PURE__ */ defineValidationStepFactory('array', { mode: 'sync' })
	.description('Array')
	.contract<ArrayContract>()
	.failureDocs({ notArray: { description: 'Expected array' } })
	.implement(({ step }) => <const S extends ValidationChild>(item: S, policy: Policy = 'fail-fast') => {
		requirePolicy(policy)
		type O = Output<ChildStep<S>>
		type E = Cause<S>
		const child = normalizeValidationChild(item) as Step<unknown, O, Issues<E>>
		const configured = step<{ O: O, E: E }>({
			evidence: Object.freeze({ kind: 'stepweave.validation/segment-width', take: 'rest', input: Object.freeze({ kind: 'stepweave.validation/segment-width', take: 'rest' }), preserves: 'stepweave.validation/array-length', outputFact: 'stepweave.validation/dense-array' }),
			children: { item: child },
			execute: ({ value, success, fail, failWith, children }) => evaluate(value, children.item, policy, success, fail, failWith),
		})
		return registerLowering(configured, (context) => {
			const run = context.child(child)
			return run && (value => evaluate(value, run, policy, success, projectedFailure, failure))
		})
	})
	.fluentOverride<ArrayFluent>()
	.build()
export const array = /* @__PURE__ */ reuseInternalChildHandles(arrayFactory)
