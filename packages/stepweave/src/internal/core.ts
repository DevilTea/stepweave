import type { FluentOverride, Pipeline } from './pipeline'
import type { ExecutionContext, RecursiveMetadata } from './references'
import { listOwnKeys } from './own-keys'
import { checkExecutionReference, initializeReferences, requireConfigurableReference } from './references'

export interface Success<O> { readonly ok: true, readonly value: O }
export interface Failure<E> { readonly ok: false, readonly error: E }
export type Result<O, E = never> = Success<O> | Failure<E>
export const success = <O>(value: O): Success<O> => ({ ok: true, value })
export const failure = <E>(error: E): Failure<E> => ({ ok: false, error })
export type Mode = 'sync' | 'async'
type Complete<M extends Mode, T> = M extends 'sync' ? T : Promise<T>
type Callback<M extends Mode, T> = M extends 'sync' ? T : T | PromiseLike<T>
export type Channel = 'success' | 'failure' | 'result'
type Policy = 'own' | 'forward' | 'project'
export type Definition = { readonly operation: string, readonly recursive?: RecursiveMetadata, readonly evidence?: unknown, readonly boundary?: unknown, readonly mode: Mode, readonly description?: string, readonly failureDocs?: Readonly<Record<string, { readonly description: string }>>, readonly caseFailureDocs?: Readonly<Record<string, Readonly<Record<string, { readonly description: string }>>>>, readonly channel: Channel, readonly retainFailure: boolean, readonly dependent?: true, readonly failurePolicy?: Policy, readonly inline?: 'value' | 'result', readonly cases?: Readonly<Record<string, readonly string[]>>, readonly selectedCase?: string, readonly params: readonly unknown[], readonly children: readonly { readonly role: PropertyKey, readonly definition: Definition | PipelineDefinition }[] }&({ readonly failureInventory: 'opaque', readonly failures?: never } | { readonly failureInventory: 'declared', readonly failures: readonly string[] })
type Execution = (result: Result<any, any>, context?: ExecutionContext) => Result<any, any> | Promise<Result<any, any>>
interface RuntimeStep { readonly definition: Definition, readonly run: Execution }
// A nested synchronous Pipeline Step may also expose its Pipeline executor,
// and a bound leaf Step its leaf body.
// For a fresh successful input, run(success(value)) and direct(value) perform
// the same reference check and the same execution. Every synchronous Pipeline
// executor returns success(input) or the Result of an owned run that verified
// it, and a bound leaf returns a fresh Result from its trusted kernel without
// a per-call check (Round 62), so callers of direct do not verify it either.
type DirectExecution = (value: unknown, context?: ExecutionContext) => Result<any, any>
interface RuntimeReference { readonly run: Execution, readonly operation: symbol, readonly direct?: DirectExecution, readonly source?: ImplementationSource }
// Configured nodes have one immutable execution reference. Public descriptors remain metadata.
// Ownership marks are private class fields stamped on an existing object
// through a constructor that returns its argument. Like a WeakMap or WeakSet
// entry a mark cannot be read, forged or copied from outside, and a Proxy,
// heir or spread copy has none, but no weak table holds every marked object.
class BrandTarget {
	constructor(target: object) {
		return target
	}
}
// Each Definition built here carries a private runtime slot, stamped before
// the Definition is frozen and filled once when its Step is configured.
class RuntimeSlot extends BrandTarget {
	#runtime: RuntimeReference | undefined = undefined
	static stamp<D extends object>(definition: D): D {
		return new RuntimeSlot(definition) as unknown as D
	}

	static get(value: unknown): RuntimeReference | undefined {
		return typeof value === 'object' && value !== null && #runtime in value ? value.#runtime : undefined
	}

	static set(definition: object, runtime: RuntimeReference): void {
		if (!(#runtime in definition))
			throw new TypeError('unowned Definition')
		definition.#runtime = runtime
	}
}
// Every Definition that a Step can register must come from here.
// Its signature mirrors Object.freeze so literal metadata keeps its type.
export function freezeDefinition<D extends { [key: string]: V | null | undefined | object }, V extends string | bigint | number | boolean | symbol>(definition: D): Readonly<D>
export function freezeDefinition<D extends object>(definition: D): Readonly<D>
export function freezeDefinition<D extends object>(definition: D): Readonly<D> {
	return Object.freeze(RuntimeSlot.stamp(definition))
}
// Step ownership is a mark that rememberRuntime stamps before it freezes the
// Step. A shared case or dependent view is registered again without a second
// stamp.
class StepBrand extends BrandTarget {
	#step = true
	static stamp<S extends object>(step: S): S {
		return StepBrand.has(step) ? step : new StepBrand(step) as unknown as S
	}

	static has(value: unknown): boolean {
		return typeof value === 'object' && value !== null && #step in value
	}
}
// Pipeline ownership is a mark stamped before the Pipeline is frozen.
class PipelineBrand extends BrandTarget {
	#pipeline = true
	static stamp<P extends object>(pipeline: P): P {
		return new PipelineBrand(pipeline) as unknown as P
	}

	static has(value: unknown): boolean {
		return typeof value === 'object' && value !== null && #pipeline in value
	}
}
export function rememberPipeline<P extends object>(pipeline: P): Readonly<P> {
	return Object.freeze(PipelineBrand.stamp(pipeline))
}
export function isOwnedPipeline(value: object): boolean {
	return PipelineBrand.has(value)
}

const noChildren: Readonly<Record<PropertyKey, Step<unknown, unknown, unknown, Mode>>> = Object.freeze({})
const noRoles: readonly PropertyKey[] = Object.freeze([])
const factoryIdentities = new WeakMap<object, symbol>()
export function registerOperationFactory<F extends object>(factory: F, identity: symbol): F {
	factoryIdentities.set(factory, identity)
	return factory
}
export function getOperationIdentity(value: Definition | ((...args: any[]) => unknown)): symbol | undefined {
	return typeof value === 'function' ? factoryIdentities.get(value) : RuntimeSlot.get(value)?.operation
}
// The implementation source is kept in the runtime record, so configuring a
// Step registers one private association instead of two.
type ImplementationSource = ((...args: never[]) => unknown) | Readonly<Record<string, (...args: never[]) => unknown>>
export function rememberRuntime<S extends RuntimeStep>(step: S, operation: symbol, direct?: DirectExecution, source?: ImplementationSource): S {
	const prior = RuntimeSlot.get(step.definition)
	if (prior && (prior.run !== step.run || prior.operation !== operation || prior.direct !== direct))
		throw new TypeError('conflicting runtime')
	if (!prior) {
		initializeReferences(step.definition)
		RuntimeSlot.set(step.definition, Object.freeze(direct ? source ? { run: step.run, operation, direct, source } : { run: step.run, operation, direct } : source ? { run: step.run, operation, source } : { run: step.run, operation }))
	}
	else { requireConfigurableReference(step.definition) }
	return Object.freeze(StepBrand.stamp(step))
}
export function requireOwnedStep(step: RuntimeStep): void {
	if (!StepBrand.has(step))
		throw new TypeError('unowned configured Step')
	requireConfigurableReference(step.definition)
}
export function getRuntime(definition: Definition): Execution | undefined {
	return RuntimeSlot.get(definition)?.run
}
export function getDirectRuntime(definition: Definition): DirectExecution | undefined {
	return RuntimeSlot.get(definition)?.direct
}
export function getImplementationSource(definition: Definition): Readonly<Record<string, string>> | undefined {
	const source = RuntimeSlot.get(definition)?.source
	const callbacks = typeof source === 'function' ? { execute: source } : source
	return callbacks && Object.freeze(Object.fromEntries(Object.entries(callbacks)
		.map(([name, fn]) => [name, Function.prototype.toString.call(fn)])))
}
export function verifyResult(r: any) {
	if (r && typeof r.then === 'function')
		throw new TypeError('thenable in sync callback')
	if (!r || typeof r.ok !== 'boolean' || !Object.hasOwn(r, r.ok ? 'value' : 'error'))
		throw new TypeError('invalid Result')
	return r
}
export function completeResult(mode: Mode, next: any, check: (result: any) => any = verifyResult) {
	return mode === 'async'
		? Promise.resolve(next)
				.then(check)
		: check(next)
}
export function runChannel(mode: Mode, channel: Channel, r: Result<unknown, unknown>, invoke: () => any) {
	const execute = () => {
		if ((channel === 'success' && !r.ok) || (channel === 'failure' && r.ok))
			return r
		return invoke()
	}
	return mode === 'async' ? (async () => await execute())() : execute()
}
// A closed synchronous success-channel leaf needs neither child dispatch nor
// case selection. Keep callbacks/context invocation-local, including the
// provenance set for projected failures (escaped or reentrant callbacks cannot
// authorize another invocation's failure).
export function requireDeclaredCode(codes: readonly string[], error: any): void {
	// An index loop over the frozen, internal code list: the same strict
	// comparison for string codes, without the generic includes call on
	// frozen elements (Round 68).
	if (error) {
		const code = error.code
		for (let index = 0; index < codes.length; index++) {
			if (codes[index] === code)
				return
		}
	}
	throw new TypeError('undeclared own failure')
}
function declaredError(codes: readonly string[], args: [string, unknown?]) {
	const error = args.length === 1 ? { code: args[0] } : { code: args[0], payload: args[1] }
	requireDeclaredCode(codes, error)
	return error
}
function createSyncLeafExecutor(definition: Definition, codes: readonly string[], policy: 'own' | 'project', execute: (ctx: any) => any, projectOwn: (error: unknown) => unknown): Execution {
	let reference: symbol | null | undefined = null
	if (policy === 'own') {
		return (r, context) => {
			if (reference !== undefined)
				reference = checkExecutionReference(definition, reference, context)
			if (!r.ok)
				return r
			const fail = (...args: [string, unknown?]) => failure(declaredError(codes, args))
			const result = verifyResult(execute({ success, fail, children: Object.freeze({}), value: r.ok ? r.value : undefined }))
			if (!result.ok)
				requireDeclaredCode(codes, result.error)
			return result
		}
	}
	return (r, context) => {
		if (reference !== undefined)
			reference = checkExecutionReference(definition, reference, context)
		if (!r.ok)
			return r
		let observed: WeakSet<object> | undefined
		const failWith = (error: unknown) => {
			const result = failure(error)
			;(observed ??= new WeakSet<object>()).add(result)
			return result
		}
		const fail = (...args: [string, unknown?]) => failWith(projectOwn(declaredError(codes, args)))
		const result = verifyResult(execute({ success, fail, children: Object.freeze({}), value: r.ok ? r.value : undefined, failWith }))
		if (!result.ok && !observed?.has(result))
			throw new TypeError('unrecognized failure result')
		return result
	}
}
// Trusted built-in factories opt in to setup-bound executors by their
// operation identity. Each opt-in keeps its own set.
function trustedOperations() {
	let identities: Set<symbol> | undefined
	return {
		add<F extends (...params: never[]) => unknown>(factory: F): F {
			const identity = getOperationIdentity(factory)
			if (!identity)
				throw new TypeError('unregistered factory')
			identities ??= new Set()
			identities.add(identity)
			return factory
		},
		has: (identity: symbol) => identities?.has(identity) === true,
	}
}
const boundLeafOperations = trustedOperations()
// A bound leaf also exposes direct(value), which performs exactly what
// run(success(value)) performs without allocating the incoming Result.
interface BoundLeafExecutor { readonly run: Execution, readonly direct: DirectExecution }

// Only closed own or projected kernels that return exactly one fresh result
// from success or fail may bind their helpers outside the invocation.
export function bindInternalLeafHelpers<F extends (...params: never[]) => unknown>(factory: F): F {
	return boundLeafOperations.add(factory)
}

// The two bound leaf executors repeat the same reference check and run
// wrapper on purpose. Sharing them through one helper that calls the kernel
// step made trim/min about 14% slower in a paired measurement.

// Bound leaves skip per-call Result verification (Round 62, an exception to
// the issue 31 rule that the owner approved on 2026-12-13). Only library
// kernels registered through bindInternalLeafHelpers reach these executors,
// and each returns exactly one fresh Result minted by success or fail. That
// contract is checked by the kernel tests, not on every call. Custom Steps
// keep every check in createSyncLeafExecutor.

// An own kernel still requires a declared code on failure. The fail helper
// is created once per configured Step and reused by every call.
function createBoundOwnLeafExecutor(definition: Definition, codes: readonly string[], execute: (ctx: any) => any): BoundLeafExecutor {
	let reference: symbol | null | undefined = null
	const fail = (...args: [string, unknown?]) => failure(declaredError(codes, args))
	const direct: DirectExecution = (value, context) => {
		if (reference !== undefined)
			reference = checkExecutionReference(definition, reference, context)
		const result = execute({ success, fail, value })
		if (!result.ok)
			requireDeclaredCode(codes, result.error)
		return result
	}
	return {
		direct,
		run: (r, context) => {
			if (r.ok)
				return direct(r.value, context)
			if (reference !== undefined)
				reference = checkExecutionReference(definition, reference, context)
			return r
		},
	}
}

function createBoundProjectLeafExecutor(definition: Definition, codes: readonly string[], execute: (ctx: any) => any, projectOwn: (error: unknown) => unknown): BoundLeafExecutor {
	let reference: symbol | null | undefined = null
	const fail = (...args: [string, unknown?]) => failure(projectOwn(declaredError(codes, args)))
	const direct: DirectExecution = (value, context) => {
		if (reference !== undefined)
			reference = checkExecutionReference(definition, reference, context)
		return execute({ success, fail, value })
	}
	return {
		direct,
		run: (r, context) => {
			if (r.ok)
				return direct(r.value, context)
			if (reference !== undefined)
				reference = checkExecutionReference(definition, reference, context)
			return r
		},
	}
}
const reusableChildOperations = trustedOperations()

// Only trusted built-in factories that never expose their handles opt in.
export function reuseInternalChildHandles<F extends (...params: never[]) => unknown>(factory: F): F {
	return reusableChildOperations.add(factory)
}

function makeProjectChildHandles(roles: readonly PropertyKey[], kids: Readonly<Record<PropertyKey, RuntimeStep>>, directs: readonly (DirectExecution | undefined)[], context?: ExecutionContext) {
	return Object.freeze(Object.fromEntries(roles.map((role, index) => {
		const child = kids[role]!
		const direct = directs[index]
		return [role, direct
			? (value: unknown) => direct(value, context)
			: (value: unknown) => verifyResult(child.run(success(value), context))]
	})))
}
function createSyncProjectChildrenExecutor(definition: Definition, codes: readonly string[], execute: (ctx: any) => any, projectOwn: (error: unknown) => unknown, roles: readonly PropertyKey[], kids: Readonly<Record<PropertyKey, RuntimeStep>>, reuse: boolean): Execution {
	let reference: symbol | null | undefined = null
	// Owned children are already registered; their runtime record is final.
	const directs = roles.map(role => RuntimeSlot.get(kids[role]!.definition)?.direct)
	if (reuse) {
		let contextFreeChildren: ReturnType<typeof makeProjectChildHandles> | undefined
		// Trusted built-in kernels return exactly one fresh Result minted by
		// success, fail or failWith, so their helpers can be bound once, as for
		// bound leaves. Custom kernels keep per-call failure provenance below.
		const failWith = (error: unknown) => failure(error)
		const fail = (...args: [string, unknown?]) => failure(projectOwn(declaredError(codes, args)))
		return (r, context) => {
			if (reference !== undefined)
				reference = checkExecutionReference(definition, reference, context)
			if (!r.ok)
				return r
			// Only built-in kernels that keep child handles internal opt in.
			// Recursive calls still get handles bound to the current context.
			const children = context === undefined
				? contextFreeChildren ??= makeProjectChildHandles(roles, kids, directs)
				: makeProjectChildHandles(roles, kids, directs, context)
			const result = execute({ success, fail, children, value: r.ok ? r.value : undefined, failWith })
			// Record which helper minted the Result before the checked then
			// lookup can invoke user code and rewrite it.
			const producedFailure = result.ok === false
			verifyResult(result)
			if (!result.ok && !producedFailure)
				throw new TypeError('unrecognized failure result')
			return result
		}
	}
	return (r, context) => {
		if (reference !== undefined)
			reference = checkExecutionReference(definition, reference, context)
		if (!r.ok)
			return r
		let observed: WeakSet<object> | undefined
		const failWith = (error: unknown) => {
			const result = failure(error)
			;(observed ??= new WeakSet<object>()).add(result)
			return result
		}
		const fail = (...args: [string, unknown?]) => failWith(projectOwn(declaredError(codes, args)))
		const children = makeProjectChildHandles(roles, kids, directs, context)
		const result = verifyResult(execute({ success, fail, children, value: r.ok ? r.value : undefined, failWith }))
		if (!result.ok && !observed?.has(result))
			throw new TypeError('unrecognized failure result')
		return result
	}
}
// Required phantom contract rejects hand-written Steps; runtime ownership still guards spreads and JS.
declare const contract: unique symbol
export declare const stepEvidence: unique symbol
export type LocalEvidence<T> = unknown extends T ? unknown : { readonly kind: 'local', readonly terminal: T }
export type ComposedEvidence<T, Q> = unknown extends T ? unknown extends Q ? unknown : { readonly kind: 'composed', readonly terminal: T, readonly output: Q } : { readonly kind: 'composed', readonly terminal: T, readonly output: Q }
export interface EvidenceCarrier<T> { readonly [stepEvidence]: T }
export type TerminalOf<T> = T extends { readonly terminal: infer E } ? E : unknown
export type FactOf<T> = T extends { readonly kind: 'composed', readonly output: infer Q } ? Q : T extends { readonly kind: 'local', readonly terminal: infer E } ? OutputFact<E> : unknown
export type EvidenceOf<S> = S extends EvidenceCarrier<infer T> ? TerminalOf<T> : S extends DependentStep<infer F, any> ? F extends { readonly evidence: infer T } ? T : unknown : unknown
export declare const inputBoundary: unique symbol
export interface BoundaryCarrier<B> { readonly [inputBoundary]: B }
export interface EmptyBoundary { readonly empty: true }
export type Relation<T> = T extends { readonly preserves: infer R extends string } ? R : unknown
export type StartBoundary<T> = T extends { readonly input: infer I } ? { initial: I, refined: T extends { readonly refinement: infer F } ? F : unknown, relation: Relation<T>, clean: true } : unknown
export type BoundaryOf<S> = S extends BoundaryCarrier<infer B> ? B : StartBoundary<EvidenceOf<S>>
type IsUnion<T, U = T> = T extends unknown ? [U] extends [T] ? false : true : never
type ConcreteRelation<R> = [R] extends [string] ? [R] extends [never] ? false : true extends IsUnion<R> ? false : Record<never, never> extends Record<Extract<R, string>, never> ? false : true : false
export type AppendBoundary<B, N> = [B] extends [EmptyBoundary] ? N : [N] extends [EmptyBoundary] ? B : B extends { initial: infer I, refined: infer F, relation: infer R, clean: infer C } ? N extends { initial: unknown, refined: infer G, relation: infer Q, clean: true } ? ConcreteRelation<R> extends true ? [R, Q] extends [Q, R] ? { initial: I, refined: unknown extends G ? F : G, relation: R, clean: C } : { initial: I, refined: F, relation: unknown, clean: false } : { initial: I, refined: F, relation: unknown, clean: false } : { initial: I, refined: F, relation: unknown, clean: false } : unknown
export type AdvanceBoundary<B, S> = S extends { channel: 'success' } ? AppendBoundary<B, BoundaryOf<S>> : unknown
export type EvidenceOption<F> = F extends { readonly evidence: infer T } ? { readonly evidence: T } : Record<never, never>
export type OutputFact<T> = T extends { readonly outputFact: infer Q } ? Q : unknown
export type AdvanceFact<Q, T> = T extends { readonly outputFact: infer F } ? F : T extends { readonly preservesOutput: infer P } ? [Q] extends [P] ? Q : unknown : unknown
export type AdvanceState<Q, T> = T extends { readonly kind: 'composed', readonly output: infer F } ? F : T extends { readonly kind: 'local', readonly terminal: infer E } ? AdvanceFact<Q, E> : unknown
export type AdvanceOutput<Q, S> = S extends { channel: 'success' } ? S extends EvidenceCarrier<infer T> ? AdvanceState<Q, T> : AdvanceFact<Q, EvidenceOf<S>> : unknown
export type NextEvidence<Q, S> = ComposedEvidence<EvidenceOf<S>, AdvanceOutput<Q, S>>
export interface Step<I, O, E, M extends Mode = 'sync', T = unknown, B = StartBoundary<TerminalOf<T>>> extends EvidenceCarrier<T> { readonly [inputBoundary]: B, readonly [contract]: { input: (value: I) => void, output: O, error: E }, readonly case?: never, readonly forInput?: never, readonly channel: 'success', readonly mode: M, readonly definition: Definition, readonly run: <P = never>(r: Result<I, P>) => Complete<M, Result<O, P | E>> }
export interface RecoveryStep<E, O, F, M extends Mode, K extends boolean = false> { readonly [contract]: { errorInput: (value: E) => void, output: O, error: F }, readonly channel: 'failure', readonly retainFailure: K, readonly mode: M, readonly definition: Definition, readonly run: <V = never, P extends E = never>(r: Result<V, P>) => Complete<M, Result<V | O, F|(K extends true ? P : never)>> }
export interface RawStep<I, E, O, F, M extends Mode, K extends boolean = false> { readonly [contract]: { input: (value: I) => void, errorInput: (value: E) => void, output: O, error: F }, readonly channel: 'result', readonly retainFailure: K, readonly mode: M, readonly definition: Definition, readonly run: <P extends E = never>(r: Result<I, P>) => Complete<M, Result<O, F|(K extends true ? P : never)>> }
export type Input<S> = S extends Pipeline<infer I, any, any, any, any, any> ? I : S extends Step<infer I, any, any, any> ? I : S extends DependentStep<infer F, Mode> ? InputOf<F> : never
export type Output<S> = S extends Pipeline<any, infer O, any, any, any, any> ? O : S extends Step<any, infer O, any, any> ? O : S extends DependentStep<infer F, Mode> ? At<F, InputOf<F>>['output'] : never
export type ErrorOf<S> = S extends Pipeline<any, any, infer E, any, any, any> ? E : S extends Step<any, any, infer E, any> ? E : S extends DependentStep<infer F, Mode> ? FinalError<At<F, InputOf<F>>> : never
type Kids<M extends Mode> = Readonly<Record<PropertyKey, Step<never, unknown, unknown, M extends 'sync' ? 'sync' : Mode>>>
export interface Spec { input?: unknown, error?: unknown, output: unknown, failures?: object, failureOutput?: { kind: 'forward' } | { kind: 'project', error: unknown }, children?: Kids<Mode>, params?: unknown[] }
export type Failures<F> = F extends { failures: infer X extends object } ? X : Record<never, never>
export type Children<F> = F extends { children: infer X extends Kids<Mode> } ? X : Record<never, never>
export type Own<F> = { [K in keyof F & string]-?: [F[K]] extends [void] ? { readonly code: K, readonly payload?: undefined } : { readonly code: K, readonly payload: F[K] } }[keyof F & string]
type Args<F> = { [K in keyof F & string]-?: [F[K]] extends [void] ? [K] : [K, F[K]] }[keyof F & string]
type PolicyOf<F> = F extends { failureOutput: { kind: infer K extends Policy } } ? K : 'own'
export type FinalError<F> = F extends { failureOutput: { kind: 'project', error: infer E } } ? E : F extends { failureOutput: { kind: 'forward' } } ? Own<Failures<F>> | ErrorOf<Children<F>[keyof Children<F>]> : Own<Failures<F>>
export interface Dependent { readonly currentInput: unknown, readonly currentEvidence: unknown }
export type At<F, T, Q = unknown> = F & { readonly currentInput: T, readonly currentEvidence: Q }
export type InputOf<F> = F extends { input: infer I } ? I : never
type ErrorInput<F> = F extends { error: infer E } ? E : never
type Context<F extends Spec, M extends Mode, C extends Channel, K extends boolean, P> = {
	success: (value: F['output']) => Success<F['output']>
	fail: (...args: Args<Failures<F>>) => Failure<PolicyOf<F> extends 'project' ? FinalError<F> : Own<Failures<F>>>
	children: { readonly [K in keyof Children<F>]: (input: Input<Children<F>[K]>) => Complete<M, Result<Output<Children<F>[K]>, ErrorOf<Children<F>[K]>>> }
}&(C extends 'success' ? { value: InputOf<F> } : C extends 'failure' ? { error: P, result: Failure<P> } : { result: Result<InputOf<F>, P> })&(K extends true ? { retainFailure: (result: Failure<P>) => Failure<P> } : Record<never, never>)&(PolicyOf<F> extends 'project' ? { failWith: (error: FinalError<F>) => Failure<FinalError<F>> } : Record<never, never>)
type ProjectOwn<F extends Spec> = PolicyOf<F> extends 'project' ? keyof Failures<F> extends never ? Record<never, never> : { projectOwn: (own: Own<Failures<F>>) => FinalError<F> } : Record<never, never>
export type Run<F extends Spec, M extends Mode, C extends Channel, K extends boolean> = C extends 'success' ? F extends Dependent ? <T extends InputOf<F>, Q>(ctx: Context<At<F, T, Q>, M, C, K, never> & { value: T }) => Callback<M, Result<At<F, T, Q>['output'], FinalError<At<F, T, Q>>>> : (ctx: Context<F, M, C, K, never>) => Callback<M, Result<F['output'], FinalError<F>>> : <P extends ErrorInput<F>>(ctx: Context<F, M, C, K, P>) => Callback<M, Result<F['output'], FinalError<F>|(K extends true ? P : never)>>
type ChildConfiguration<S> = S extends Step<infer I, infer O, infer E, infer M, infer T, infer B> ? S | Pipeline<I, O, E, M, T, B> : S
type ConfiguredChildren<F, M extends Mode> = { [K in keyof Children<F>]: ChildConfiguration<Children<F>[K]> & { readonly mode: M extends 'sync' ? 'sync' : Mode } }
export type BuildArgs<F extends Spec, M extends Mode, C extends Channel, K extends boolean> = keyof Children<F> extends never ? F extends { readonly evidence: unknown } ? [options: { execute: Run<F, M, C, K> } & ProjectOwn<F> & EvidenceOption<F>] : PolicyOf<F> extends 'project' ? [options: { execute: Run<F, M, C, K> } & ProjectOwn<F>] : [execute: Run<F, M, C, K>] : [options: { children: ConfiguredChildren<F, M>, execute: Run<F, M, C, K> } & ProjectOwn<F> & EvidenceOption<F>]
export interface DependentStep<F extends Spec & Dependent, M extends Mode> { readonly [contract]: { family: F }, readonly channel: 'success', readonly mode: M, readonly definition: Definition, readonly run: <T extends InputOf<F>, P = never>(r: Result<T, P>) => Complete<M, Result<At<F, T>['output'], P | FinalError<At<F, T>>>>, readonly forInput: <T extends InputOf<F>>() => Step<T, At<F, T>['output'], FinalError<At<F, T>>, M, LocalEvidence<EvidenceOf<DependentStep<F, M>>>> }
export type DependentView<I, O, E, M extends Mode> = Pick<DependentStep<any, M>, typeof contract | 'definition' | 'mode' | 'channel'> & { readonly run: Step<I, O, E, M>['run'], readonly forInput: () => Step<I, O, E, M> }
export type Configured<F extends Spec, M extends Mode, C extends Channel = 'success', K extends boolean = false> = C extends 'success' ? F extends Dependent ? DependentStep<F, M> : Step<InputOf<F>, F['output'], FinalError<F>, M, LocalEvidence<F extends { readonly evidence: infer T } ? T : unknown>> : C extends 'failure' ? RecoveryStep<ErrorInput<F>, F['output'], FinalError<F>, M, K> : RawStep<InputOf<F>, ErrorInput<F>, F['output'], FinalError<F>, M, K>
export interface ArgumentsDependent<P extends unknown[] = unknown[]> { params: P, readonly args: Readonly<P> }
export type AtArgs<F, A> = F & { readonly args: A }
// An optional author-declared required property is evaluated only after argument binding.
// Reject ambiguous, impossible, or unchecked results; an absent guard imposes no constraint.
export type AcceptedArgs<F, A> = 'argsValid' extends keyof F
	? AtArgs<F, A> extends { readonly argsValid: infer V }
		? 0 extends (1 & V) ? never : [V] extends [never] ? never : [V] extends [true] ? unknown : never
		: never
	: unknown
declare const argFamily: unique symbol
export interface ArgMeta<F extends Spec & ArgumentsDependent, M extends Mode, C extends Channel, K extends boolean> { readonly [argFamily]: { family: F, mode: M, channel: C, retain: K } }

declare const fluentFamily: unique symbol
export interface FluentMeta<F extends FluentOverride, S, M extends Mode> { readonly [fluentFamily]: { family: F, step: S, mode: M } }
export interface Generic<G extends object> { readonly generics: G, factory: (...args: any[]) => unknown }
export type Bound<F, G> = F & { readonly generics: G }
type Build<F extends Spec, M extends Mode, C extends Channel, K extends boolean> = F extends ArgumentsDependent ? <const A extends F['params']>(...args: BuildArgs<AtArgs<F, A>, M, C, K>) => Configured<AtArgs<F, A>, M, C, K> : F extends Generic<infer G> ? <B extends G>(...args: BuildArgs<Bound<F, B>, M, C, K>) => Configured<Bound<F, B>, M, C, K> : (...args: BuildArgs<F, M, C, K>) => Configured<F, M, C, K>
export const factoryMode = Symbol('factoryMode')
export interface FactoryMeta<M extends Mode> { readonly [factoryMode]: M }
declare const manual: unique symbol
export interface Manual { readonly [manual]: true }
export interface AutoMeta { readonly [manual]?: never }
export type RegisteredFactory<F extends Spec, M extends Mode, C extends Channel, K extends boolean> = Factory<F, M, C, K> & FactoryMeta<M> & (F extends ArgumentsDependent ? ArgMeta<F, M, C, K> & Manual : F extends Generic<object> ? Manual : AutoMeta)
// Configuration implementations support the declared parameter domain; the public call
// signature adds the post-inference constraint. This does not change runtime validation.
export type ImplementationFactory<F extends Spec, M extends Mode, C extends Channel, K extends boolean> = F extends ArgumentsDependent ? <const A extends F['params']>(...params: A) => Configured<AtArgs<F, A>, M, C, K> : Factory<F, M, C, K>
export type Factory<F extends Spec, M extends Mode, C extends Channel, K extends boolean> = F extends ArgumentsDependent ? <const A extends F['params']>(...params: A & AcceptedArgs<F, A>) => Configured<AtArgs<F, A>, M, C, K> : F extends Generic<object> ? F['factory'] : (...params: F extends { params: infer P extends unknown[] } ? P : []) => Configured<F, M, C, K>
export type Docs<F> = { [K in keyof Failures<F>]-?: K extends string ? { description: string } : never }
type DependentPhase<F extends Spec, M extends Mode, C extends Channel, K extends boolean> = F extends Dependent ? { dependent: () => Impl<F, M, C, K> } : Impl<F, M, C, K>
/** The optional Fluent override affects types only; execution remains the declared factory. */
export interface CompleteAuthor<F extends (...args: any[]) => unknown, M extends Mode, S = ReturnType<F>> { build: () => F, fluentOverride: <O extends FluentOverride>() => { build: () => F & FluentMeta<O, S, M> } }
interface Impl<F extends Spec, M extends Mode, C extends Channel, K extends boolean> { implement: (fn: (ctx: { step: Build<F, M, C, K> }) => ImplementationFactory<F, M, C, K>) => CompleteAuthor<RegisteredFactory<F, M, C, K>, M, Configured<F, M, C, K>> }
type OutputPhase<F extends Spec, M extends Mode, C extends Channel, K extends boolean> = PolicyOf<F> extends 'own' ? DependentPhase<F, M, C, K> : { failureOutput: (kind: PolicyOf<F>) => DependentPhase<F, M, C, K> }
type Phase<F extends Spec, M extends Mode, C extends Channel, K extends boolean> = keyof Failures<F> extends never ? OutputPhase<F, M, C, K> : { failureDocs: <D extends Docs<F>>(docs: D & Record<Exclude<keyof D, keyof Failures<F>>, never>) => OutputPhase<F, M, C, K> }
interface CaseSpec { input: unknown, output: unknown, failures?: object, failureOutput?: never, children?: never, currentInput?: never }
type CaseMap = Record<string, CaseSpec>
interface CasesSpec { cases: CaseMap, params?: unknown[] }
type U2I<U> = (U extends unknown ? (x: U) => void : never) extends (x: infer I) => void ? I : never
type CaseRuns<C extends CaseMap, M extends Mode> = U2I<{ [K in keyof C]: Step<C[K]['input'], C[K]['output'], Own<Failures<C[K]>>, M>['run'] }[keyof C]>
export interface CaseStep<C extends CaseMap, M extends Mode> { readonly [contract]: { cases: C }, readonly mode: M, readonly channel: 'success', readonly definition: Definition, readonly run: CaseRuns<C, M>, case: <K extends keyof C>(key: K) => Step<C[K]['input'], C[K]['output'], Own<Failures<C[K]>>, M>, asUnion: () => Step<C[keyof C]['input'], C[keyof C]['output'], { [K in keyof C]: Own<Failures<C[K]>> }[keyof C], M> }
type CaseMeta<C extends CaseMap> = { [K in keyof C]: { match: (value: unknown) => boolean }&(keyof Failures<C[K]> extends never ? { failures?: never } : { failures: Docs<C[K]> }) }
type ExactCaseMeta<D, C extends CaseMap> = Record<Exclude<keyof D, keyof C>, never> & { [K in keyof D & keyof C]: D[K] extends { failures: infer F } ? { failures: Record<Exclude<keyof F, keyof Failures<C[K]>>, never> } : unknown }
type CaseImpl<C extends CaseMap, M extends Mode> = { [K in keyof C]: Run<C[K], M, 'success', false> }
type CaseBuild<F extends CasesSpec, M extends Mode> = F extends Generic<infer G> ? <B extends G>(impl: CaseImpl<Bound<F, B>['cases'], M>) => CaseStep<Bound<F, B>['cases'], M> : (impl: CaseImpl<F['cases'], M>) => CaseStep<F['cases'], M>
type CaseFactory<F extends CasesSpec, M extends Mode> = F extends Generic<object> ? F['factory'] : (...params: F extends { params: infer P extends unknown[] } ? P : []) => CaseStep<F['cases'], M>
interface CasePhase<F extends CasesSpec, M extends Mode> { cases: <D extends CaseMeta<F['cases']>>(metadata: D & ExactCaseMeta<D, F['cases']>) => { implement: (fn: (ctx: { step: CaseBuild<F, M> }) => CaseFactory<F, M>) => CompleteAuthor<CaseFactory<F, M> & FactoryMeta<M> & Manual, M, CaseStep<F['cases'], M>> } }
type AuthorSpec<C extends Channel> = C extends 'success' ? (Spec & { input: unknown }) | CasesSpec : C extends 'failure' ? Spec & { error: unknown, currentInput?: never } : Spec & { input: unknown, error: unknown, currentInput?: never }
type AuthorPhase<F, M extends Mode, C extends Channel, K extends boolean> = F extends CasesSpec ? CasePhase<F, M> : F extends Spec ? Phase<F, M, C, K> : never
export function defineStepFactory<M extends Mode, C extends Channel = 'success', K extends boolean = false>(operation: string, options: { mode: M, channel?: C, retainFailure?: K }&(C extends 'success' ? { retainFailure?: false } : { channel: C })&(K extends true ? { retainFailure: true } : unknown)) {
	const { mode } = options
	const channel = options.channel ?? 'success'
	const keep = options.retainFailure ?? false
	if (!['sync', 'async'].includes(mode) || !['success', 'failure', 'result'].includes(channel) || (channel === 'success' && keep))
		throw new TypeError('invalid factory options')
	return { description(description: string) {
		return { contract<F extends AuthorSpec<C>>(): AuthorPhase<F, M, C, K> {
			function phase(docs: Record<string, { description: string }>, caseMeta?: Record<string, { match: (v: unknown) => boolean, failures?: Record<string, { description: string }> }>) {
				const snapshotDocs = (docs: Record<string, { description: string }>) => Object.freeze(Object.fromEntries(Object.entries(docs)
					.map(([code, doc]) => {
						if (typeof doc.description !== 'string')
							throw new TypeError('invalid failure description')
						return [code, Object.freeze({ description: doc.description })]
					})))
				const declaredDocs = snapshotDocs(docs)
				const caseEntries = Object.entries(caseMeta ?? {})
					.map(([name, meta]) => ({ name, match: meta.match, codes: Object.freeze(Object.keys(meta.failures ?? {})), docs: snapshotDocs(meta.failures ?? {}) }))
				if (caseMeta && (!caseEntries.length || caseEntries.some(c => typeof c.match !== 'function')))
					throw new TypeError('invalid case metadata')
				const caseDocs = Object.freeze(Object.fromEntries(caseEntries.map(c => [c.name, c.docs])))
				const caseCodes = Object.freeze(Object.fromEntries(caseEntries.map(c => [c.name, c.codes])))
				const codes = Object.freeze(caseMeta ? [...new Set(caseEntries.flatMap(c => c.codes))] : Object.keys(docs))
				function policyPhase(policy: Policy, dependent = false) {
					if (!['own', 'forward', 'project'].includes(policy))
						throw new TypeError('invalid failure policy')
					return { dependent: () => policyPhase(policy, true), implement(make: (ctx: { step: any }) => (...args: any[]) => unknown) {
						const completion = { build() {
							const operationIdentity = Symbol(operation)
							// The Steps configured during one factory call. The frame is dropped when
							// the call returns, so a plain list holds them no longer than a WeakSet
							// would, without allocating one per call (Round 57).
							let frame: { params: readonly unknown[], owned: object[] } | undefined
							const step = (arg: any) => {
								if (!frame)
									throw new TypeError('outside configuration')
								const { params, owned } = frame
								const execute = typeof arg === 'function' ? arg : arg.execute
								if (caseMeta && (Object.keys(arg).length !== caseEntries.length || caseEntries.some(c => !Object.hasOwn(arg, c.name) || typeof arg[c.name] !== 'function')))
									throw new TypeError('incomplete case implementation')
								const handlers = caseMeta ? Object.freeze({ ...arg }) : undefined
								if (!caseMeta && typeof execute !== 'function')
									throw new TypeError('missing Step execute callback')
								const projectOwn = arg.projectOwn
								if (policy === 'project' && codes.length && typeof projectOwn !== 'function')
									throw new TypeError('missing own projector')
								const childSource = caseMeta || typeof arg === 'function' ? undefined : arg.children
								// Most Steps have no children; they share one private frozen empty map
								// and role list.
								let roles: readonly PropertyKey[] = noRoles
								let kids = noChildren
								let childEntries: { readonly role: PropertyKey, readonly definition: Definition | PipelineDefinition }[] | undefined
								if (childSource !== undefined && childSource !== null) {
									const copy = { ...childSource }
									roles = listOwnKeys(copy)
									// One pass per role: the spread copy is private and every role is
									// its own data property, so replacing a Pipeline in place keeps keys
									// and order (a `__proto__` role included) without a second object.
									// Each child is checked before the next is converted; a conversion
									// has no observable effect, so the first failing role still throws
									// the same error (Round 56).
									childEntries = []
									for (const role of roles) {
										let kid = copy[role]
										if (isOwnedPipeline(kid))
											copy[role] = kid = kid.asStep()
										requireOwnedStep(kid)
										if (kid.channel !== 'success')
											throw new TypeError('child must use success channel')
										if (mode === 'sync' && kid.mode !== 'sync')
											throw new TypeError('async child in sync parent')
										childEntries.push(Object.freeze({ role, definition: kid.definition }))
									}
									kids = Object.freeze(copy) as Record<PropertyKey, Step<unknown, unknown, unknown, Mode>>
								}
								// Preserve the evidence getter/freeze order and optional key layout.
								const hasEvidence = !caseMeta && channel === 'success' && arg.evidence !== undefined
								const evidence = hasEvidence ? Object.freeze(arg.evidence) : undefined
								// Public Definition children stay a fresh frozen array.
								const children = Object.freeze(childEntries ?? [])
								// Fixed-shape literals avoid conditional spread construction for plain
								// and dependent-only Steps, the common cases. Optional metadata retains
								// its existing own-key order.
								const definition = !hasEvidence && !caseMeta
									? dependent
										? freezeDefinition({ operation, description, mode, channel, retainFailure: keep, failureInventory: 'declared' as const, failures: codes, failureDocs: declaredDocs, failurePolicy: policy, dependent: true as const, params, children })
										: freezeDefinition({ operation, description, mode, channel, retainFailure: keep, failureInventory: 'declared' as const, failures: codes, failureDocs: declaredDocs, failurePolicy: policy, params, children })
									: freezeDefinition({ ...(hasEvidence ? { evidence } : {}), operation, description, mode, channel, retainFailure: keep, failureInventory: 'declared' as const, failures: codes, failureDocs: declaredDocs, failurePolicy: policy, ...(dependent ? { dependent: true as const } : {}), params, ...(caseMeta ? { cases: caseCodes, caseFailureDocs: caseDocs } : {}), children })
								const verify = verifyResult
								let reference: symbol | null | undefined = null
								const leaf = mode === 'sync' && channel === 'success' && !caseMeta && roles.length === 0 && (policy === 'own' || policy === 'project')
								const reuse = roles.length > 0 && reusableChildOperations.has(operationIdentity)
								const multiProject = mode === 'sync' && channel === 'success' && !caseMeta && (roles.length > 1 || (roles.length === 1 && reuse)) && policy === 'project'
								const boundLeaf = leaf && boundLeafOperations.has(operationIdentity)
									? policy === 'project'
										? createBoundProjectLeafExecutor(definition, codes, execute, projectOwn)
										: createBoundOwnLeafExecutor(definition, codes, execute)
									: undefined
								const direct = boundLeaf?.direct
								const run: (r: Result<unknown, unknown>, context?: ExecutionContext, selected?: string) => ReturnType<Execution> = boundLeaf
									? boundLeaf.run
									: leaf
										? createSyncLeafExecutor(definition, codes, policy, execute, projectOwn)
										: multiProject
											? createSyncProjectChildrenExecutor(definition, codes, execute, projectOwn, roles, kids, reuse)
											: (r, context, selected) => {
													if (reference !== undefined)
														reference = checkExecutionReference(definition, reference, context)
													return runChannel(mode, channel, r, () => {
														const matches = caseMeta ? caseEntries.filter(c => c.match(r.ok ? r.value : undefined)) : []
														if (caseMeta && (matches.length !== 1 || (selected !== undefined && matches[0]!.name !== selected)))
															throw new TypeError('invalid case selection')
														const chosen = matches[0]
														const checkCode = (e: any) => {
															if (!e || !(chosen?.codes ?? codes).includes(e.code))
																throw new TypeError('undeclared own failure')
														}
														// Only special policy allocates an execution-local origin set.
														let observed: WeakSet<object> | undefined
														const mark = (r: any) => {
															if (policy !== 'own')
																(observed ??= new WeakSet<object>()).add(r)
															return r
														}
														const failWith = (error: unknown) => mark(failure(error))
														const fail = (...args: [string, unknown?]) => {
															const error = args.length === 1 ? { code: args[0] } : { code: args[0], payload: args[1] }
															checkCode(error)
															return policy === 'project' ? failWith(projectOwn(error)) : mark(failure(error))
														}
														const handles = roles.length === 0
															? Object.freeze({})
															: Object.freeze(Object.fromEntries(roles.map(role => [role, (value: unknown) => {
																	const collect = (result: any) => {
																		verify(result)
																		if (policy === 'forward' && !result.ok)
																			mark(result)
																		return result
																	}
																	const result = (kids[role]!.run as Execution)(success(value), context)
																	return mode === 'async'
																		? Promise.resolve(result)
																				.then(collect)
																		: collect(result)
																}])))
														const check = (result: any) => {
															verify(result)
															if (!result.ok) {
																if (keep && !r.ok && result === r)
																	return result
																if (policy === 'own')
																	checkCode(result.error)
																else if (!observed?.has(result))
																	throw new TypeError('unrecognized failure result')
															}
															return result
														}
														const ctx = { success, fail, children: handles, ...(channel === 'success' ? { value: r.ok ? r.value : undefined } : channel === 'failure' ? { error: r.ok ? undefined : r.error, result: r } : { result: r }), ...(keep
															? { retainFailure: (candidate: unknown) => {
																	if (r.ok || candidate !== r)
																		throw new TypeError('not incoming failure')
																	return r
																} }
															: {}), ...(policy === 'project' ? { failWith } : {}) }
														const result = caseMeta ? handlers[chosen!.name](ctx) : execute(ctx)
														return completeResult(mode, result, check)
													})
												}
								const base = { mode, channel, retainFailure: keep, definition, run: leaf || multiProject ? run : (r: Result<unknown, unknown>, context?: ExecutionContext) => run(r, context) }
								const configured = rememberRuntime(caseMeta
									? { ...base, asUnion: () => rememberRuntime(base, operationIdentity), case: (name: string) => {
											if (!Object.hasOwn(caseCodes, name))
												throw new TypeError('unknown case')
											const selectedDefinition = freezeDefinition({ ...definition, selectedCase: name, failures: caseCodes[name]!, failureDocs: caseDocs[name]! })
											return rememberRuntime({ ...base, definition: selectedDefinition, run: (r: Result<unknown, unknown>, context?: ExecutionContext) => run(r, context, name) }, operationIdentity, undefined, handlers[name])
										} }
									: dependent ? { ...base, forInput: () => rememberRuntime(base, operationIdentity, direct) } : base, operationIdentity, direct, caseMeta ? Object.freeze({ ...handlers }) : execute)
								owned.push(configured)
								return configured
							}
							const factory = make({ step })
							const wrapped = (...params: unknown[]) => {
								const previous = frame
								const current = { params: Object.freeze([...params]), owned: [] as object[] }
								frame = current
								try {
									const result = factory(...params)
									if (typeof result !== 'object' || result === null || !current.owned.includes(result))
										throw new TypeError('foreign configured Step')
									return result
								}
								finally {
									frame = previous
								}
							}
							return registerOperationFactory(Object.defineProperty(wrapped, factoryMode, { value: mode }), operationIdentity)
						} }
						return { ...completion, fluentOverride: () => completion }
					} }
				}
				return { ...policyPhase('own'), failureOutput: (kind: Policy) => policyPhase(kind) }
			}
			return { ...phase({}), failureDocs: phase, cases: (metadata: Record<string, { match: (v: unknown) => boolean, failures?: Record<string, { description: string }> }>) => phase({}, metadata) } as unknown as AuthorPhase<F, M, C, K>
		} }
	} }
}
export interface PipelineDefinition { readonly kind: 'pipeline', readonly mode: Mode, readonly steps: readonly Definition[] }
