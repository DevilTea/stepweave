import type { Bound, Configured, ErrorOf, Generic, Output, Step } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { Policy } from '../../../internal/visit'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import { failure } from '../../../index'
import { visitIndexed } from '../../../internal/visit'
import { createValidationStepFactory, flattenIssues, prependPath } from '../../../validation-authoring'

interface NotArray { notArray: { value: unknown } }
// eslint-disable-next-line ts/consistent-type-definitions -- Record-compatible closed property map.
type Kids<O, E> = { item: Step<unknown, O, Issues<E>> }
interface ArrayContract extends ValidationContract, Generic<{ O: unknown, E: unknown }> {
	input: unknown
	output: this['generics']['O'][]
	failures: NotArray
	children: Kids<this['generics']['O'], this['generics']['E']>
	factory: <O, E = never>(item: Step<unknown, O, Issues<E>>, policy?: Policy) => ArrayStep<O, E>
}
type ArrayStep<O, E> = Configured<Bound<ArrayContract, { O: O, E: E }>, 'sync'>
interface ArrayFluent extends FluentOverride { method: <O, E = never>(item: Step<unknown, O, Issues<E>>, policy?: Policy) => Next<this, Output<ArrayStep<O, E>>, ErrorOf<ArrayStep<O, E>>> }
export const array = /* @__PURE__ */ createValidationStepFactory('array', { mode: 'sync' })
	.description('Array')
	.interfaces<ArrayContract>()
	.failures({ notArray: { description: 'Expected array' } })
	.implement(({ step }) => <O, E = never>(item: Step<unknown, O, Issues<E>>, policy: Policy = 'fail-fast') => step<{ O: O, E: E }>({
		children: { item },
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
	}))
	.fluent<ArrayFluent>()
	.done()
