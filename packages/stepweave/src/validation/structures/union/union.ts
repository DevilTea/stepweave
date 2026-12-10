import type { Bound, Configured, ErrorOf, FinalError, Generic, Output, Step } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import { defineValidationStepFactory, flattenIssues, prependBranch } from '../../../validation-authoring'
import { normalizeValidationChild } from '../../shared'

type Branches = readonly [ValidationChild, ...ValidationChild[]]
type BranchOutput<B extends Branches> = Output<ChildStep<B[number]>>
type UnionChildren<O, C> = Readonly<Record<string, Step<unknown, O, Issues<C>>>>
interface UnionContract extends ValidationContract, Generic<{ O: unknown, C: unknown }> {
	input: unknown
	output: this['generics']['O']
	children: UnionChildren<this['generics']['O'], this['generics']['C']>
	factory: <const B extends Branches>(branches: B) => UnionStep<B>
}
type UnionStep<B extends Branches> = Configured<Bound<UnionContract, { O: BranchOutput<B>, C: Cause<B[number]> }>, 'sync'>
interface UnionFluent extends FluentOverride { method: <const B extends Branches>(branches: B) => Next<this, Output<UnionStep<B>>, ErrorOf<UnionStep<B>>> }
export const union = /* @__PURE__ */ defineValidationStepFactory('union', { mode: 'sync' })
	.description('First successful branch')
	.contract<UnionContract>()
	.implement(({ step }) => <const B extends Branches>(branches: B) => {
		if (branches.length === 0)
			throw new TypeError('Expected nonempty dense branches')
		type O = BranchOutput<B>
		type C = Cause<B[number]>
		const entries: Record<string, Step<unknown, O, Issues<C>>> = {}
		for (let i = 0; i < branches.length; i++) {
			if (!Object.hasOwn(branches, i))
				throw new TypeError('Expected nonempty dense branches')
			entries[String(i)] = normalizeValidationChild(branches[i]!) as Step<unknown, O, Issues<C>>
		}
		const keys = Object.keys(entries)
		return step<{ O: O, C: C }>({ children: entries, execute: ({ value, success, failWith, children }) => {
			const errors: Issues<C>[] = []
			for (const key of keys) {
				const r = children[key]!(value)
				if (r.ok)
					return success(r.value)
				errors.push(prependBranch(Number(key), r.error))
			}
			const [first, ...rest] = errors
			if (!first)
				throw new TypeError('Expected nonempty branches')
			// Conditional never remains unresolved for generic C; a nonempty failure proves this branch is inhabited.
			return failWith(flattenIssues([first, ...rest]) as FinalError<Bound<UnionContract, { O: O, C: C }>>)
		} })
	})
	.fluentOverride<UnionFluent>()
	.build()
