import type { ArgMeta, ArgumentsDependent, At, AtArgs, AutoMeta, CaseStep, Channel, Configured, Definition, Dependent, DependentStep, FactoryMeta, FinalError, FluentMeta, InputOf, Mode, PipelineDefinition, RawStep, RecoveryStep, Result, Spec, Step } from './core'
import { factoryMode, getOperationIdentity, getRuntime, rememberRuntime, requireOwnedStep, success, verifyResult } from './core'
import * as helpers from './inline'

type Completion<M extends Mode, T> = M extends 'sync' ? T : Promise<T>
interface AnyStep { readonly channel: 'success' | 'failure' | 'result', readonly mode: Mode, readonly definition: Definition, readonly run: (r: Result<any, any>) => Result<any, any> | Promise<Result<any, any>> }
interface State<V, E> { value: V, error: E }
type ApplyOne<V, E, S> = S extends DependentStep<infer F, any> ? [V] extends [InputOf<F>] ? State<At<F, V>['output'], E | FinalError<At<F, V>>> : never : S extends Step<infer I, infer O, infer F, any> ? [V] extends [I] ? State<O, E | F> : never
	: S extends RecoveryStep<infer I, infer O, infer F, any, infer K> ? [E] extends [I] ? State<V | O, F|(K extends true ? E : never)> : never
		: S extends RawStep<infer I, infer IE, infer O, infer F, any, infer K> ? [V, E] extends [I, IE] ? State<O, F|(K extends true ? E : never)> : never : never
type Invalid<V, E, S> = S extends unknown ? [ApplyOne<V, E, S>] extends [never] ? true : false : never
type Apply<V, E, S> = true extends Invalid<V, E, S> ? never : ApplyOne<V, E, S>
type Allowed<M extends Mode> = [M] extends ['async'] ? Mode : 'sync'
type Fold<V, E, M extends Mode, S extends readonly AnyStep[]> = S extends readonly [infer H extends AnyStep, ...infer T extends AnyStep[]] ? H['mode'] extends Allowed<M> ? Apply<V, E, H> extends infer N ? [N] extends [never] ? never : [N] extends [State<infer O, infer F>] ? Fold<O, F, M, T> : never : never : never : State<V, E>
export interface Pipeline<I, O, E, M extends Mode> { readonly mode: M, readonly definition: PipelineDefinition, execute: (input: I) => Completion<M, Result<O, E>>, asStep: () => Step<I, O, E, M> }
const nestedPipelineOperation = Symbol('pipeline.asStep')
const ownedPipelines = new WeakSet<object>()
function rememberPipeline<P extends object>(pipeline: P): P {
	ownedPipelines.add(pipeline)
	return pipeline
}
export function isOwnedPipeline(value: object): boolean {
	return ownedPipelines.has(value)
}
function makePipeline<M extends Mode>(mode: M, steps: readonly AnyStep[]): Pipeline<any, any, any, M> {
	if (mode !== 'sync' && mode !== 'async')
		throw new TypeError('invalid pipeline mode')
	const snapshot = Object.freeze([...steps])
	for (const s of snapshot) {
		requireOwnedStep(s)
		if (mode === 'sync' && s.mode !== 'sync')
			throw new TypeError('async in sync')
	}
	const definition: PipelineDefinition = Object.freeze({ kind: 'pipeline', mode, steps: Object.freeze(snapshot.map(s => s.definition)) })
	const runs = Object.freeze(definition.steps.map(d => getRuntime(d)!))
	const execute = (input: unknown) => {
		if (mode === 'async') {
			return (async () => {
				let r: Result<any, any> = success(input)
				for (const run of runs)r = verifyResult(await run(r))
				return r
			})()
		}
		let r: Result<any, any> = success(input)
		for (const run of runs) {
			r = verifyResult(run(r))
		}
		return r
	}
	const asStep = () => rememberRuntime(Object.freeze({ mode, channel: 'success', definition: Object.freeze({ operation: 'use', mode, channel: 'success', retainFailure: false, failureInventory: 'declared' as const, failures: Object.freeze([]), failurePolicy: 'forward', params: Object.freeze([]), children: Object.freeze([Object.freeze({ role: 'pipeline', definition })]) }), run: (r: Result<unknown, unknown>) => mode === 'async' ? (async () => r.ok ? await execute(r.value) : r)() : r.ok ? execute(r.value) : r }), nestedPipelineOperation) as unknown as Step<any, any, any, M>
	return rememberPipeline(Object.freeze({ mode, definition, execute, asStep })) as Pipeline<any, any, any, M>
}
type First<S> = S extends DependentStep<infer F, any> ? InputOf<F> : S extends Step<infer I, any, any, any> ? I : S extends RawStep<infer I, any, any, any, any, any> ? I : never
export function createPipeline<M extends Mode, const S extends readonly [AnyStep, ...AnyStep[]]>(config: { mode: M, steps: S }&([First<S[0]>] extends [never] ? never : [Fold<First<S[0]>, never, M, S>] extends [never] ? never : unknown)): Pipeline<First<S[0]>, Fold<First<S[0]>, never, M, S>['value'], Fold<First<S[0]>, never, M, S>['error'], M> {
	return makePipeline(config.mode, config.steps)
}
type Fn = (...args: any[]) => any
interface Rule { value?: unknown, error?: unknown, hasFailure?: true }
interface Entry { mode: Mode, method: Fn, requires?: readonly Rule[] }
export interface FluentOverride { readonly input: unknown, readonly value: unknown, readonly error: unknown, readonly mode: Mode, readonly registry: Record<never, never>, method: Fn }
/** Append a success-channel step; does not model recovery or raw-result transitions. */
export type Next<S extends FluentOverride, O, E = never> = Builder<S['input'], O, S['error'] | E, S['mode'], S['registry']>
interface FluentEntry<F extends FluentOverride> extends Entry { readonly fluentSpec: F }
type FluentMethod<I, V, E, M extends Mode, R extends Registry, T> = T extends FluentEntry<infer F> ? (F & { readonly input: I, readonly value: V, readonly error: E, readonly mode: M, readonly registry: R })['method'] : never
interface ArgEntry<F extends Spec & ArgumentsDependent, M extends Mode, C extends Channel, K extends boolean> extends Entry { readonly argSpec: { family: F, mode: M, channel: C, retain: K } }
type ArgMethod<I, V, E, M extends Mode, R extends Registry, T> = T extends ArgEntry<infer F, infer SM, infer C, infer K> ? <const A extends F['params']>(...args: A & ([Apply<V, E, Configured<AtArgs<F, A>, SM, C, K>>] extends [never] ? never : unknown)) => Builder<I, Apply<V, E, Configured<AtArgs<F, A>, SM, C, K>>['value'], Apply<V, E, Configured<AtArgs<F, A>, SM, C, K>>['error'], M, R> : never
export type Registry = Record<string, Entry>
export function requires<A extends readonly Rule[]>(): { readonly requires?: A } {
	return {}
}
type Match<V, E, A> = A extends Rule ? (A extends { value: infer I } ? [V] extends [I] ? true : false : true) extends true ? (A extends { error: infer F } ? [E] extends [F] ? true : false : true) extends true ? (A extends { hasFailure: true } ? [E] extends [never] ? false : true : true) : false : false : false
type Available<V, E, A> = A extends readonly Rule[] ? true extends Match<V, E, A[number]> ? true : false : true
declare const state: unique symbol
export type Context<I, V, E, M extends Mode, R extends Registry> = Pipeline<I, V, E, M> & {
	readonly [state]: { input: I, value: V, error: E, mode: M, registry: R }
	use: (<F extends Spec & Dependent>(step: (DependentStep<F, 'sync'> | DependentStep<F, Allowed<M>>)&([V] extends [InputOf<F>] ? unknown : never)) => Builder<I, At<F, V>['output'], E | FinalError<At<F, V>>, M, R>) & (<O, F>(step: Step<V, O, F, 'sync'> | Step<V, O, F, Allowed<M>>) => Builder<I, O, E | F, M, R>) & (<O, F, K extends boolean>(step: RecoveryStep<E, O, F, 'sync', K> | RecoveryStep<E, O, F, Allowed<M>, K>) => Builder<I, V | O, F|(K extends true ? E : never), M, R>) & (<O, F, K extends boolean>(step: RawStep<V, E, O, F, 'sync', K> | RawStep<V, E, O, F, Allowed<M>, K>) => Builder<I, O, F|(K extends true ? E : never), M, R>)
}
type InlineMethods<I, V, E, M extends Mode, R extends Registry> = {
	transform: <O>(fn: (v: V) => O) => Builder<I, O, E, M, R>
	transformToResult: <O = never, F = never>(fn: (v: V) => Result<O, F>) => Builder<I, O, E | F, M, R>
	recover: <O>(fn: (e: E) => O) => Builder<I, V | O, never, M, R>
	recoverToResult: <O = never, F = never>(fn: (e: E) => Result<O, F>) => Builder<I, V | O, F, M, R>
	handleResult: <O = never, F = never>(fn: (r: Result<V, E>) => Result<O, F>) => Builder<I, O, F, M, R>
}&(M extends 'async' ? {
	transformAsync: <O>(fn: (v: V) => O) => Builder<I, Awaited<O>, E, M, R>
	transformToResultAsync: <O = never, F = never>(fn: (v: V) => Result<O, F> | PromiseLike<Result<O, F>>) => Builder<I, O, E | F, M, R>
	recoverAsync: <O>(fn: (e: E) => O) => Builder<I, V | Awaited<O>, never, M, R>
	recoverToResultAsync: <O = never, F = never>(fn: (e: E) => Result<O, F> | PromiseLike<Result<O, F>>) => Builder<I, V | O, F, M, R>
	handleResultAsync: <O = never, F = never>(fn: (r: Result<V, E>) => Result<O, F> | PromiseLike<Result<O, F>>) => Builder<I, O, F, M, R>
} : Record<never, never>)
export type Builder<I, V, E, M extends Mode, R extends Registry> = Context<I, V, E, M, R> & InlineMethods<I, V, E, M, R>&(string extends keyof R ? Record<never, never> : { [K in keyof R as R[K]['mode'] extends Allowed<M> ? Available<V, E, R[K]['requires']> extends true ? K : never : never]: R[K] extends FluentEntry<any> ? FluentMethod<I, V, E, M, R, R[K]> : R[K] extends ArgEntry<any, any, any, any> ? ArgMethod<I, V, E, M, R, R[K]> : R[K]['method'] })
function createBuilderCore<M extends Mode, const R extends Registry = Record<never, never>>(config: { mode: M, methods?: R }) {
	const proto = Object.create(null)
	const mode = config.mode
	for (const [key, helper] of Object.entries(helpers)) {
		if (mode === 'async' || !key.endsWith('Async')) {
			Object.defineProperty(proto, key, { value(this: { use: (s: any) => any }, fn: any) {
				return this.use((helper as (fn: any) => AnyStep)(fn))
			} })
		}
	}
	for (const [key, entry] of Object.entries(config.methods ?? {})) {
		if (Object.hasOwn(helpers, key) || ['then', 'use', 'execute', 'mode', 'definition', 'asStep', 'input', '__proto__', 'constructor'].includes(key))
			throw new TypeError('reserved name')
		if (mode === 'async' || entry.mode === 'sync')
			Object.defineProperty(proto, key, { value: entry.method })
	}
	function build(steps: readonly AnyStep[]): any {
		return rememberPipeline(Object.freeze(Object.assign(Object.create(proto), makePipeline(mode, steps), { use(s: AnyStep) {
			return build([...steps, s])
		} })))
	}
	return { input: <I = unknown>(): Builder<I, I, never, M, R> => build([]) }
}
type AutoFactory = Fn & FactoryMeta<Mode> & AutoMeta
type ArgFactory = Fn & FactoryMeta<Mode> & ArgMeta<any, any, any, any>
type TypedFluentFactory = Fn & FactoryMeta<Mode> & FluentMeta<any, any, any>
type RegistryInput = Record<string, Entry | AutoFactory | ArgFactory | TypedFluentFactory>
type Gate<S> = S extends CaseStep<infer C, any> ? { value: C[keyof C]['input'] } : S extends DependentStep<infer F, any> ? { value: InputOf<F> } : S extends Step<infer I, any, any, any> ? { value: I } : S extends RecoveryStep<infer E, any, any, any, any> ? { error: E } : S extends RawStep<infer I, infer E, any, any, any, any> ? { value: I, error: E } : never
interface AutoEntry<F extends AutoFactory> { mode: F[typeof factoryMode], requires: readonly [Gate<ReturnType<F>>], method: <I, V, E, M extends Mode, R extends Registry>(this: Context<I, V, E, M, R>, ...args: Parameters<F>) => Builder<I, Apply<V, E, ReturnType<F>>['value'], Apply<V, E, ReturnType<F>>['error'], M, R> }
type Normalize<R extends RegistryInput> = { [K in keyof R]: R[K] extends FluentMeta<infer F, infer S, infer M> ? FluentEntry<F> & { mode: M, requires: readonly [Gate<S>] } : R[K] extends ArgMeta<infer F, infer M, infer C, infer K> ? ArgEntry<F, M, C, K> & { mode: M, requires: readonly [Gate<Configured<F, M, C, K>>] } : R[K] extends AutoFactory ? AutoEntry<R[K]> : R[K] extends Entry ? R[K] : never }
export function createBuilder<M extends Mode, const R extends RegistryInput = Record<never, never>>(config: { mode: M, methods?: R }) {
	const normalized: Registry = Object.fromEntries(Object.entries(config.methods ?? {})
		.map(([key, f]) => {
			if (typeof f !== 'function')
				return [key, f]
			if (!Object.hasOwn(f, factoryMode) || !getOperationIdentity(f))
				throw new TypeError('unbranded factory')
			return [key, { mode: f[factoryMode], method(this: { use: (s: AnyStep) => any }, ...args: unknown[]) {
				return this.use(f(...args))
			} }]
		}))
	return createBuilderCore({ mode: config.mode, methods: normalized as Normalize<R> })
}
