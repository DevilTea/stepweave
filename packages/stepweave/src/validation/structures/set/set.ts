import type { Bound, Configured, ErrorOf, Generic, Output, Step } from '../../../index'
import type { FluentOverride, Next } from '../../../internal/pipeline'
import type { Policy } from '../../../internal/visit'
import type { Issues, ValidationContract } from '../../../validation-authoring'
import type { Cause, ChildStep, ValidationChild } from '../../shared'
import type { Marker } from '../shared'
import { failure } from '../../../index'
import { visitIndexed } from '../../../internal/visit'
import { defineValidationStepFactory, flattenIssues, prependPath } from '../../../validation-authoring'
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
type DuplicatePolicy = 'reject' | 'dedupe'
interface SetOptions { readonly policy?: Policy, readonly onDuplicate?: DuplicatePolicy }
type SetArgs = [options?: Policy | SetOptions]
type ConfiguredDuplicate<A extends SetArgs> = [A] extends [[{ readonly onDuplicate: 'dedupe' }]] ? 'dedupe' : DuplicatePolicy
type SetFailures<O, D> = { notSet: { value: unknown } } & ([D] extends ['dedupe'] ? Record<never, never> : { duplicateTransformedItem: DuplicateItem<O> })
interface SetEvidence { readonly kind: 'stepweave.validation/set-options', readonly policy: Policy, readonly onDuplicate: DuplicatePolicy }

function normalizeOptions(options: SetArgs[0]): SetEvidence {
	if (options !== undefined && typeof options !== 'string' && (typeof options !== 'object' || options === null || Array.isArray(options)))
		throw new TypeError('Invalid Set options')
	const { policy = 'fail-fast', onDuplicate = 'reject' } = typeof options === 'string' ? { policy: options } : options ?? {}
	if (policy !== 'fail-fast' && policy !== 'collect-all')
		throw new TypeError('Invalid Set policy')
	if (onDuplicate !== 'reject' && onDuplicate !== 'dedupe')
		throw new TypeError('Invalid Set duplicate policy')
	return Object.freeze({ kind: 'stepweave.validation/set-options', policy, onDuplicate })
}
interface SetContract extends ValidationContract, Generic<{ O: unknown, C: unknown, D: DuplicatePolicy }> {
	input: unknown
	output: Set<this['generics']['O']>
	readonly evidence: SetEvidence
	failures: SetFailures<this['generics']['O'], this['generics']['D']>
	children: Readonly<Record<'item', Step<unknown, this['generics']['O'], Issues<this['generics']['C']>>>>
	factory: <const S extends ValidationChild, const A extends SetArgs = SetArgs>(item: S, ...args: A) => SetStep<S, A>
}
type SetStep<S extends ValidationChild, A extends SetArgs> = Configured<Bound<SetContract, { O: ChildOutput<S>, C: Cause<S>, D: ConfiguredDuplicate<A> }>, 'sync'>
interface SetFluent extends FluentOverride { method: <const S extends ValidationChild, const A extends SetArgs = SetArgs>(item: S, ...args: A) => Next<this, Output<SetStep<S, A>>, ErrorOf<SetStep<S, A>>, SetEvidence> }
export const set = /* @__PURE__ */ defineValidationStepFactory('set', { mode: 'sync' })
	.description('Validate Set items')
	.contract<SetContract>()
	.failureDocs({ notSet: { description: 'Expected Set' }, duplicateTransformedItem: { description: 'Duplicate transformed Set item' } })
	.implement(({ step }) => <const S extends ValidationChild, const A extends SetArgs = SetArgs>(item: S, ...args: A) => {
		type O = ChildOutput<S>
		type C = Cause<S>
		const evidence = normalizeOptions(args[0])
		const configured = step<{ O: O, C: C, D: DuplicatePolicy }>({ evidence, children: { item: normalizeValidationChild(item) as Step<unknown, O, Issues<C>> }, execute: ({ value, success, fail, failWith, children }) => {
			const items = snapshotSet(value)
			if (!items)
				return fail('notSet', { value })
			const out = new Set<O>()
			const seen = evidence.onDuplicate === 'reject' ? new Map<O, Marker<unknown>>() : undefined
			const visited = visitIndexed(items.length, (index) => {
				const item = items[index]
				const r = children.item(item)
				if (!r.ok)
					return failure(prependPath(index, r.error))
				const first = seen ? claim(seen, r.value, item, index) : undefined
				if (first)
					return failure(prependPath(index, fail('duplicateTransformedItem', { value: value as Set<unknown>, firstItem: first.source, item, transformedItem: r.value, firstIndex: first.index, index }).error))
				out.add(r.value)
				return { ok: true, value: undefined } as const
			}, evidence.policy)
			return visited.ok ? success(out) : failWith(flattenIssues(visited.error))
		} })
		// The captured policy controls the only duplicate failure site; child causes remain intact.
		return configured as SetStep<S, A>
	})
	.fluentOverride<SetFluent>()
	.build()
