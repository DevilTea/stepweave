import type { AcceptedArgs, AdvanceBoundary, AdvanceFact, AdvanceOutput, AdvanceState, AppendBoundary, ArgMeta, ArgumentsDependent, At, AtArgs, AutoMeta, BoundaryOf, CaseStep, Channel, ComposedEvidence, Configured, Definition, Dependent, DependentStep, EmptyBoundary, EvidenceCarrier, EvidenceOf, FactOf, FactoryMeta, FinalError, FluentMeta, inputBoundary, InputOf, Mode, NextEvidence, PipelineDefinition, RawStep, RecoveryStep, Result, Spec, StartBoundary, Step, stepEvidence, TerminalOf } from './core'
import type { ExecutionContext } from './references'
import { factoryMode, freezeDefinition, getDirectRuntime, getOperationIdentity, getRuntime, isOwnedPipeline, rememberPipeline, rememberRuntime, requireOwnedStep, success, verifyResult } from './core'
import * as helpers from './inline'
import { checkExecutionReference, initializeReferences } from './references'

type Completion<M extends Mode, T> = M extends 'sync' ? T : Promise<T>
interface AnyStep { readonly channel: 'success' | 'failure' | 'result', readonly mode: Mode, readonly definition: Definition, readonly run: (r: Result<any, any>) => Result<any, any> | Promise<Result<any, any>> }
interface State<V, E> { value: V, error: E }
type ApplyOne<V, E, S, Q = unknown> = S extends DependentStep<infer F, any> ? [V] extends [InputOf<F>] ? State<At<F, V, Q>['output'], E | FinalError<At<F, V, Q>>> : never : S extends Step<infer I, infer O, infer F, any> ? [V] extends [I] ? State<O, E | F> : never
	: S extends RecoveryStep<infer I, infer O, infer F, any, infer K> ? [E] extends [I] ? State<V | O, F|(K extends true ? E : never)> : never
		: S extends RawStep<infer I, infer IE, infer O, infer F, any, infer K> ? [V, E] extends [I, IE] ? State<O, F|(K extends true ? E : never)> : never : never
type Invalid<V, E, S, Q> = S extends unknown ? [ApplyOne<V, E, S, Q>] extends [never] ? true : false : never
type Apply<V, E, S, Q = unknown> = true extends Invalid<V, E, S, Q> ? never : ApplyOne<V, E, S, Q>
type Allowed<M extends Mode> = [M] extends ['async'] ? Mode : 'sync'
type Fold<V, E, M extends Mode, S extends readonly AnyStep[], Q = unknown> = S extends readonly [infer H extends AnyStep, ...infer T extends AnyStep[]] ? H['mode'] extends Allowed<M> ? Apply<V, E, H, Q> extends infer N ? [N] extends [never] ? never : [N] extends [State<infer O, infer F>] ? Fold<O, F, M, T, AdvanceOutput<Q, H>> : never : never : never : State<V, E>
export interface Pipeline<I, O, E, M extends Mode, T = unknown, B = unknown> extends EvidenceCarrier<T> { readonly [inputBoundary]: B, readonly mode: M, readonly definition: PipelineDefinition, execute: (input: I) => Completion<M, Result<O, E>>, asStep: () => Step<I, O, E, M, T, B> }
const nestedPipelineOperation = Symbol('pipeline.asStep')
// The private operation identity authorizes this metadata edge.
export function getNestedPipelineDefinition(definition: Definition): PipelineDefinition | undefined {
	return getOperationIdentity(definition) === nestedPipelineOperation
		? definition.children[0]!.definition as PipelineDefinition
		: undefined
}
interface RuntimeBoundary { initial: unknown, refined: unknown, relation: unknown, clean: boolean }
function summarizeBoundary(steps: readonly Definition[]): RuntimeBoundary | EmptyBoundary | undefined {
	let summary: RuntimeBoundary | EmptyBoundary | undefined = { empty: true }
	for (const step of steps) {
		if (step.channel !== 'success')
			return undefined
		const ev = step.evidence as { input?: unknown, refinement?: unknown, preserves?: string } | undefined
		const next = Object.hasOwn(step, 'boundary') ? step.boundary as RuntimeBoundary | EmptyBoundary | undefined : ev?.input === undefined ? undefined : { initial: ev.input, refined: ev.refinement, relation: ev.preserves, clean: true }
		if (next && 'empty' in next)
			continue
		if (summary && 'empty' in summary) {
			summary = next
		}
		else if (summary) {
			const related: boolean = !!next?.clean && typeof summary.relation === 'string' && summary.relation === next.relation
			summary = { initial: summary.initial, refined: related && next?.refined !== undefined ? next.refined : summary.refined, relation: related ? summary.relation : undefined, clean: !!related && summary.clean }
		}
	}
	return summary && Object.freeze(summary)
}
function createPipelineExecutor(mode: Mode, definition: PipelineDefinition, runs: readonly NonNullable<ReturnType<typeof getRuntime>>[], firstDirect?: ReturnType<typeof getDirectRuntime>) {
	let reference: symbol | null | undefined = null
	if (mode === 'async') {
		return (input: unknown, context?: ExecutionContext) => {
			if (reference !== undefined)
				reference = checkExecutionReference(definition, reference, context)
			return (async () => {
				let r: Result<any, any> = success(input)
				for (const run of runs)r = verifyResult(await run(r, context))
				return r
			})()
		}
	}
	// Every synchronous owned runtime (leaf, structural, generic, inline,
	// nested Pipeline and recursive) verifies its own Result and returns a
	// verified incoming Result unchanged. A synchronous Pipeline feeds each run
	// only success(input) or the previous run's Result, so it need not verify
	// those Results again. Asynchronous runs still verify each awaited Result.
	if (runs.length === 0) {
		return (input: unknown, context?: ExecutionContext) => {
			if (reference !== undefined)
				reference = checkExecutionReference(definition, reference, context)
			return success(input)
		}
	}
	// When the first run exposes direct(value), it performs exactly what
	// run(success(value)) performs, so the incoming Result is never built.
	// The direct and ordinary branches below are kept apart on purpose:
	// routing both through one start function made trim/min about 19% and
	// flat-10 about 7% slower in a paired measurement.
	const first = runs[0]!
	if (firstDirect) {
		if (runs.length === 1) {
			return (input: unknown, context?: ExecutionContext) => {
				if (reference !== undefined)
					reference = checkExecutionReference(definition, reference, context)
				return firstDirect(input, context)
			}
		}
		const next = runs[1]!
		if (runs.length === 2) {
			return (input: unknown, context?: ExecutionContext) => {
				if (reference !== undefined)
					reference = checkExecutionReference(definition, reference, context)
				return next(firstDirect(input, context), context) as Result<any, any>
			}
		}
		// Three Steps (a type check, a transform and a refinement, as in
		// string().trim().minLength(n)) get their own call sites as well.
		const third = runs[2]!
		if (runs.length === 3) {
			return (input: unknown, context?: ExecutionContext) => {
				if (reference !== undefined)
					reference = checkExecutionReference(definition, reference, context)
				return third(next(firstDirect(input, context), context) as Result<any, any>, context) as Result<any, any>
			}
		}
		// Index from the frozen run list; slicing a frozen array is slow.
		const count = runs.length
		return (input: unknown, context?: ExecutionContext) => {
			if (reference !== undefined)
				reference = checkExecutionReference(definition, reference, context)
			let r: Result<any, any> = firstDirect(input, context)
			for (let index = 1; index < count; index++)
				r = runs[index]!(r, context) as Result<any, any>
			return r
		}
	}
	if (runs.length === 1) {
		return (input: unknown, context?: ExecutionContext) => {
			if (reference !== undefined)
				reference = checkExecutionReference(definition, reference, context)
			return first(success(input), context) as Result<any, any>
		}
	}
	const second = runs[1]!
	if (runs.length === 2) {
		return (input: unknown, context?: ExecutionContext) => {
			if (reference !== undefined)
				reference = checkExecutionReference(definition, reference, context)
			return second(first(success(input), context) as Result<any, any>, context) as Result<any, any>
		}
	}
	return (input: unknown, context?: ExecutionContext) => {
		if (reference !== undefined)
			reference = checkExecutionReference(definition, reference, context)
		let r: Result<any, any> = success(input)
		for (const run of runs)
			r = run(r, context) as Result<any, any>
		return r
	}
}
// The Definition of a Pipeline nested as a Step. Two literals instead of a
// conditional spread keep the optional evidence key first without cloning
// an intermediate object on every asStep call.
function useDefinition(mode: Mode, evidence: unknown, boundary: ReturnType<typeof summarizeBoundary>, definition: PipelineDefinition) {
	const failures = Object.freeze([])
	const params = Object.freeze([])
	const children = Object.freeze([Object.freeze({ role: 'pipeline', definition })])
	return evidence === undefined
		? { boundary, operation: 'use', mode, channel: 'success' as const, retainFailure: false, failureInventory: 'declared' as const, failures, failurePolicy: 'forward' as const, params, children }
		: { evidence, boundary, operation: 'use', mode, channel: 'success' as const, retainFailure: false, failureInventory: 'declared' as const, failures, failurePolicy: 'forward' as const, params, children }
}
function configurePipeline<M extends Mode>(mode: M, steps: readonly AnyStep[]) {
	if (mode !== 'sync' && mode !== 'async')
		throw new TypeError('invalid pipeline mode')
	// One pass over a private copy checks each Step and collects its
	// Definition and runtime; the copy itself is never exposed.
	const definitions: Definition[] = []
	const runtimes: NonNullable<ReturnType<typeof getRuntime>>[] = []
	for (const s of [...steps]) {
		requireOwnedStep(s)
		if (mode === 'sync' && s.mode !== 'sync')
			throw new TypeError('async in sync')
		const stepDefinition = s.definition
		definitions.push(stepDefinition)
		runtimes.push(getRuntime(stepDefinition)!)
	}
	const definition: PipelineDefinition = Object.freeze({ kind: 'pipeline', mode, steps: Object.freeze(definitions) })
	initializeReferences(definition)
	const runs = Object.freeze(runtimes)
	const execute = createPipelineExecutor(mode, definition, runs, mode === 'sync' && definition.steps.length > 0 ? getDirectRuntime(definition.steps[0]!) : undefined)
	let reference: symbol | null | undefined = null
	// The boundary summary and the last evidence only describe this Pipeline
	// nested as a Step. Intermediate fluent Pipelines are rarely nested, so
	// both are read from the frozen Definitions when asStep is called.
	const asStep = () => rememberRuntime({ mode, channel: 'success', definition: freezeDefinition(useDefinition(mode, definition.steps.at(-1)?.evidence, summarizeBoundary(definition.steps), definition)), run: (r: Result<unknown, unknown>, context?: ExecutionContext) => {
		if (reference !== undefined)
			reference = checkExecutionReference(definition, reference, context)
		return mode === 'async' ? (async () => r.ok ? await execute(r.value, context) : r)() : r.ok ? execute(r.value, context) : r
	} }, nestedPipelineOperation, mode === 'sync' ? execute as (value: unknown, context?: ExecutionContext) => Result<any, any> : undefined) as unknown as Step<any, any, any, M>
	return { mode, definition, execute, asStep }
}
function makePipeline<M extends Mode>(mode: M, steps: readonly AnyStep[]): Pipeline<any, any, any, M> {
	return rememberPipeline(configurePipeline(mode, steps)) as Pipeline<any, any, any, M>
}
type FoldBoundary<S extends readonly AnyStep[], B = EmptyBoundary> = S extends readonly [infer H extends AnyStep, ...infer T extends AnyStep[]] ? FoldBoundary<T, AdvanceBoundary<B, H>> : B
type FoldFacts<S extends readonly AnyStep[], Q = unknown> = S extends readonly [infer H extends AnyStep, ...infer T extends AnyStep[]] ? FoldFacts<T, AdvanceOutput<Q, H>> : Q
type Last<S extends readonly unknown[]> = S extends readonly [...unknown[], infer T] ? T : never
type First<S> = S extends DependentStep<infer F, any> ? InputOf<F> : S extends Step<infer I, any, any, any> ? I : S extends RawStep<infer I, any, any, any, any, any> ? I : never
export function createPipeline<M extends Mode, const S extends readonly [AnyStep, ...AnyStep[]]>(config: { mode: M, steps: S }&([First<S[0]>] extends [never] ? never : [Fold<First<S[0]>, never, M, S>] extends [never] ? never : unknown)): Pipeline<First<S[0]>, Fold<First<S[0]>, never, M, S>['value'], Fold<First<S[0]>, never, M, S>['error'], M, ComposedEvidence<EvidenceOf<Last<S>>, FoldFacts<S>>, FoldBoundary<S>> {
	return makePipeline(config.mode, config.steps) as Pipeline<First<S[0]>, Fold<First<S[0]>, never, M, S>['value'], Fold<First<S[0]>, never, M, S>['error'], M, ComposedEvidence<EvidenceOf<Last<S>>, FoldFacts<S>>, FoldBoundary<S>>
}
type Fn = (...args: any[]) => any
interface Rule { value?: unknown, error?: unknown, hasFailure?: true }
interface Entry { mode: Mode, method: Fn, requires?: readonly Rule[] }
// Only normalized auto-factory entries carry the private root invocation.
interface RuntimeEntry extends Entry { readonly factory?: Fn }
type RuntimeRegistry = Record<string, RuntimeEntry>
export interface FluentOverride { readonly input: unknown, readonly value: unknown, readonly error: unknown, readonly mode: Mode, readonly registry: Record<never, never>, readonly boundary: unknown, readonly outputEvidence: unknown, method: Fn }
/** Append a success-channel step; does not model recovery or raw-result transitions. */
export type Next<S extends FluentOverride, O, E = never, T = unknown> = Builder<S['input'], O, S['error'] | E, S['mode'], S['registry'], ComposedEvidence<T, AdvanceFact<S['outputEvidence'], T>>, AppendBoundary<S['boundary'], StartBoundary<T>>>
interface FluentEntry<F extends FluentOverride> extends Entry { readonly fluentSpec: F }
type FluentMethod<I, V, E, M extends Mode, R extends Registry, T, B, Q> = T extends FluentEntry<infer F> ? (F & { readonly input: I, readonly value: V, readonly error: E, readonly mode: M, readonly registry: R, readonly boundary: B, readonly outputEvidence: Q })['method'] : never
interface ArgEntry<F extends Spec & ArgumentsDependent, M extends Mode, C extends Channel, K extends boolean> extends Entry { readonly argSpec: { family: F, mode: M, channel: C, retain: K } }
type ArgMethod<I, V, E, M extends Mode, R extends Registry, T, B, Q> = T extends ArgEntry<infer F, infer SM, infer C, infer K> ? <const A extends F['params']>(...args: A & AcceptedArgs<F, A> & ([Apply<V, E, Configured<AtArgs<F, A>, SM, C, K>, Q>] extends [never] ? never : unknown)) => Builder<I, Apply<V, E, Configured<AtArgs<F, A>, SM, C, K>, Q>['value'], Apply<V, E, Configured<AtArgs<F, A>, SM, C, K>, Q>['error'], M, R, NextEvidence<Q, Configured<AtArgs<F, A>, SM, C, K>>, AdvanceBoundary<B, Configured<AtArgs<F, A>, SM, C, K>>> : never
export type Registry = Record<string, Entry>
export function requires<A extends readonly Rule[]>(): { readonly requires?: A } {
	return {}
}
type Match<V, E, A> = A extends Rule ? (A extends { value: infer I } ? [V] extends [I] ? true : false : true) extends true ? (A extends { error: infer F } ? [E] extends [F] ? true : false : true) extends true ? (A extends { hasFailure: true } ? [E] extends [never] ? false : true : true) : false : false : false
type Available<V, E, A> = A extends readonly Rule[] ? true extends Match<V, E, A[number]> ? true : false : true
declare const state: unique symbol
type UseStep<S> = S extends Pipeline<infer I, infer O, infer E, infer M, infer T, infer B> ? Step<I, O, E, M, T, B> : S
export type Context<I, V, E, M extends Mode, R extends Registry, T = unknown, B = unknown> = Pipeline<I, V, E, M, T, B> & {
	readonly [state]: { input: I, value: V, error: E, mode: M, registry: R }
	use: (<F extends Spec & Dependent>(step: (DependentStep<F, 'sync'> | DependentStep<F, Allowed<M>>)&([V] extends [InputOf<F>] ? unknown : never)) => Builder<I, At<F, V, FactOf<T>>['output'], E | FinalError<At<F, V, FactOf<T>>>, M, R, NextEvidence<FactOf<T>, Configured<F, 'sync'>>, AppendBoundary<B, BoundaryOf<Configured<F, 'sync'>>>>) & (<O, F, J, N>(step: Step<V, O, F, 'sync', J, N> | Step<V, O, F, Allowed<M>, J, N>) => Builder<I, O, E | F, M, R, ComposedEvidence<TerminalOf<J>, AdvanceState<FactOf<T>, J>>, AppendBoundary<B, N>>) & (<O, F, K extends boolean>(step: RecoveryStep<E, O, F, 'sync', K> | RecoveryStep<E, O, F, Allowed<M>, K>) => Builder<I, V | O, F|(K extends true ? E : never), M, R>) & (<O, F, K extends boolean>(step: RawStep<V, E, O, F, 'sync', K> | RawStep<V, E, O, F, Allowed<M>, K>) => Builder<I, O, F|(K extends true ? E : never), M, R>) & (<S extends AnyStep | Pipeline<any, any, any, Mode, any, any>>(step: S & ([S['mode']] extends [Allowed<M>] ? unknown : never) & ([Apply<V, E, UseStep<S>, FactOf<T>>] extends [never] ? never : unknown)) => Builder<I, Apply<V, E, UseStep<S>, FactOf<T>>['value'], Apply<V, E, UseStep<S>, FactOf<T>>['error'], M, R, NextEvidence<FactOf<T>, UseStep<S>>, AdvanceBoundary<B, UseStep<S>>>)
}
type InlineMethods<I, V, E, M extends Mode, R extends Registry, B = unknown> = {
	transform: <O>(fn: (v: V) => O) => Builder<I, O, E, M, R, unknown, AppendBoundary<B, unknown>>
	transformToResult: <O = never, F = never>(fn: (v: V) => Result<O, F>) => Builder<I, O, E | F, M, R, unknown, AppendBoundary<B, unknown>>
	recover: <O>(fn: (e: E) => O) => Builder<I, V | O, never, M, R>
	recoverToResult: <O = never, F = never>(fn: (e: E) => Result<O, F>) => Builder<I, V | O, F, M, R>
	handleResult: <O = never, F = never>(fn: (r: Result<V, E>) => Result<O, F>) => Builder<I, O, F, M, R>
}&(M extends 'async' ? {
	transformAsync: <O>(fn: (v: V) => O) => Builder<I, Awaited<O>, E, M, R, unknown, AppendBoundary<B, unknown>>
	transformToResultAsync: <O = never, F = never>(fn: (v: V) => Result<O, F> | PromiseLike<Result<O, F>>) => Builder<I, O, E | F, M, R, unknown, AppendBoundary<B, unknown>>
	recoverAsync: <O>(fn: (e: E) => O) => Builder<I, V | Awaited<O>, never, M, R>
	recoverToResultAsync: <O = never, F = never>(fn: (e: E) => Result<O, F> | PromiseLike<Result<O, F>>) => Builder<I, V | O, F, M, R>
	handleResultAsync: <O = never, F = never>(fn: (r: Result<V, E>) => Result<O, F> | PromiseLike<Result<O, F>>) => Builder<I, O, F, M, R>
} : Record<never, never>)
export type Builder<I, V, E, M extends Mode, R extends Registry, T = unknown, B = unknown> = Context<I, V, E, M, R, T, B> & InlineMethods<I, V, E, M, R, B>&(string extends keyof R ? Record<never, never> : { [K in keyof R as R[K]['mode'] extends Allowed<M> ? Available<V, E, R[K]['requires']> extends true ? K : never : never]: R[K] extends FluentEntry<any> ? FluentMethod<I, V, E, M, R, R[K], B, FactOf<T>> : R[K] extends ArgEntry<any, any, any, any> ? ArgMethod<I, V, E, M, R, R[K], B, FactOf<T>> : R[K]['method'] })
function createBuilderCore<M extends Mode, R extends RuntimeRegistry>(mode: M, registry: R) {
	const proto = Object.create(null)
	for (const [key, helper] of Object.entries(helpers)) {
		if (mode === 'async' || !key.endsWith('Async')) {
			Object.defineProperty(proto, key, { value(this: { use: (s: any) => any }, fn: any) {
				return this.use((helper as (fn: any) => AnyStep)(fn))
			} })
		}
	}
	for (const [key, entry] of Object.entries(registry)) {
		if (mode === 'async' || entry.mode === 'sync')
			Object.defineProperty(proto, key, { value: entry.method })
	}
	function asStep(s: AnyStep | Pipeline<any, any, any, Mode>): AnyStep {
		return isOwnedPipeline(s) ? (s as Pipeline<any, any, any, Mode>).asStep() : s as AnyStep
	}
	function build(steps: readonly AnyStep[]): any {
		// Only the final fluent object escapes. Do not freeze or register the
		// temporary property record used to configure it.
		const configured = configurePipeline(mode, steps)
		// A method definition, as in the former Object.assign source: it is
		// named use and has no prototype property.
		const { use } = { use(s: AnyStep | Pipeline<any, any, any, Mode>) {
			return build([...steps, asStep(s)])
		} }
		// Plain assignments in Object.assign's source order: the same [[Set]]
		// on the inspectable prototype chain, without the generic copy.
		const pipeline = Object.create(proto)
		pipeline.mode = configured.mode
		pipeline.definition = configured.definition
		pipeline.execute = configured.execute
		pipeline.asStep = configured.asStep
		pipeline.use = use
		return rememberPipeline(pipeline)
	}
	const input = <I = unknown>(): Builder<I, I, never, M, R, unknown, EmptyBoundary> => build([])
	// Native root invocation uses an actual empty Pipeline, not the registry root.
	const root = Object.create(null)
	// The shared fluent prototype is inspectable. If a caller mutates it
	// to observe property assignment, retain the original empty receiver path.
	const canSkipInitial = () => Object.getPrototypeOf(proto) === null
		&& !Object.hasOwn(proto, 'mode') && !Object.hasOwn(proto, 'definition')
		&& !Object.hasOwn(proto, 'execute') && !Object.hasOwn(proto, 'asStep')
		&& !Object.hasOwn(proto, 'use')
	for (const key of [...Object.getOwnPropertyNames(proto), 'use']) {
		const entry = registry[key]
		const factory = entry && Object.hasOwn(entry, 'factory') ? entry.factory : undefined
		Object.defineProperty(root, key, { value: (...args: unknown[]) => {
			// Auto-generated factory methods only append their returned Step.
			// Native entries still receive a real invocation-local empty Pipeline.
			if ((factory || key === 'use') && canSkipInitial())
				return build([asStep(factory ? factory(...args) : args[0] as AnyStep)])
			const initial = build([])
			return initial[key](...args)
		} })
	}
	Object.defineProperty(root, 'input', { value: input })
	return root
}
type AutoFactory = Fn & FactoryMeta<Mode> & AutoMeta
type ArgFactory = Fn & FactoryMeta<Mode> & ArgMeta<any, any, any, any>
type TypedFluentFactory = Fn & FactoryMeta<Mode> & FluentMeta<any, any, any>
type RegistryInput = Record<string, Entry | AutoFactory | ArgFactory | TypedFluentFactory>
type Gate<S> = S extends CaseStep<infer C, any> ? { value: C[keyof C]['input'] } : S extends DependentStep<infer F, any> ? { value: InputOf<F> } : S extends Step<infer I, any, any, any> ? { value: I } : S extends RecoveryStep<infer E, any, any, any, any> ? { error: E } : S extends RawStep<infer I, infer E, any, any, any, any> ? { value: I, error: E } : never
interface AutoEntry<F extends AutoFactory> { mode: F[typeof factoryMode], requires: readonly [Gate<ReturnType<F>>], method: <I, V, E, M extends Mode, R extends Registry, B, T>(this: { readonly [state]: { input: I, value: V, error: E, mode: M, registry: R }, readonly [inputBoundary]: B, readonly [stepEvidence]: T }, ...args: Parameters<F>) => Builder<I, Apply<V, E, ReturnType<F>, FactOf<T>>['value'], Apply<V, E, ReturnType<F>, FactOf<T>>['error'], M, R, NextEvidence<FactOf<T>, ReturnType<F>>, AdvanceBoundary<B, ReturnType<F>>> }
type Normalize<R extends RegistryInput> = { [K in keyof R]: R[K] extends FluentMeta<infer F, infer S, infer M> ? FluentEntry<F> & { mode: M, requires: readonly [Gate<S>] } : R[K] extends ArgMeta<infer F, infer M, infer C, infer K> ? ArgEntry<F, M, C, K> & { mode: M, requires: readonly [Gate<Configured<F, M, C, K>>] } : R[K] extends AutoFactory ? AutoEntry<R[K]> : R[K] extends Entry ? R[K] : never }
// Root methods reuse the same gates as a Pipeline initialized with unknown.
type InitialMethods<M extends Mode, R extends RegistryInput> = InlineMethods<unknown, unknown, never, M, Normalize<R>, EmptyBoundary> & Pick<Context<unknown, unknown, never, M, Normalize<R>, unknown, EmptyBoundary>, 'use'> & (string extends keyof R ? Record<never, never> : {
	[K in keyof R as Normalize<R>[K]['mode'] extends Allowed<M> ? Available<unknown, never, Normalize<R>[K]['requires']> extends true ? K : never : never]:
	R[K] extends FluentMeta<any, any, any> ? FluentMethod<unknown, unknown, never, M, Normalize<R>, Normalize<R>[K], EmptyBoundary, unknown>
		: R[K] extends ArgMeta<any, any, any, any> ? ArgMethod<unknown, unknown, never, M, Normalize<R>, Normalize<R>[K], EmptyBoundary, unknown>
			: R[K] extends AutoFactory ? (...args: Parameters<R[K]>) => Builder<unknown, Apply<unknown, never, ReturnType<R[K]>>['value'], Apply<unknown, never, ReturnType<R[K]>>['error'], M, Normalize<R>, NextEvidence<unknown, ReturnType<R[K]>>, AdvanceBoundary<EmptyBoundary, ReturnType<R[K]>>>
				// Native methods with an explicit Context receiver remain available via input().
				: R[K] extends Entry ? unknown extends ThisParameterType<R[K]['method']> ? R[K]['method'] : never : never
})
const reservedNames = ['then', 'use', 'execute', 'mode', 'definition', 'asStep', 'input', 'async', 'register', '__proto__', 'constructor'] as const
type ReservedName = keyof typeof helpers | typeof reservedNames[number]
type Registration<R, A> = A & Record<Extract<keyof A, keyof R | ReservedName>, never>
export type AsyncBuilderRoot<R extends RegistryInput> = InitialMethods<'async', R> & { input: <I = unknown>() => Builder<I, I, never, 'async', Normalize<R>, unknown, EmptyBoundary> }
export type BuilderRoot<R extends RegistryInput> = InitialMethods<'sync', R> & {
	input: <I = unknown>() => Builder<I, I, never, 'sync', Normalize<R>, unknown, EmptyBoundary>
	async: () => AsyncBuilderRoot<R>
	register: <const A extends RegistryInput>(entries: Registration<R, A>) => BuilderRoot<R & A>
}
function normalizeRegistry(entries: RegistryInput, previous: RuntimeRegistry = Object.create(null)): RuntimeRegistry {
	const registry: RuntimeRegistry = Object.assign(Object.create(null), previous)
	for (const [key, f] of Object.entries(entries)) {
		if (Object.hasOwn(helpers, key) || (reservedNames as readonly string[]).includes(key))
			throw new TypeError(`reserved name: ${key}`)
		if (Object.hasOwn(registry, key))
			throw new TypeError(`duplicate registration: ${key}`)
		if (typeof f === 'function') {
			if (!Object.hasOwn(f, factoryMode) || !getOperationIdentity(f))
				throw new TypeError('unbranded factory')
			registry[key] = Object.freeze({ mode: f[factoryMode], factory: f, method(this: { use: (s: AnyStep) => any }, ...args: unknown[]) {
				return this.use(f(...args))
			} })
		}
		else {
			if (!f || (f.mode !== 'sync' && f.mode !== 'async') || typeof f.method !== 'function')
				throw new TypeError('invalid registry entry')
			registry[key] = Object.freeze({ mode: f.mode, method: f.method })
		}
	}
	return Object.freeze(registry)
}
function createRoot<R extends RegistryInput>(registry: RuntimeRegistry): BuilderRoot<R> {
	const root = createBuilderCore('sync', registry)
	let asyncRoot: AsyncBuilderRoot<R> | undefined
	Object.defineProperties(root, {
		async: { value: () => asyncRoot ??= Object.freeze(createBuilderCore('async', registry)) as AsyncBuilderRoot<R> },
		register: { value: (entries: RegistryInput) => createRoot(normalizeRegistry(entries, registry)) },
	})
	return Object.freeze(root) as BuilderRoot<R>
}
export function createBuilder<const R extends RegistryInput = Record<never, never>>(entries?: Registration<Record<never, never>, R>): BuilderRoot<R> {
	return createRoot(normalizeRegistry(entries ?? {}))
}
