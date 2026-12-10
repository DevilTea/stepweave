import type { Bound, Configured, ErrorOf, Generic, Output, Step } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { Policy } from '../../../internal/visit'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import type { Marker } from '../shared'
import { failure } from '../../../index'
import { visitIndexed } from '../../../internal/visit'
import { createValidationStepFactory, flattenIssues, prependPath } from '../../../validation-authoring'
import { normalizeValidationChild } from '../../shared'
import { claim } from '../shared'

type ChildOutput<S> = Output<ChildStep<S>>
function snapshotSet(value: unknown): unknown[] | undefined {
	let iterator: IterableIterator<unknown>
	try {
		iterator = Set.prototype.values.call(value)
	}
	catch { return undefined }
	return Array.from(iterator)
}
interface DuplicateItem<O> { value: Set<unknown>, firstItem: unknown, item: unknown, transformedItem: O, firstIndex: number, index: number }
interface SetFailures<O> { notSet: { value: unknown }, duplicateTransformedItem: DuplicateItem<O> }
interface SetContract extends ValidationContract, Generic<{ O: unknown, C: unknown }> {
	input: unknown
	output: Set<this['generics']['O']>
	failures: SetFailures<this['generics']['O']>
	children: Readonly<Record<'item', Step<unknown, this['generics']['O'], Issues<this['generics']['C']>>>>
	factory: <const S extends ValidationChild>(item: S, policy?: Policy) => SetStep<S>
}
type SetStep<S extends ValidationChild> = Configured<Bound<SetContract, { O: ChildOutput<S>, C: Cause<S> }>, 'sync'>
interface SetFluent extends FluentOverride { method: <const S extends ValidationChild>(item: S, policy?: Policy) => Next<this, Output<SetStep<S>>, ErrorOf<SetStep<S>>> }
export const set = /* @__PURE__ */ createValidationStepFactory('set', { mode: 'sync' })
	.description('Validate Set items')
	.interfaces<SetContract>()
	.failures({ notSet: { description: 'Expected Set' }, duplicateTransformedItem: { description: 'Duplicate transformed Set item' } })
	.implement(({ step }) => <const S extends ValidationChild>(item: S, policy: Policy = 'fail-fast') => {
		type O = ChildOutput<S>
		type C = Cause<S>
		return step<{ O: O, C: C }>({ children: { item: normalizeValidationChild(item) as Step<unknown, O, Issues<C>> }, execute: ({ value, success, fail, failWith, children }) => {
			const items = snapshotSet(value)
			if (!items)
				return fail('notSet', { value })
			const out = new Set<O>()
			const seen = new Map<O, Marker<unknown>>()
			const visited = visitIndexed(items.length, (index) => {
				const item = items[index]
				const r = children.item(item)
				if (!r.ok)
					return failure(prependPath(index, r.error))
				const first = claim(seen, r.value, item, index)
				if (first)
					return failure(prependPath(index, fail('duplicateTransformedItem', { value: value as Set<unknown>, firstItem: first.source, item, transformedItem: r.value, firstIndex: first.index, index }).error))
				out.add(r.value)
				return { ok: true, value: undefined } as const
			}, policy)
			return visited.ok ? success(out) : failWith(flattenIssues(visited.error))
		} })
	})
	.fluent<SetFluent>()
	.done()
