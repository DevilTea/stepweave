import type { Bound, Configured, ErrorOf, Generic, Output, Step } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { Policy } from '../../../internal/visit'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import { failure } from '../../../index'
import { requirePolicy, visitIndexed } from '../../../internal/visit'
import { defineValidationStepFactory, flattenIssues, prependPath } from '../../../validation-authoring'
import { normalizeValidationChild } from '../../shared'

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
export const array = /* @__PURE__ */ defineValidationStepFactory('array', { mode: 'sync' })
	.description('Array')
	.contract<ArrayContract>()
	.failureDocs({ notArray: { description: 'Expected array' } })
	.implement(({ step }) => <const S extends ValidationChild>(item: S, policy: Policy = 'fail-fast') => {
		requirePolicy(policy)
		type O = Output<ChildStep<S>>
		type E = Cause<S>
		return step<{ O: O, E: E }>({
			evidence: Object.freeze({ kind: 'stepweave.validation/segment-width', take: 'rest', input: Object.freeze({ kind: 'stepweave.validation/segment-width', take: 'rest' }), preserves: 'stepweave.validation/array-length', outputFact: 'stepweave.validation/dense-array' }),
			children: { item: normalizeValidationChild(item) as Step<unknown, O, Issues<E>> },
			execute: ({ value, success, fail, failWith, children }) => {
				if (!Array.isArray(value))
					return fail('notArray', { value })
				const out: O[] = []
				const r = visitIndexed(value.length, (index) => {
					const child = children.item(value[index])
					if (!child.ok)
						return failure(prependPath(index, child.error))
					out.push(child.value)
					return { ok: true, value: undefined } as const
				}, policy)
				return r.ok ? success(out) : failWith(flattenIssues(r.error))
			},
		})
	})
	.fluentOverride<ArrayFluent>()
	.build()
