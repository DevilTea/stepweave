import type { ArgumentsDependent, Output, Step } from '../../../index'
import type { Policy } from '../../../internal/visit'
import type { Issue, Issues, ValidationContract } from '../../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import type { ConflictPayload } from '../merge-graphs'
import { failure, success } from '../../../index'
import { factoryMode, getOperationIdentity, registerOperationFactory } from '../../../internal/core'
import { visitIndexed } from '../../../internal/visit'
import { defineValidationStepFactory, joinIssueGroups } from '../../../validation-authoring'
import { normalizeValidationChild } from '../../shared'
import { mergeGraphs } from '../merge-graphs'

type Branches = readonly [ValidationChild, ...ValidationChild[]]
// A union within a single branch is one output constraint, not several branches.
// A widened tail may be empty, so retain only the guaranteed tuple prefix.
type BranchOutput<B extends readonly ValidationChild[], Acc = unknown> = B extends readonly [infer H extends ValidationChild, ...infer T extends readonly ValidationChild[]] ? BranchOutput<T, Acc & Output<ChildStep<H>>> : Acc
type IntersectionChildren<B extends Branches> = Readonly<Record<string, Step<unknown, unknown, Issues<Cause<B[number]>>>>>
interface IntersectionFailures { conflictingOutputs: ConflictPayload }
interface IntersectionContract extends ValidationContract, ArgumentsDependent {
	params: [branches: Branches, policy?: Policy]
	input: unknown
	output: BranchOutput<Extract<this['args'][0], Branches>>
	failures: IntersectionFailures
	children: IntersectionChildren<Extract<this['args'][0], Branches>>
}
function annotateIntersection<C>(branchIndex: number, [first, ...rest]: Issues<C>): Issues<C> {
	const annotate = (item: Issue<C>): Issue<C> => ({ ...item, provenance: [{ kind: 'intersection', branchIndex }, ...(item.provenance ?? [])] })
	return [annotate(first), ...rest.map(annotate)]
}
const normalizedIntersection = /* @__PURE__ */ defineValidationStepFactory('intersection', { mode: 'sync' })
	.description('Validate every independent branch and merge compatible outputs.')
	.contract<IntersectionContract>()
	.failureDocs({ conflictingOutputs: { description: 'Branch outputs cannot be merged without a value, prototype or graph conflict' } })
	.implement(({ step }) => <const A extends IntersectionContract['params']>(...args: A) => {
		const [branches, policy = 'fail-fast'] = args
		type B = A[0]
		type C = Cause<B[number]>
		const entries: Record<string, Step<unknown, unknown, Issues<C>>> = {}
		for (const [i, child] of branches.entries())
			entries[String(i)] = normalizeValidationChild(child) as Step<unknown, unknown, Issues<C>>
		return step<A>({ children: entries, execute: ({ value, success: accept, fail, failWith, children }) => {
			const outputs: unknown[] = []
			const visited = visitIndexed(branches.length, (i) => {
				const r = children[String(i)]!(value)
				if (!r.ok)
					return failure(annotateIntersection(i, r.error))
				outputs.push(r.value)
				return success(undefined)
			}, policy)
			if (!visited.ok)
				return failWith(joinIssueGroups(visited.error))
			const [first, ...rest] = outputs
			const merged = mergeGraphs([first, ...rest])
			if (!merged.ok) {
				const { path, payload } = merged.error
				const own = fail('conflictingOutputs', payload)
				return failWith([{ ...own.error[0], path }])
			}
			return accept(merged.value as BranchOutput<B>)
		} })
	})
	.build()

function createIntersectionFactory() {
	const identity = getOperationIdentity(normalizedIntersection)
	if (!identity)
		throw new TypeError('Unregistered normalized factory')
	const configure = (branches: Branches, ...policy: [policy?: Policy]) => {
		if (!Array.isArray(branches) || branches.length === 0)
			throw new TypeError('Expected nonempty dense branches')
		if (policy.length > 1 || (policy[0] !== undefined && policy[0] !== 'fail-fast' && policy[0] !== 'collect-all'))
			throw new TypeError('Invalid intersection policy')
		const snapshot: ValidationChild[] = []
		const length = branches.length
		for (let i = 0; i < length; i++) {
			if (!Object.hasOwn(branches, i))
				throw new TypeError('Expected nonempty dense branches')
			snapshot.push(branches[i]!)
		}
		return normalizedIntersection(Object.freeze(snapshot) as Branches, ...policy)
	}
	return registerOperationFactory(Object.defineProperty(configure, factoryMode, { value: normalizedIntersection[factoryMode] }) as typeof normalizedIntersection, identity)
}
export const intersection = /* @__PURE__ */ createIntersectionFactory()
