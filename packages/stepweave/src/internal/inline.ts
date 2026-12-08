import type { Channel, Definition, Mode, RawStep, RecoveryStep, Result, Step } from './core'
import { completeResult, registerOperationFactory, rememberImplementation, rememberRuntime, runChannel, success } from './core'

const identities = new Map<string, symbol>()
function identity(operation: string) {
	let token = identities.get(operation)
	if (!token) {
		token = Symbol(operation)
		identities.set(operation, token)
	}
	return token
}
function defineInline<F extends (...args: any[]) => unknown>(operation: string, factory: F): F {
	return registerOperationFactory(factory, identity(operation))
}
function inline(operation: string, mode: Mode, channel: Channel, kind: 'value' | 'result', fn: (value: any) => any) {
	const definition: Definition = Object.freeze({ operation, mode, channel, retainFailure: false, inline: kind, ...(kind === 'result' ? { failureInventory: 'opaque' as const } : { failureInventory: 'declared' as const, failures: Object.freeze([]) }), params: Object.freeze([fn]), children: Object.freeze([]) })
	rememberImplementation(definition, fn)
	return rememberRuntime(Object.freeze({ mode, channel, retainFailure: false, definition, run: (r: Result<unknown, unknown>) => runChannel(mode, channel, r, () => {
		const value = fn(channel === 'result' ? r : r.ok ? r.value : r.error)
		return completeResult(mode, kind === 'result'
			? value
			: mode === 'async'
				? Promise.resolve(value)
						.then(success)
				: success(value))
	}) }), identity(operation))
}
export const transform = /* @__PURE__ */ defineInline('transform', <I, O>(fn: (input: I) => O) => inline('transform', 'sync', 'success', 'value', fn) as unknown as Step<I, O, never>)
export const transformAsync = /* @__PURE__ */ defineInline('transformAsync', <I, O>(fn: (input: I) => O) => inline('transformAsync', 'async', 'success', 'value', fn) as unknown as Step<I, Awaited<O>, never, 'async'>)
export const transformToResult = /* @__PURE__ */ defineInline('transformToResult', <I, O = never, F = never>(fn: (input: I) => Result<O, F>) => inline('transformToResult', 'sync', 'success', 'result', fn) as unknown as Step<I, O, F>)
export const transformToResultAsync = /* @__PURE__ */ defineInline('transformToResultAsync', <I, O = never, F = never>(fn: (input: I) => Result<O, F> | PromiseLike<Result<O, F>>) => inline('transformToResultAsync', 'async', 'success', 'result', fn) as unknown as Step<I, O, F, 'async'>)
export const recover = /* @__PURE__ */ defineInline('recover', <E, O>(fn: (error: E) => O) => inline('recover', 'sync', 'failure', 'value', fn) as RecoveryStep<E, O, never, 'sync'>)
export const recoverAsync = /* @__PURE__ */ defineInline('recoverAsync', <E, O>(fn: (error: E) => O) => inline('recoverAsync', 'async', 'failure', 'value', fn) as RecoveryStep<E, Awaited<O>, never, 'async'>)
export const recoverToResult = /* @__PURE__ */ defineInline('recoverToResult', <E, O = never, F = never>(fn: (error: E) => Result<O, F>) => inline('recoverToResult', 'sync', 'failure', 'result', fn) as RecoveryStep<E, O, F, 'sync'>)
export const recoverToResultAsync = /* @__PURE__ */ defineInline('recoverToResultAsync', <E, O = never, F = never>(fn: (error: E) => Result<O, F> | PromiseLike<Result<O, F>>) => inline('recoverToResultAsync', 'async', 'failure', 'result', fn) as RecoveryStep<E, O, F, 'async'>)
export const handleResult = /* @__PURE__ */ defineInline('handleResult', <I, E, O = never, F = never>(fn: (result: Result<I, E>) => Result<O, F>) => inline('handleResult', 'sync', 'result', 'result', fn) as RawStep<I, E, O, F, 'sync'>)
export const handleResultAsync = /* @__PURE__ */ defineInline('handleResultAsync', <I, E, O = never, F = never>(fn: (result: Result<I, E>) => Result<O, F> | PromiseLike<Result<O, F>>) => inline('handleResultAsync', 'async', 'result', 'result', fn) as RawStep<I, E, O, F, 'async'>)
