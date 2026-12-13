import type { ArgumentsDependent, AtArgs, Bound, BuildArgs, Children, CompleteAuthor, Configured, Dependent, Docs, ErrorOf, EvidenceOption, Failures, Generic, ImplementationFactory, Mode, Own, RegisteredFactory, Run, Spec, Step } from './internal/core'
import type { Primitive } from './validation/primitives/shared'
import { defineStepFactory } from './internal/core'

export type NonEmpty<T> = readonly [T, ...T[]]
export interface Issue<C> { readonly path: readonly PropertyKey[], readonly cause: C, readonly provenance?: readonly ({ readonly kind: 'union', readonly branchIndex: number } | { readonly kind: 'intersection', readonly branchIndex: number } | { readonly kind: 'variant', readonly discriminator: string | symbol, readonly discriminatorValue: Primitive, readonly branchIndex: number } | { readonly kind: 'record-key' } | { readonly kind: 'tuple-spread', readonly startIndex: number, readonly endIndexExclusive: number })[] }
export type Issues<C> = NonEmpty<Issue<C>>
export const issue = <C>(cause: C): Issues<C> => [{ path: [], cause }]
// The input is still read through its iterator. The rest list is a fresh
// array, so a single issue, the usual case, returns without mapping and
// spreading an empty rest (Round 64).
export function prependPath<C>(key: PropertyKey, [first, ...rest]: Issues<C>): Issues<C> {
	const head = { ...first, path: [key, ...first.path] }
	if (rest.length === 0)
		return [head]
	const out: Issue<C>[] = [head]
	for (let index = 0; index < rest.length; index++) {
		const item = rest[index]!
		out.push({ ...item, path: [key, ...item.path] })
	}
	return out as unknown as Issues<C>
}
export function prependBranch<C>(branchIndex: number, [first, ...rest]: Issues<C>): Issues<C> {
	const annotate = (i: Issue<C>) => ({ ...i, provenance: [{ kind: 'union' as const, branchIndex }, ...(i.provenance ?? [])] })
	return [annotate(first), ...rest.map(annotate)]
}
export function flattenIssues<C>([first, ...rest]: NonEmpty<Issues<C>>): Issues<C> {
	return [first[0], ...first.slice(1), ...rest.flat()]
}
// Same elements and order as flattenIssues, for group lists that built-in
// Steps assemble themselves from groups they just made (prependPath,
// prependBranch and similar): fresh, dense arrays, so no iterator, slice or
// flat call is needed. Not part of the public barrel.
export function joinIssueGroups<C>(groups: NonEmpty<Issues<C>>): Issues<C> {
	const joined: Issue<C>[] = []
	for (let index = 0; index < groups.length; index++) {
		const group = groups[index]!
		for (let item = 0; item < group.length; item++)
			joined.push(group[item]!)
	}
	return joined as unknown as Issues<C>
}
type CauseOf<E> = E extends Issues<infer C> ? C : never
type ChildCause<F> = CauseOf<ErrorOf<Children<F>[keyof Children<F>]>>
type Causes<F> = Own<Failures<F>> | ChildCause<F>
interface IssueOutput<F> { kind: 'project', error: keyof Failures<F> extends never ? [ChildCause<F>] extends [never] ? never : Issues<ChildCause<F>> : Issues<Causes<F>> }
export interface ValidationContract {
	failureOutput: IssueOutput<this>
}
type VSpec = Spec & { input: unknown, failureOutput: { kind: 'project', error: Issues<unknown> }, children?: Readonly<Record<PropertyKey, Step<never, unknown, Issues<unknown>, Mode>>> }
type VArgs<F extends VSpec, M extends Mode> = keyof Children<F> extends never ? F extends { readonly evidence: unknown } ? [options: { execute: Run<F, M, 'success', false> } & EvidenceOption<F>] : [execute: Run<F, M, 'success', false>] : [options: Omit<BuildArgs<F, M, 'success', false>[0], 'projectOwn'>]
type VBuild<F extends VSpec, M extends Mode> = F extends ArgumentsDependent ? <const A extends F['params']>(...args: VArgs<AtArgs<F, A>, M>) => Configured<AtArgs<F, A>, M> : F extends Generic<infer G> ? <B extends G>(...args: VArgs<Bound<F, B>, M>) => Configured<Bound<F, B>, M> : (...args: VArgs<F, M>) => Configured<F, M>
interface VImpl<F extends VSpec, M extends Mode> { implement: (fn: (ctx: { step: VBuild<F, M> }) => ImplementationFactory<F, M, 'success', false>) => CompleteAuthor<RegisteredFactory<F, M, 'success', false>, M, Configured<F, M>> }
type VDependent<F extends VSpec, M extends Mode> = F extends Dependent ? { dependent: () => VImpl<F, M> } : VImpl<F, M>
type VPhase<F extends VSpec, M extends Mode> = keyof Failures<F> extends never ? VDependent<F, M> : { failureDocs: <D extends Docs<F>>(docs: D & Record<Exclude<keyof D, keyof Failures<F>>, never>) => VDependent<F, M> }
// Domain adapter delegates to exact same factory builder; only adapts author configuration.
export function defineValidationStepFactory<M extends Mode>(operation: string, options: { mode: M }) {
	return { description(description: string) {
		return { contract<F extends VSpec>(..._check: [F['failureOutput']] extends [IssueOutput<F>] ? [IssueOutput<F>] extends [F['failureOutput']] ? [] : [never] : [never]): VPhase<F, M> {
			const phase = defineStepFactory(operation, options)
				.description(description)
				.contract<F>() as any
			function projected(p: any) {
				const configured = p.failureOutput('project')
				function adapt(q: any) {
					return { implement(make: any) {
						return q.implement(({ step }: any) => make({ step: (arg: any) => step(typeof arg === 'function' ? { execute: arg, projectOwn: issue } : { ...arg, projectOwn: issue }) }))
					} }
				}
				return { ...adapt(configured), dependent: () => adapt(configured.dependent()) }
			}
			return { ...projected(phase), failureDocs: (docs: any) => projected(phase.failureDocs(docs)) } as unknown as VPhase<F, M>
		} }
	} }
}
