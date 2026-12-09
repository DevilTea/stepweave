import type { Bound, Configured, ErrorOf, Generic, Output, Step } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { Policy } from '../../../internal/visit'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import { failure } from '../../../index'
import { visitIndexed } from '../../../internal/visit'
import { createValidationStepFactory, flattenIssues, prependPath } from '../../../validation-authoring'
import { normalizeValidationChild } from '../../shared'

interface NotArray { notArray: { value: unknown } }
// eslint-disable-next-line ts/consistent-type-definitions -- Record-compatible closed property map.
type Kids<O, E> = { item: Step<unknown, O, Issues<E>> }
interface ArrayContract extends ValidationContract, Generic<{ O: unknown, E: unknown }> {
	input: unknown
	output: this['generics']['O'][]
	failures: NotArray
	children: Kids<this['generics']['O'], this['generics']['E']>
	factory: { <const S extends ValidationChild>(item: S, policy?: Policy): ArrayStep<S>, <O, E = never>(item: ValidationChild<O, E>, policy?: Policy): ArrayStep<ValidationChild<O, E>> }
}
type ArrayStep<S extends ValidationChild> = Configured<Bound<ArrayContract, { O: Output<ChildStep<S>>, E: Cause<S> }>, 'sync'>
interface ArrayFluent extends FluentOverride { method: (<const S extends ValidationChild>(item: S, policy?: Policy) => Next<this, Output<ArrayStep<S>>, ErrorOf<ArrayStep<S>>>) & (<O, E = never>(item: ValidationChild<O, E>, policy?: Policy) => Next<this, Output<ArrayStep<ValidationChild<O, E>>>, ErrorOf<ArrayStep<ValidationChild<O, E>>>>) }
export const array = /* @__PURE__ */ createValidationStepFactory('array', { mode: 'sync' })
	.description('Array')
	.interfaces<ArrayContract>()
	.failures({ notArray: { description: 'Expected array' } })
	.implement(({ step }) => <const S extends ValidationChild>(item: S, policy: Policy = 'fail-fast') => {
		type O = Output<ChildStep<S>>
		type E = Cause<S>
		return step<{ O: O, E: E }>({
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
	.fluent<ArrayFluent>()
	.done()
