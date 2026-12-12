import type { ArgumentsDependent, FinalError, Output, Step } from '../../../index'
import type { Issues, NonEmpty, ValidationContract } from '../../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import { defineValidationStepFactory, joinIssueGroups, prependBranch } from '../../../validation-authoring'
import { normalizeValidationChild } from '../../shared'

type Branches = readonly [ValidationChild, ...ValidationChild[]]
type BranchOutput<B extends Branches> = Output<ChildStep<B[number]>>
type UnionChildren<O, C> = Readonly<Record<string, Step<unknown, O, Issues<C>>>>
interface UnionContract extends ValidationContract, ArgumentsDependent {
	params: [branches: Branches]
	input: unknown
	output: BranchOutput<Extract<this['args'][0], Branches>>
	children: UnionChildren<BranchOutput<Extract<this['args'][0], Branches>>, Cause<Extract<this['args'][0], Branches>[number]>>
}
export const union = /* @__PURE__ */ defineValidationStepFactory('union', { mode: 'sync' })
	.description('First successful branch')
	.contract<UnionContract>()
	.implement(({ step }) => <const A extends UnionContract['params']>(...args: A) => {
		const [branches] = args
		type B = A[0]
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
		return step<A>({ children: entries, execute: ({ value, success, failWith, children }) => {
			const errors: Issues<C>[] = []
			for (const key of keys) {
				const r = children[key]!(value)
				if (r.ok)
					return success(r.value)
				errors.push(prependBranch(Number(key), r.error))
			}
			if (errors.length === 0)
				throw new TypeError('Expected nonempty branches')
			// Conditional never remains unresolved for generic C; a nonempty failure proves this branch is inhabited.
			return failWith(joinIssueGroups(errors as unknown as NonEmpty<Issues<C>>) as FinalError<UnionContract & { args: A }>)
		} })
	})
	.build()
