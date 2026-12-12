import type { Definition, FluentMeta, Result, Step } from '../../../internal/core'
import type { FluentOverride, Next, Pipeline } from '../../../internal/pipeline'
import type { ExecutionContext } from '../../../internal/references'
import { factoryMode, freezeDefinition, getRuntime, isOwnedPipeline, registerOperationFactory, rememberRuntime, requireOwnedStep, success, verifyResult } from '../../../internal/core'
import { requireExecutionReference, requireLiveContext, withExecutionContext, withReference } from '../../../internal/references'

type Body<I, O, E> = Step<I, O, E> | Pipeline<I, O, E, 'sync'>
type Build<I, O, E> = (self: Step<I, O, E>) => Body<I, O, E>
declare const _missingContract: unique symbol
type Missing = typeof _missingContract
type IsMissing<T> = [T] extends [never] ? false : [T] extends [Missing] ? true : false
type Explicit<O, E> = true extends IsMissing<O> | IsMissing<E> ? never : unknown
type ContractBuild<I, O, E> = Build<I, NoInfer<O>, NoInfer<E>> & Explicit<O, E>
interface RecursiveFluent extends FluentOverride {
	method: <O = Missing, E = Missing>(build: ContractBuild<this['value'], O, E>) => Next<this, O, E>
}

const operation = Symbol('recursive')
const referenceOperation = Symbol('recursiveReference')
const empty = Object.freeze([])

function configure<O = Missing, E = Missing, I = unknown>(build: ContractBuild<I, O, E>): Step<I, O, E> {
	if (typeof build !== 'function')
		throw new TypeError('Expected recursive build callback')
	const id = Symbol('recursive binding')
	const refDefinition: Definition = freezeDefinition({ operation: 'recursiveReference', mode: 'sync', channel: 'success', retainFailure: false, recursive: Object.freeze({ kind: 'reference', id }), failureInventory: 'declared', failures: empty, failurePolicy: 'forward', params: empty, children: empty })
	const child = withReference(id, () => {
		const ref = rememberRuntime(Object.freeze({ mode: 'sync' as const, channel: 'success' as const, definition: refDefinition, run: (result: Result<unknown, unknown>, context?: ExecutionContext) => {
			requireExecutionReference(refDefinition, context)
			return result.ok ? context!.evaluate(result.value) : result
		} }), referenceOperation) as unknown as Step<I, O, E>
		const configured = build(ref)
		const owned = isOwnedPipeline(configured) ? (configured as Pipeline<I, O, E, 'sync'>).asStep() : configured as Step<I, O, E>
		requireOwnedStep(owned)
		if (owned.mode !== 'sync' || owned.channel !== 'success')
			throw new TypeError('Expected synchronous success Step or Pipeline')
		return owned
	})
	const definition: Definition = freezeDefinition({ operation: 'recursive', description: 'Bind a synchronous recursive pipeline', mode: 'sync', channel: 'success', retainFailure: false, recursive: Object.freeze({ kind: 'binding', id }), failureInventory: 'declared', failures: empty, failurePolicy: 'forward', params: empty, children: Object.freeze([Object.freeze({ role: 'body', definition: child.definition })]) })
	const runBody = getRuntime(child.definition)!
	const run = (result: Result<unknown, unknown>) => {
		if (!result.ok)
			return result
		const active = new Set<unknown>()
		const context: ExecutionContext = {
			id,
			evaluate(input) {
				requireLiveContext(context)
				if (active.has(input))
					throw new TypeError('Non-progressing recursive input')
				active.add(input)
				try {
					return verifyResult(runBody(success(input), context))
				}
				finally { active.delete(input) }
			},
		}
		return withExecutionContext(context, () => context.evaluate(result.value))
	}
	return rememberRuntime(Object.freeze({ mode: 'sync' as const, channel: 'success' as const, definition, run }), operation) as unknown as Step<I, O, E>
}

function createRecursiveFactory() {
	return registerOperationFactory(Object.defineProperty(configure, factoryMode, { value: 'sync' }), operation) as typeof configure & { readonly [factoryMode]: 'sync' } & FluentMeta<RecursiveFluent, Step<unknown, unknown, unknown>, 'sync'>
}

export const recursive = /* @__PURE__ */ createRecursiveFactory()
